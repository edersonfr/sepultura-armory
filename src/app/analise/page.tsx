import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ExternalLink } from "lucide-react";
import { getGuildReports, WCL_GUILD_ID, type ReportListItem } from "@/lib/wcl-reports";
import { fmtDateTime, fmtDuration } from "@/lib/format";
import { ReportCodeForm } from "@/components/analise/ReportCodeForm";
import { SectionTitle } from "@/components/SectionTitle";
import { AnaliseNav } from "@/components/analise/AnaliseNav";

export const metadata: Metadata = {
  title: "Análise de logs • Sepultura Armory",
  description: "Análise dos relatórios do Warcraft Logs Forever da guilda Sepultura.",
};

/** A lista de relatórios da guilda é consultada no máximo a cada 10 minutos. */
export const revalidate = 600;

export default async function AnalisePage() {
  let reports: ReportListItem[] = [];
  let error: string | null = null;
  try {
    reports = await getGuildReports(25);
  } catch (e) {
    error = (e as Error).message;
  }

  return (
    <div className="space-y-10">
      <header className="space-y-3">
        <p className="text-xs font-medium uppercase tracking-[0.22em] text-pedra">Warcraft Logs Forever</p>
        <h1 className="font-display text-4xl font-bold text-marfim sm:text-5xl">Análise de logs</h1>
        <div className="h-[3px] w-24 bg-sangue-vivo" />
        <p className="max-w-2xl text-pedra">
          Lutas, mortes, dano e cura de cada run da guilda. Os relatórios enviados para a Sepultura aparecem aqui
          sozinhos; para outro relatório, cole o link abaixo.
        </p>
      </header>
      <AnaliseNav active="relatorios" />

      <div className="max-w-2xl rounded-lg border border-borda bg-aco p-4">
        <ReportCodeForm />
      </div>

      <section className="space-y-4">
        <SectionTitle title="Relatórios da guilda" description={reports.length ? (reports.length === 1 ? "1 relatório" : `${reports.length} mais recentes`) : undefined} />

        {error ? (
          <p className="rounded-lg border border-sangue-vivo/40 bg-sangue/10 p-4 text-sm text-marfim">
            Não foi possível falar com o Warcraft Logs agora ({error}). Tente de novo em alguns minutos.
          </p>
        ) : reports.length === 0 ? (
          <EmptyState />
        ) : (
          <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {reports.map((r) => (
              <li key={r.code}>
                <Link
                  href={`/analise/${r.code}`}
                  className="group flex items-center gap-4 rounded-lg border border-borda bg-aco p-4 transition hover:border-pedra hover:bg-aco-alto"
                >
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-semibold text-marfim">{r.title || r.zone || r.code}</h2>
                    <p className="mt-0.5 text-xs text-pedra">
                      {fmtDateTime(r.startTime)} · {fmtDuration(r.endTime - r.startTime)}
                      {r.zone && <> · {r.zone}</>}
                      {r.owner && <> · enviado por {r.owner}</>}
                    </p>
                  </div>
                  {r.bosses > 0 && (
                    <span className="shrink-0 rounded border border-borda px-2 py-0.5 text-xs text-pedra">
                      {r.kills} {r.kills === 1 ? "chefe" : "chefes"}
                    </span>
                  )}
                  <ChevronRight className="h-4 w-4 shrink-0 text-pedra transition group-hover:text-marfim" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="space-y-3 rounded-lg border border-dashed border-borda p-6 text-sm text-pedra">
      <p className="font-medium text-marfim">A guilda ainda não tem relatórios no Warcraft Logs.</p>
      <ol className="list-decimal space-y-1 pl-5">
        <li>
          No jogo, digite <code className="text-marfim">/combatlog</code> antes da masmorra e de novo ao terminar.
        </li>
        <li>No Warcraft Logs Uploader, envie o arquivo WoWCombatLog.txt.</li>
        <li>
          Escolha a guilda <strong className="text-marfim">Sepultura</strong> e a visibilidade{" "}
          <strong className="text-marfim">Pública</strong> ou <strong className="text-marfim">Não listada</strong>.
        </li>
      </ol>
      <a
        href={`https://forever.warcraftlogs.com/guild/id/${WCL_GUILD_ID}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 text-marfim underline underline-offset-4 hover:text-white"
      >
        Página da guilda no Warcraft Logs
        <ExternalLink className="h-3.5 w-3.5" />
      </a>
    </div>
  );
}
