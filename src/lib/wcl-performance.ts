// Fase 2 — desempenho por função (tanques, dano, cura e utilidade).
// Só no servidor. Usa o mesmo cache do relatório: 30 dias quando fechado.
import { wclTables } from "./warcraftlogs";
import { getReportAnalysis, type ReportAnalysis, type Role } from "./wcl-reports";

export type Scope = "chefes" | "tudo";

export interface AbilityShare {
  name: string;
  icon: string | null;
  total: number;
  pct: number; // % do total do jogador
}

export interface PerfRow {
  id: number;
  name: string;
  className: string;
  spec: string | null;
  role: Role;
  damage: number;
  dps: number;
  healing: number;
  hps: number;
  overhealPct: number | null;
  taken: number;
  dtps: number;
  takenShare: number; // % do dano recebido pelo grupo
  activePct: number | null;
  casts: number;
  cpm: number; // lançamentos por minuto de luta
  interrupts: number;
  interruptWith: string[];
  dispels: number;
  friendlyDamage: number; // dano recebido de outros jogadores
  deaths: number;
  topDamage: AbilityShare[];
  topHealing: AbilityShare[];
  topTaken: AbilityShare[];
}

export interface EnemySpell {
  name: string;
  icon: string | null;
  begun: number;
  completed: number;
  interrupted: number;
}

export interface Performance {
  scope: Scope;
  hasBosses: boolean;
  fightTime: number; // ms de luta no escopo
  rows: PerfRow[];
  enemySpells: EnemySpell[]; // magias inimigas que podiam ser interrompidas
  dispelled: { name: string; icon: string | null; total: number }[];
}

const DAY = 86_400;
const FINISHED_AFTER_MS = 3 * 60 * 60 * 1000;


const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const data = (t: any) => t?.data ?? t ?? {};
export const cleanName = (n: string) => n.replace(/\s*\((Rank|Grau) \d+\)$/i, "");
const CLASSES = new Set(["Warrior", "Paladin", "Hunter", "Rogue", "Priest", "Shaman", "Mage", "Warlock", "Druid"]);

function top(abilities: any[] | undefined, total: number, n = 3): AbilityShare[] {
  if (!abilities?.length || !total) return [];
  // junta graus diferentes da mesma magia
  const merged = new Map<string, AbilityShare>();
  for (const a of abilities) {
    const name = cleanName(a.name ?? "?");
    const cur = merged.get(name) ?? { name, icon: a.icon ?? a.abilityIcon ?? null, total: 0, pct: 0 };
    cur.total += num(a.total);
    merged.set(name, cur);
  }
  return [...merged.values()]
    .sort((x, y) => y.total - x.total)
    .slice(0, n)
    .map((a) => ({ ...a, pct: (a.total / total) * 100 }));
}

/** Soma, por jogador, uma tabela de Interrupts/Dispels (organizada por magia inimiga). */
function perPlayer(table: any) {
  const totals = new Map<number, { total: number; with: Set<string> }>();
  const spells: any[] = [];
  for (const group of data(table).entries ?? []) {
    for (const spell of group.entries ?? [group]) {
      spells.push(spell);
      for (const d of spell.details ?? []) {
        const cur = totals.get(d.id) ?? { total: 0, with: new Set<string>() };
        cur.total += num(d.total);
        for (const ab of d.abilities ?? []) cur.with.add(cleanName(ab.name));
        totals.set(d.id, cur);
      }
    }
  }
  return { totals, spells };
}

export async function getPerformance(code: string, scope: Scope): Promise<{ a: ReportAnalysis; p: Performance }> {
  const a = await getReportAnalysis(code);
  const hasBosses = a.fights.some((f) => f.isBoss);
  const effective: Scope = scope === "chefes" && !hasBosses ? "tudo" : scope;

  const end = a.endTime - a.startTime;
  const finished = Date.now() - a.endTime > FINISHED_AFTER_MS;
  const kt = effective === "chefes" ? "killType: Encounters" : "killType: All";
  const r = await wclTables(
    code,
    end,
    {
      damage: `dataType: DamageDone, ${kt}`,
      healing: `dataType: Healing, ${kt}`,
      taken: `dataType: DamageTaken, ${kt}`,
      casts: `dataType: Casts, ${kt}`,
      interrupts: `dataType: Interrupts, ${kt}`,
      dispels: `dataType: Dispels, ${kt}`,
    },
    finished ? 30 * DAY : 300,
  );

  const fightTime =
    num(data(r.damage).totalTime) ||
    a.fights.filter((f) => effective === "tudo" || f.isBoss).reduce((s, f) => s + f.duration, 0) ||
    1;
  const seconds = fightTime / 1000;
  const minutes = fightTime / 60_000;

  const byId = (t: any) => new Map<number, any>((data(t).entries ?? []).map((e: any) => [e.id, e]));
  const dmg = byId(r.damage);
  const heal = byId(r.healing);
  const taken = byId(r.taken);
  const casts = byId(r.casts);
  const ints = perPlayer(r.interrupts);
  const disp = perPlayer(r.dispels);
  const groupTaken = [...taken.values()].reduce((s, e) => s + num(e.total), 0) || 1;

  const bossIds = new Set(a.fights.filter((f) => f.isBoss).map((f) => f.id));
  const deathsBy = new Map<number, number>();
  for (const x of a.deaths) {
    if (effective === "chefes" && (x.fightId == null || !bossIds.has(x.fightId))) continue;
    deathsBy.set(x.playerId, (deathsBy.get(x.playerId) ?? 0) + 1);
  }

  const rows: PerfRow[] = a.players
    .map((p) => {
      const de = dmg.get(p.id);
      const he = heal.get(p.id);
      const te = taken.get(p.id);
      const ce = casts.get(p.id);
      const damage = num(de?.total);
      const healing = num(he?.total);
      const over = num(he?.overheal);
      const tk = num(te?.total);
      const active = Math.max(num(de?.activeTime), num(he?.activeTime), num(ce?.activeTime));
      const friendlyDamage = (te?.sources ?? [])
        .filter((s: any) => CLASSES.has(s.type) && s.name !== p.name)
        .reduce((s: number, x: any) => s + num(x.total), 0);
      return {
        id: p.id,
        name: p.name,
        className: p.className,
        spec: p.spec,
        role: p.role,
        damage,
        dps: damage / seconds,
        healing,
        hps: healing / seconds,
        overhealPct: healing + over > 0 && over > 0 ? (over / (healing + over)) * 100 : null,
        taken: tk,
        dtps: tk / seconds,
        takenShare: (tk / groupTaken) * 100,
        activePct: active ? Math.min(100, (active / fightTime) * 100) : null,
        casts: num(ce?.total),
        cpm: num(ce?.total) / minutes,
        interrupts: ints.totals.get(p.id)?.total ?? 0,
        interruptWith: [...(ints.totals.get(p.id)?.with ?? [])],
        dispels: disp.totals.get(p.id)?.total ?? 0,
        friendlyDamage,
        deaths: deathsBy.get(p.id) ?? 0,
        topDamage: top(de?.abilities, damage),
        topHealing: top(he?.abilities, healing),
        topTaken: top(te?.abilities, tk),
      } satisfies PerfRow;
    })
    // fora do escopo (ex.: só fez trash) não entra
    .filter((x) => x.damage + x.healing + x.taken + x.casts > 0);

  const enemySpells: EnemySpell[] = ints.spells
    .map((s: any) => ({
      name: cleanName(s.name ?? "?"),
      icon: s.abilityIcon ?? null,
      begun: num(s.spellsBegun),
      completed: num(s.spellsCompleted),
      interrupted: num(s.spellsInterrupted) + num(s.spellChannelsInterrupted),
    }))
    .filter((s) => s.begun > 0)
    .sort((x, y) => y.completed - x.completed)
    .slice(0, 12);

  const dispelled = disp.spells
    .map((s: any) => ({
      name: cleanName(s.name ?? "?"),
      icon: s.abilityIcon ?? null,
      total: (s.details ?? []).reduce((t: number, d: any) => t + num(d.total), 0),
    }))
    .filter((s) => s.total > 0)
    .sort((x, y) => y.total - x.total)
    .slice(0, 12);

  return { a, p: { scope: effective, hasBosses, fightTime, rows, enemySpells, dispelled } };
}
