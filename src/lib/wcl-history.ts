// Fase 4 — histórico por membro, recordes da guilda e comparação de runs.
// Junta os relatórios da guilda (cada um já em cache) e os rankings por chefe.
import { wclQuery } from "./warcraftlogs";
import { getGuildReports, getReportAnalysis, type ReportAnalysis, type ReportListItem, type Role } from "./wcl-reports";

const DAY = 86_400;
const FINISHED_AFTER_MS = 3 * 60 * 60 * 1000;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

// ---------------------------------------------------------------------------
// Rankings por chefe morto (DPS/HPS e parse de cada jogador)
// ---------------------------------------------------------------------------

export interface RankedPlayer {
  name: string;
  className: string;
  spec: string | null;
  role: Role;
  amount: number; // DPS ou HPS na luta
  rankPercent: number | null; // parse (0–100)
}

export interface RankedKill {
  fightID: number;
  encounterID: number;
  name: string;
  duration: number;
  players: RankedPlayer[];
}

function parseRankings(json: any, metric: "dps" | "hps"): RankedKill[] {
  const list = json?.data ?? (Array.isArray(json) ? json : []);
  return list
    .filter((f: any) => f?.encounter)
    .map((f: any) => {
      const players: RankedPlayer[] = [];
      for (const [key, role] of [["tanks", "tank"], ["healers", "healer"], ["dps", "dps"]] as const) {
        for (const c of f.roles?.[key]?.characters ?? []) {
          // HPS só interessa para curadores; DPS para os demais
          if ((metric === "hps") !== (role === "healer")) continue;
          players.push({
            name: c.name,
            className: c.class ?? "Unknown",
            spec: c.spec ?? null,
            role,
            amount: num(c.amount),
            rankPercent: c.rankPercent != null ? num(c.rankPercent) : null,
          });
        }
      }
      return {
        fightID: f.fightID,
        encounterID: f.encounter.id,
        name: f.encounter.name,
        duration: num(f.duration),
        players,
      } as RankedKill;
    });
}

/** Rankings de um relatório; lista vazia se o Forever não tiver ranking para a zona. */
export async function getReportRankings(code: string, endTime: number): Promise<RankedKill[]> {
  const revalidate = Date.now() - endTime > FINISHED_AFTER_MS ? 30 * DAY : 600;
  try {
    const d = await wclQuery<any>(
      `query($c:String!){ reportData { report(code:$c) {
        dps: rankings(playerMetric: dps)
        hps: rankings(playerMetric: hps)
      } } }`,
      { c: code },
      revalidate,
    );
    const r = d.reportData.report;
    const dps = parseRankings(r?.dps, "dps");
    const hps = parseRankings(r?.hps, "hps");
    // junta os curadores (HPS) às mesmas lutas
    for (const k of dps) {
      const h = hps.find((x) => x.fightID === k.fightID);
      if (h) k.players.push(...h.players);
    }
    for (const h of hps) if (!dps.some((k) => k.fightID === h.fightID)) dps.push(h);
    return dps;
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Relatórios da guilda, analisados (com limite de consultas simultâneas)
// ---------------------------------------------------------------------------

async function pool<T, R>(items: T[], size: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
      }
    }),
  );
  return out;
}

export interface GuildRun {
  report: ReportListItem;
  a: ReportAnalysis;
  kills: RankedKill[];
}

export async function getGuildRuns(limit = 25): Promise<GuildRun[]> {
  const reports = await getGuildReports(limit);
  const runs = await pool(reports, 3, async (report) => {
    try {
      const a = await getReportAnalysis(report.code);
      const kills = await getReportRankings(report.code, a.endTime);
      return { report, a, kills } as GuildRun;
    } catch {
      return null;
    }
  });
  return runs.filter((r): r is GuildRun => r !== null).sort((x, y) => y.a.startTime - x.a.startTime);
}

// ---------------------------------------------------------------------------
// Recordes da guilda
// ---------------------------------------------------------------------------

export interface RecordHolder {
  name: string;
  className: string;
  amount: number;
  code: string;
  date: number;
}

export interface BossRecord {
  encounterID: number;
  name: string;
  kills: number;
  wipes: number;
  fastest: { duration: number; code: string; date: number } | null;
  topDps: RecordHolder | null;
  topHps: RecordHolder | null;
  bestParse: (RecordHolder & { parse: number }) | null;
}

export function buildRecords(runs: GuildRun[]): BossRecord[] {
  const map = new Map<number, BossRecord>();
  const get = (id: number, name: string) => {
    if (!map.has(id))
      map.set(id, { encounterID: id, name, kills: 0, wipes: 0, fastest: null, topDps: null, topHps: null, bestParse: null });
    return map.get(id)!;
  };
  for (const run of runs) {
    for (const f of run.a.fights.filter((x) => x.isBoss)) {
      const rec = get(f.encounterID, f.name);
      if (f.kill) {
        rec.kills++;
        if (!rec.fastest || f.duration < rec.fastest.duration)
          rec.fastest = { duration: f.duration, code: run.a.code, date: run.a.startTime };
      } else rec.wipes++;
    }
    for (const k of run.kills) {
      const rec = get(k.encounterID, k.name);
      for (const p of k.players) {
        const holder = { name: p.name, className: p.className, amount: p.amount, code: run.a.code, date: run.a.startTime };
        if (p.role === "healer") {
          if (!rec.topHps || p.amount > rec.topHps.amount) rec.topHps = holder;
        } else if (!rec.topDps || p.amount > rec.topDps.amount) rec.topDps = holder;
        if (p.rankPercent != null && (!rec.bestParse || p.rankPercent > rec.bestParse.parse))
          rec.bestParse = { ...holder, parse: p.rankPercent };
      }
    }
  }
  return [...map.values()].sort((x, y) => y.kills - x.kills || x.name.localeCompare(y.name));
}

// ---------------------------------------------------------------------------
// Histórico por membro
// ---------------------------------------------------------------------------

export interface MemberRun {
  code: string;
  title: string;
  date: number;
  zone: string | null;
  role: Role;
  spec: string | null;
  dps: number; // run inteira
  hps: number;
  deaths: number;
  activePct: number | null;
  bosses: { name: string; amount: number; parse: number | null }[];
}

export interface MemberSummary {
  name: string;
  className: string;
  runs: MemberRun[];
  mainRole: Role;
  avgParse: number | null;
  deathsPerRun: number;
}

export const memberSlug = (name: string) => encodeURIComponent(name);

export function buildMembers(runs: GuildRun[]): MemberSummary[] {
  const map = new Map<string, MemberSummary>();
  for (const run of [...runs].sort((x, y) => x.a.startTime - y.a.startTime)) {
    const { a } = run;
    for (const p of a.players) {
      const dmg = a.damage.find((s) => s.id === p.id);
      const heal = a.healing.find((s) => s.id === p.id);
      // estava no grupo mas não lutou (ex.: entrou e saiu): não conta como run
      if (!dmg?.total && !heal?.total) continue;
      const bosses = run.kills
        .map((k) => {
          const rp = k.players.find((x) => x.name === p.name);
          return rp ? { name: k.name, amount: rp.amount, parse: rp.rankPercent } : null;
        })
        .filter((x): x is { name: string; amount: number; parse: number | null } => x !== null);
      const m = map.get(p.name) ?? {
        name: p.name,
        className: p.className,
        runs: [],
        mainRole: p.role,
        avgParse: null,
        deathsPerRun: 0,
      };
      m.runs.push({
        code: a.code,
        title: a.title,
        date: a.startTime,
        zone: a.zone,
        role: p.role,
        spec: p.spec,
        dps: dmg?.perSecond ?? 0,
        hps: heal?.perSecond ?? 0,
        deaths: a.deaths.filter((d) => d.playerId === p.id).length,
        activePct: (p.role === "healer" ? heal?.activePct : dmg?.activePct) ?? null,
        bosses,
      });
      map.set(p.name, m);
    }
  }
  for (const m of map.values()) {
    const roles = new Map<Role, number>();
    for (const r of m.runs) roles.set(r.role, (roles.get(r.role) ?? 0) + 1);
    m.mainRole = [...roles.entries()].sort((x, y) => y[1] - x[1])[0][0];
    const parses = m.runs.flatMap((r) => r.bosses.map((b) => b.parse)).filter((x): x is number => x != null);
    m.avgParse = parses.length ? parses.reduce((s, x) => s + x, 0) / parses.length : null;
    m.deathsPerRun = m.runs.reduce((s, r) => s + r.deaths, 0) / m.runs.length;
    m.runs.sort((x, y) => y.date - x.date);
  }
  return [...map.values()].sort((x, y) => y.runs.length - x.runs.length || x.name.localeCompare(y.name));
}

/** Cor de parse no padrão do Warcraft Logs (cinza → verde → azul → roxo → laranja). */
export function parseColor(p: number | null): string {
  if (p == null) return "#A49E93";
  if (p >= 99) return "#E268A8";
  if (p >= 95) return "#FF8000";
  if (p >= 75) return "#A335EE";
  if (p >= 50) return "#0070FF";
  if (p >= 25) return "#1EFF00";
  return "#9D9D9D";
}
