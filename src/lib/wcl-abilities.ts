// Aba Habilidades — uso das habilidades-chave de cada classe (listas do RPB/bl4ut0).
import { wclTables } from "./warcraftlogs";
import { getReportAnalysis, type ReportAnalysis } from "./wcl-reports";
import { classAbilities, type TrackedEntry } from "./wcl-config";
import type { Scope } from "./wcl-performance";

export interface AbilityCell {
  count: number;
  lower: number; // lançamentos com grau menor que o máximo
  possible?: number; // recargas: quantas vezes daria para usar
}

export interface AbilityRow {
  name: string;
  kind: "single" | "aoe" | "cooldowns";
  cooldown?: number;
  note?: string;
  cells: Record<number, AbilityCell>; // por id do jogador
}

export interface ClassBlock {
  className: string;
  players: { id: number; name: string; spec: string | null }[];
  rows: AbilityRow[];
}

export interface AbilitiesResult {
  scope: Scope;
  hasBosses: boolean;
  fightTime: number;
  classes: ClassBlock[];
}

const DAY = 86_400;
const FINISHED_AFTER_MS = 3 * 60 * 60 * 1000;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

export async function getAbilities(code: string, scope: Scope): Promise<{ a: ReportAnalysis; r: AbilitiesResult }> {
  const a = await getReportAnalysis(code);
  const hasBosses = a.fights.some((f) => f.isBoss);
  const effective: Scope = scope === "chefes" && !hasBosses ? "tudo" : scope;
  const finished = Date.now() - a.endTime > FINISHED_AFTER_MS;
  const kt = effective === "chefes" ? "killType: Encounters" : "killType: All";

  const t = await wclTables(code, a.endTime - a.startTime, { casts: `dataType: Casts, ${kt}` }, finished ? 30 * DAY : 300);
  const entries: any[] = t.casts?.data?.entries ?? [];
  const castsBy = new Map<number, Map<number, number>>();
  for (const e of entries) {
    const m = new Map<number, number>();
    for (const ab of e.abilities ?? []) m.set(ab.guid, (m.get(ab.guid) ?? 0) + num(ab.total));
    castsBy.set(e.id, m);
  }

  const fights = a.fights.filter((f) => effective === "tudo" || f.isBoss);
  const fightTime = fights.reduce((s, f) => s + f.duration, 0) || 1;
  const possibleUses = (cd: number) => fights.reduce((s, f) => s + Math.floor(f.duration / 1000 / cd) + 1, 0);

  const byClass = new Map<string, typeof a.players>();
  for (const p of a.players) {
    if (!castsBy.has(p.id)) continue; // não estava no escopo
    if (!byClass.has(p.className)) byClass.set(p.className, []);
    byClass.get(p.className)!.push(p);
  }

  const classes: ClassBlock[] = [...byClass.entries()]
    .map(([className, players]) => {
      const cfg = classAbilities(className);
      const rows: AbilityRow[] = [];
      for (const kind of ["single", "aoe", "cooldowns"] as const) {
        for (const entry of cfg[kind] as TrackedEntry[]) {
          const lowerSet = new Set(entry.lowerRankOnly ?? []);
          const cells: Record<number, AbilityCell> = {};
          let any = 0;
          for (const p of players) {
            const casts = castsBy.get(p.id)!;
            let count = 0;
            let lower = 0;
            for (const id of entry.ids) {
              const n = casts.get(id) ?? 0;
              count += n;
              if (lowerSet.has(id)) lower += n;
            }
            any += count;
            cells[p.id] = {
              count,
              lower,
              ...(kind === "cooldowns" && entry.cooldown ? { possible: possibleUses(entry.cooldown) } : {}),
            };
          }
          if (any > 0) rows.push({ name: entry.name, kind, cooldown: entry.cooldown, note: entry.note, cells });
        }
      }
      return {
        className,
        players: players.map((p) => ({ id: p.id, name: p.name, spec: p.spec })).sort((x, y) => x.name.localeCompare(y.name)),
        rows,
      };
    })
    .filter((c) => c.rows.length)
    .sort((x, y) => x.className.localeCompare(y.className));

  return { a, r: { scope: effective, hasBosses, fightTime, classes } };
}
