// Cliente da API v2 (GraphQL) do Warcraft Logs Forever — só no servidor.
// Credenciais: WCL_CLIENT_ID / WCL_CLIENT_SECRET (.env.local e Vercel). Nunca no navegador.
// Limite da conta: 1.000 pontos por hora → sempre usar cache (revalidate).

export const WCL_SITE = process.env.WCL_SITE || "https://forever.warcraftlogs.com";
// Token oficial (documentação archon.gg/wow-forever); o do subdomínio fica de reserva
const TOKEN_URLS = ["https://www.warcraftlogs.com/oauth/token", `${WCL_SITE}/oauth/token`];
// Endpoint público oficial (archon.gg/wow-forever/articles/help/api-documentation)
const API_URL = process.env.WCL_API_URL || "https://www.warcraftlogs.com/api/v2/client";

let cached: { token: string; expiresAt: number; tokenUrl: string } | null = null;

export class WclError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

export async function getWclToken(): Promise<{ token: string; tokenUrl: string }> {
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached;
  const id = process.env.WCL_CLIENT_ID;
  const secret = process.env.WCL_CLIENT_SECRET;
  if (!id || !secret) throw new WclError("WCL_CLIENT_ID e WCL_CLIENT_SECRET não configurados");

  const auth = Buffer.from(`${id}:${secret}`).toString("base64");
  const errors: string[] = [];
  for (const tokenUrl of TOKEN_URLS) {
    try {
      const res = await fetch(tokenUrl, {
        method: "POST",
        headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
        body: "grant_type=client_credentials",
        cache: "no-store",
      });
      if (!res.ok) {
        errors.push(`${tokenUrl} → HTTP ${res.status}`);
        continue;
      }
      const data = await res.json();
      cached = { token: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000, tokenUrl };
      return cached;
    } catch (e) {
      errors.push(`${tokenUrl} → ${(e as Error).message}`);
    }
  }
  throw new WclError(`Não foi possível obter o token: ${errors.join(" | ")}`);
}

/** Executa uma consulta GraphQL. `revalidate` em segundos (cache do Next). */
export async function wclQuery<T = any>(
  query: string,
  variables: Record<string, unknown> = {},
  revalidate = 600,
  apiUrl: string = API_URL,
): Promise<T> {
  const { token } = await getWclToken();
  const res = await fetch(apiUrl, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
    next: { revalidate },
  });
  const text = await res.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new WclError(`Resposta inesperada (HTTP ${res.status}): ${text.slice(0, 200)}`, res.status);
  }
  if (!res.ok || json.errors?.length) {
    throw new WclError(json.errors?.map((e: any) => e.message).join("; ") || `HTTP ${res.status}`, res.status);
  }
  return json.data as T;
}

export const wclApiUrl = API_URL;

/**
 * Busca várias tabelas de um relatório EM PARALELO (uma consulta por tabela).
 * Uma consulta com muitas tabelas juntas fica lenta e pode estourar o tempo
 * limite da Vercel; separadas, o tempo total é o da mais lenta.
 * specs: { apelido: "dataType: DamageDone, killType: Encounters" } (sem startTime/endTime)
 */
export async function wclTables(
  code: string,
  end: number,
  specs: Record<string, string>,
  revalidate: number,
): Promise<Record<string, any>> {
  const entries = await Promise.all(
    Object.entries(specs).map(async ([alias, args]) => {
      const q = `query($code:String!,$end:Float!){ reportData { report(code:$code) {
        t: ${args.startsWith("playerDetails") ? "playerDetails(startTime:0, endTime:$end)" : `table(${args}, startTime:0, endTime:$end)`}
      } } }`;
      const d = await wclQuery<any>(q, { code, end }, revalidate);
      return [alias, d.reportData.report?.t ?? null] as const;
    }),
  );
  return Object.fromEntries(entries);
}
