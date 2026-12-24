// Relatórios do Warcraft Logs Forever → dados prontos para a área /analise.
// Só no servidor. Um relatório terminado não muda: fica em cache por 30 dias,
// então cada relatório gasta pontos da cota uma vez só.
import { wclQuery, WclError } from "./warcraftlogs";
import { WCL_REPORT_URL } from "./wcl-labels";

export * from "./wcl-labels";

export const WCL_GUILD_ID = Number(process.env.WCL_GUILD_ID || 833737);

const DAY = 86_400;
const FINISHED_AFTER_MS = 3 * 60 * 60 * 1000; // 3h sem novidades = relatório fechado

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export type Role = "tank" | "healer" | "dps";

export interface ReportListItem {
  code: string;
  title: string;
  startTime: number;
  endTime: number;
  zone: string | null;
  owner: string | null;
  bosses: number;
  kills: number;
}

export interface Fight {
  id: number;
  name: string;
  encounterID: number;
  isBoss: boolean;
  kill: boolean | null;
  start: number; // ms desde o início do relatório
  end: number;
  duration: number;
  idleBefore: number; // tempo parado desde a luta anterior
  bossPercentage: number | null; // vida restante do chefe num wipe (0–100)
}

export interface Player {
  id: number;
  name: string;
  className: string; // inglês, como vem da API (Warrior, Priest…)
  spec: string | null;
  role: Role;
  minItemLevel: number | null;
  maxItemLevel: number | null;
}

export interface PlayerStat {
  id: number;
  name: string;
  className: string;
  total: number;
  perSecond: number;
  activePct: number | null; // % do tempo de luta em que esteve ativo
  overheal?: number;
}

export interface Death {
  playerId: number;
  name: string;
  className: string;
  time: number; // ms desde o início do relatório
  fightId: number | null;
  fightName: string | null;
  ability: { name: string; icon: string | null } | null;
  source: string | null; // quem causou mais dano na janela de morte
  overkill: number | null;
}

export interface ReportAnalysis {
  code: string;
  title: string;
  startTime: number;
  endTime: number;
  zone: string | null;
  owner: string | null;
  guild: string | null;
  url: string;
  fights: Fight[];
  players: Player[];
  damage: PlayerStat[];
  healing: PlayerStat[];
  taken: PlayerStat[];
  deaths: Death[];
  totals: {
    duration: number; // do primeiro pull ao último
    combat: number; // soma das lutas
    idle: number;
    bosses: number;
    kills: number;
    wipes: number;
  };
}

// ---------------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------------

const GUILD_REPORTS = `query($id:Int!,$limit:Int!){ reportData { reports(guildID:$id, limit:$limit) { data {
  code title startTime endTime zone { name } owner { name }
  fights(killType: Encounters) { id kill }
} } } }`;

const REPORT_META = `query($code:String!){ reportData { report(code:$code) {
  code title startTime endTime
  zone { name } owner { name } guild { name }
  fights { id name encounterID kill startTime endTime bossPercentage fightPercentage }
  masterData { actors(type:"Player") { id name subType } }
} } }`;

const REPORT_TABLES = `query($code:String!,$end:Float!){ reportData { report(code:$code) {
  playerDetails(startTime:0, endTime:$end)
  damage: table(dataType: DamageDone, startTime:0, endTime:$end)
  healing: table(dataType: Healing, startTime:0, endTime:$end)
  taken: table(dataType: DamageTaken, startTime:0, endTime:$end)
  deaths: table(dataType: Deaths, startTime:0, endTime:$end)
} } }`;

export async function getGuildReports(limit = 25): Promise<ReportListItem[]> {
  const d = await wclQuery<any>(GUILD_REPORTS, { id: WCL_GUILD_ID, limit }, 600);
  return (d.reportData.reports?.data ?? []).map((r: any) => ({
    code: r.code,
    title: r.title,
    startTime: r.startTime,
    endTime: r.endTime,
    zone: r.zone?.name ?? null,
    owner: r.owner?.name ?? null,
    bosses: new Set((r.fights ?? []).map((f: any) => f.id)).size,
    kills: (r.fights ?? []).filter((f: any) => f.kill).length,
  }));
}

// ---------------------------------------------------------------------------
// Normalização
// ---------------------------------------------------------------------------

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

function roleOf(details: any, id: number): { role: Role; spec: string | null; min: number | null; max: number | null } {
  const groups: [Role, any[]][] = [
    ["tank", details?.tanks ?? []],
    ["healer", details?.healers ?? []],
    ["dps", details?.dps ?? []],
  ];
  for (const [role, list] of groups) {
    const p = list.find((x: any) => x.id === id);
    if (p) {
      const spec = p.specs?.slice().sort((a: any, b: any) => num(b.count) - num(a.count))[0]?.spec ?? null;
      return { role, spec, min: p.minItemLevel ?? null, max: p.maxItemLevel ?? null };
    }
  }
  return { role: "dps", spec: null, min: null, max: null };
}

function statsFrom(table: any, players: Map<number, Player>, combatMs: number, heal = false): PlayerStat[] {
  const data = table?.data ?? table ?? {};
  const totalTime = num(data.totalTime) || combatMs || 1;
  return (data.entries ?? [])
    .filter((e: any) => players.has(e.id))
    .map((e: any) => {
      const p = players.get(e.id)!;
      const active = num(e.activeTime);
      return {
        id: e.id,
        name: p.name,
        className: p.className,
        total: num(e.total),
        perSecond: num(e.total) / (totalTime / 1000),
        activePct: active ? Math.min(100, (active / totalTime) * 100) : null,
        ...(heal ? { overheal: num(e.overheal) } : {}),
      } as PlayerStat;
    })
    .filter((s: PlayerStat) => s.total > 0)
    .sort((a: PlayerStat, b: PlayerStat) => b.total - a.total);
}

export async function getReportAnalysis(code: string): Promise<ReportAnalysis> {
  const meta = await wclQuery<any>(REPORT_META, { code }, 600);
  const r = meta.reportData.report;
  if (!r) throw new WclError("Relatório não encontrado ou privado.", 404);

  const end = r.endTime - r.startTime;
  const finished = Date.now() - r.endTime > FINISHED_AFTER_MS;
  const t = await wclQuery<any>(REPORT_TABLES, { code, end }, finished ? 30 * DAY : 300);
  const rep = t.reportData.report;
  const details = rep.playerDetails?.data?.playerDetails ?? rep.playerDetails?.playerDetails ?? {};

  // Jogadores (só quem aparece nas lutas)
  const players = new Map<number, Player>();
  for (const a of r.masterData?.actors ?? []) {
    const info = roleOf(details, a.id);
    players.set(a.id, {
      id: a.id,
      name: a.name,
      className: a.subType ?? "Unknown",
      spec: info.spec,
      role: info.role,
      minItemLevel: info.min,
      maxItemLevel: info.max,
    });
  }

  // Lutas em ordem, com o tempo parado entre elas
  let prevEnd = 0;
  const fights: Fight[] = (r.fights ?? [])
    .slice()
    .filter((f: any) => f.endTime - f.startTime >= 1000) // descarta lutas "fantasma" de 0 s
    .sort((a: any, b: any) => a.startTime - b.startTime)
    .map((f: any, i: number) => {
      const fight: Fight = {
        id: f.id,
        name: f.name,
        encounterID: f.encounterID ?? 0,
        isBoss: (f.encounterID ?? 0) > 0,
        kill: f.encounterID > 0 ? Boolean(f.kill) : null,
        start: f.startTime,
        end: f.endTime,
        duration: f.endTime - f.startTime,
        idleBefore: i === 0 ? 0 : Math.max(0, f.startTime - prevEnd),
        bossPercentage: f.encounterID > 0 && !f.kill && f.bossPercentage != null ? f.bossPercentage : null,
      };
      prevEnd = Math.max(prevEnd, f.endTime);
      return fight;
    });

  // Só mantém quem participou de alguma luta
  const active = new Set<number>();
  for (const k of ["damage", "healing", "taken"]) {
    for (const e of (rep[k]?.data ?? rep[k])?.entries ?? []) active.add(e.id);
  }
  for (const id of [...players.keys()]) if (!active.has(id)) players.delete(id);

  const combat = fights.reduce((s, f) => s + f.duration, 0);
  const fightAt = (time: number) => fights.find((f) => time >= f.start && time <= f.end + 1000) ?? null;

  const deaths: Death[] = ((rep.deaths?.data ?? rep.deaths)?.entries ?? [])
    .filter((e: any) => players.has(e.id))
    .map((e: any) => {
      const p = players.get(e.id)!;
      const time = num(e.deathTime ?? e.timestamp);
      const f = fightAt(time);
      // Golpe final: último dano sofrido nos eventos da janela de morte
      const hits = (e.events ?? []).filter((ev: any) => ev.type === "damage" && ev.targetID === e.id && ev.ability);
      const last = hits[hits.length - 1];
      const kb = e.killingBlow ?? last?.ability ?? e.damage?.abilities?.[0] ?? null;
      const source = e.damage?.sources?.slice().sort((x: any, y: any) => num(y.total) - num(x.total))[0]?.name ?? null;
      return {
        playerId: e.id,
        name: p.name,
        className: p.className,
        time,
        fightId: f?.id ?? e.fight ?? null,
        fightName: f?.name ?? null,
        ability: kb ? { name: kb.name, icon: kb.abilityIcon ?? kb.icon ?? null } : null,
        source,
        overkill: num(e.overkill) || null,
      } as Death;
    })
    .sort((a: Death, b: Death) => a.time - b.time);

  const first = fights[0]?.start ?? 0;
  const last = fights.reduce((m, f) => Math.max(m, f.end), 0);
  const bosses = fights.filter((f) => f.isBoss);

  return {
    code: r.code,
    title: r.title,
    startTime: r.startTime,
    endTime: r.endTime,
    zone: r.zone?.name ?? null,
    owner: r.owner?.name ?? null,
    guild: r.guild?.name ?? null,
    url: WCL_REPORT_URL(r.code),
    fights,
    players: [...players.values()].sort((a, b) => a.name.localeCompare(b.name)),
    damage: statsFrom(rep.damage, players, combat),
    healing: statsFrom(rep.healing, players, combat, true),
    taken: statsFrom(rep.taken, players, combat),
    deaths,
    totals: {
      duration: last - first,
      combat,
      idle: Math.max(0, last - first - combat),
      bosses: new Set(bosses.map((f) => f.encounterID)).size,
      kills: bosses.filter((f) => f.kill).length,
      wipes: bosses.filter((f) => f.kill === false).length,
    },
  };
}

