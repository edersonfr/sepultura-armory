// Aba Preparo — consumíveis, encantamentos e debuffs nos chefes (Fase 3).
// Consumíveis: buffs de cada jogador no início de cada luta de chefe (CombatantInfo).
import { wclQuery, wclTables } from "./warcraftlogs";
import { getReportAnalysis, type ReportAnalysis } from "./wcl-reports";
import { BUFF_IDS, CONSUMABLE_CASTS, ENGINEERING, type TrackedEntry } from "./wcl-config";
import { cleanName } from "./wcl-performance";

export type BuffKind = "flask" | "elixir" | "food" | "alcohol" | "scroll";

export interface ConsumableRow {
  id: number;
  name: string;
  className: string;
  pulls: number; // lutas de chefe em que estava presente
  withBuff: Record<BuffKind, number>; // em quantas começou com o buff
  buffNames: string[]; // nomes dos frascos/elixires/comidas vistos
  used: { name: string; count: number }[]; // poções, pedras, engenharia usadas
}

export interface GearSlot {
  slot: number;
  label: string;
  item: string;
  icon: string | null;
  enchant: string | null;
  temporary?: string | null;
}

export interface GearRow {
  id: number;
  name: string;
  className: string;
  missing: GearSlot[];
  weapon: GearSlot | null;
  enchanted: number;
  enchantable: number;
}

export interface BossDebuff {
  name: string;
  icon: string | null;
  uptime: number; // %
  key: boolean;
}

export interface PrepResult {
  hasBosses: boolean;
  bossPulls: number;
  consumables: ConsumableRow[];
  gear: GearRow[];
  debuffs: BossDebuff[];
}

const DAY = 86_400;
const FINISHED_AFTER_MS = 3 * 60 * 60 * 1000;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

// Slots que aceitam encantamento permanente (índices de equipamento do WCL)
export const ENCHANT_SLOTS: Record<number, string> = {
  0: "Cabeça",
  1: "Pescoço",
  2: "Ombros",
  4: "Torso",
  6: "Pernas",
  7: "Pés",
  8: "Pulsos",
  9: "Mãos",
  14: "Costas",
  15: "Mão principal",
};

// Debuffs de grupo que importam nos chefes (por nome, sem grau)
const KEY_DEBUFFS = [
  "Sunder Armor", "Expose Armor", "Faerie Fire", "Faerie Fire (Feral)", "Curse of Recklessness",
  "Curse of the Elements", "Curse of Shadow", "Curse of Weakness", "Hunter's Mark", "Demoralizing Shout",
  "Demoralizing Roar", "Thunder Clap", "Shadow Vulnerability", "Shadow Weaving", "Fire Vulnerability",
  "Winter's Chill", "Judgement of Wisdom", "Judgement of Light", "Judgement of the Crusader", "Mangle",
  "Mark of Chaos", "Occult Poison", "Stormstrike", "Improved Scorch", "Insect Swarm", "Scorpid Sting",
];
const KEY_SET = new Set(KEY_DEBUFFS.map((n) => n.toLowerCase()));

function matchCasts(casts: Map<number, number>, list: TrackedEntry[]) {
  const out: { name: string; count: number }[] = [];
  for (const e of list) {
    const count = e.ids.reduce((s, id) => s + (casts.get(id) ?? 0), 0);
    if (count) out.push({ name: e.name, count });
  }
  return out;
}

async function combatantInfo(code: string, end: number, revalidate: number) {
  const all: any[] = [];
  let start = 0;
  for (let page = 0; page < 10; page++) {
    const d = await wclQuery<any>(
      `query($c:String!,$s:Float!,$e:Float!){ reportData { report(code:$c) {
        events(dataType: CombatantInfo, killType: Encounters, startTime:$s, endTime:$e, limit: 10000) { data nextPageTimestamp }
      } } }`,
      { c: code, s: start, e: end },
      revalidate,
    );
    const ev = d.reportData.report?.events;
    all.push(...(ev?.data ?? []));
    if (!ev?.nextPageTimestamp) break;
    start = ev.nextPageTimestamp;
  }
  return all;
}

export async function getPrep(code: string): Promise<{ a: ReportAnalysis; r: PrepResult }> {
  const a = await getReportAnalysis(code);
  const hasBosses = a.fights.some((f) => f.isBoss);
  const end = a.endTime - a.startTime;
  const revalidate = Date.now() - a.endTime > FINISHED_AFTER_MS ? 30 * DAY : 300;
  const kt = hasBosses ? "killType: Encounters" : "killType: All";

  const [tables, ci] = await Promise.all([
    wclTables(
      code,
      end,
      {
        casts: `dataType: Casts, ${kt}`,
        damage: `dataType: DamageDone, ${kt}`,
        healing: `dataType: Healing, ${kt}`,
        debuffs: `dataType: Debuffs, hostilityType: Enemies, ${kt}`,
      },
      revalidate,
    ),
    hasBosses ? combatantInfo(code, end, revalidate) : Promise.resolve([]),
  ]);

  const players = new Map(a.players.map((p) => [p.id, p]));

  // --- Consumíveis no início de cada luta de chefe
  const rowsMap = new Map<number, ConsumableRow>();
  for (const ev of ci) {
    const p = players.get(ev.sourceID);
    if (!p) continue;
    const row =
      rowsMap.get(p.id) ??
      ({
        id: p.id,
        name: p.name,
        className: p.className,
        pulls: 0,
        withBuff: { flask: 0, elixir: 0, food: 0, alcohol: 0, scroll: 0 },
        buffNames: [],
        used: [],
      } as ConsumableRow);
    row.pulls++;
    const seen = new Set<BuffKind>();
    for (const aura of ev.auras ?? []) {
      const id = num(aura.ability);
      let kind: BuffKind | null = null;
      if (BUFF_IDS.flask.has(id)) kind = "flask";
      else if (BUFF_IDS.elixir.has(id)) kind = "elixir";
      else if (BUFF_IDS.food.has(id)) kind = "food";
      else if (BUFF_IDS.alcohol.has(id)) kind = "alcohol";
      else if (BUFF_IDS.scroll.has(id)) kind = "scroll";
      if (!kind) continue;
      seen.add(kind);
      const label = aura.name ? cleanName(aura.name) : null;
      if (label && !row.buffNames.includes(label)) row.buffNames.push(label);
    }
    for (const k of seen) row.withBuff[k]++;
    rowsMap.set(p.id, row);
  }

  // Poções, pedras de vida, runas e engenharia usadas (lançamentos)
  for (const e of tables.casts?.data?.entries ?? []) {
    const p = players.get(e.id);
    if (!p) continue;
    const casts = new Map<number, number>();
    for (const ab of e.abilities ?? []) casts.set(ab.guid, (casts.get(ab.guid) ?? 0) + num(ab.total));
    const used = [...matchCasts(casts, CONSUMABLE_CASTS), ...matchCasts(casts, ENGINEERING)];
    if (!used.length) continue;
    const row =
      rowsMap.get(p.id) ??
      ({
        id: p.id,
        name: p.name,
        className: p.className,
        pulls: 0,
        withBuff: { flask: 0, elixir: 0, food: 0, alcohol: 0, scroll: 0 },
        buffNames: [],
        used: [],
      } as ConsumableRow);
    row.used = used.sort((x, y) => y.count - x.count);
    rowsMap.set(p.id, row);
  }

  // --- Equipamento (do jogador visto na tabela de dano/cura)
  const gearSrc = new Map<number, any[]>();
  for (const k of ["damage", "healing"] as const)
    for (const e of tables[k]?.data?.entries ?? []) if (e.gear?.length && !gearSrc.has(e.id)) gearSrc.set(e.id, e.gear);

  const gear: GearRow[] = [];
  for (const [id, items] of gearSrc) {
    const p = players.get(id);
    if (!p) continue;
    const missing: GearSlot[] = [];
    let enchanted = 0;
    let enchantable = 0;
    let weapon: GearSlot | null = null;
    for (const g of items) {
      if (!g?.id || !(g.slot in ENCHANT_SLOTS)) continue;
      enchantable++;
      const slot: GearSlot = {
        slot: g.slot,
        label: ENCHANT_SLOTS[g.slot],
        item: g.name ?? `Item ${g.id}`,
        icon: g.icon ?? null,
        enchant: g.permanentEnchantName ?? (g.permanentEnchant ? `#${g.permanentEnchant}` : null),
      };
      if (g.slot === 15) weapon = { ...slot, temporary: g.temporaryEnchantName ?? null };
      if (slot.enchant) enchanted++;
      else missing.push(slot);
    }
    gear.push({ id, name: p.name, className: p.className, missing, weapon, enchanted, enchantable });
  }
  gear.sort((x, y) => y.missing.length - x.missing.length || x.name.localeCompare(y.name));

  // --- Debuffs nos inimigos durante as lutas
  const dd = tables.debuffs?.data ?? {};
  const totalTime = num(dd.totalTime) || 1;
  const merged = new Map<string, BossDebuff>();
  for (const au of dd.auras ?? []) {
    const name = cleanName(au.name ?? "?");
    const cur = merged.get(name);
    const up = (num(au.totalUptime) / totalTime) * 100;
    if (!cur) merged.set(name, { name, icon: au.abilityIcon ?? null, uptime: up, key: KEY_SET.has(name.toLowerCase()) });
    else cur.uptime = Math.max(cur.uptime, up);
  }
  const debuffs = [...merged.values()]
    .filter((d) => d.key || d.uptime >= 5)
    .map((d) => ({ ...d, uptime: Math.min(100, d.uptime) }))
    .sort((x, y) => Number(y.key) - Number(x.key) || y.uptime - x.uptime)
    .slice(0, 24);

  const bossPulls = a.fights.filter((f) => f.isBoss).length;
  const consumables = [...rowsMap.values()].sort((x, y) => x.name.localeCompare(y.name));
  return { a, r: { hasBosses, bossPulls, consumables, gear, debuffs } };
}
