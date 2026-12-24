// Listas de referência do WoW Forever (habilidades-chave, consumíveis, buffs).
// Geradas por scripts/build-analise-config.py a partir das planilhas RPB/CLA do bl4ut0.
import config from "@/data/analise/forever-config.json";

export interface TrackedEntry {
  name: string;
  ids: number[];
  lowerRankOnly?: number[];
  cooldown?: number;
  activeSeconds?: number;
  castTime?: number;
  note?: string;
  uptime?: boolean;
}

interface ClassConfig {
  single?: TrackedEntry[];
  aoe?: TrackedEntry[];
  cooldowns?: TrackedEntry[];
}

/** Junta entradas com o mesmo nome (ex.: "Frostbolt" grau 1 e graus 2+). */
function merge(list: TrackedEntry[] = []): TrackedEntry[] {
  const out = new Map<string, TrackedEntry>();
  for (const e of list) {
    const cur = out.get(e.name);
    if (!cur) out.set(e.name, { ...e, ids: [...e.ids], lowerRankOnly: [...(e.lowerRankOnly ?? [])] });
    else {
      cur.ids.push(...e.ids);
      cur.lowerRankOnly!.push(...(e.lowerRankOnly ?? []));
      cur.cooldown ??= e.cooldown;
    }
  }
  return [...out.values()];
}

const classes = config.classes as unknown as Record<string, ClassConfig>;

export function classAbilities(className: string) {
  const c = classes[className] ?? {};
  return { single: merge(c.single), aoe: merge(c.aoe), cooldowns: merge(c.cooldowns) };
}

export const CONSUMABLE_CASTS = merge(config.consumableCasts as unknown as TrackedEntry[]);
export const ENGINEERING = merge(config.engineering as unknown as TrackedEntry[]);

const buffs = config.buffs as unknown as {
  flask: number[];
  elixir: number[];
  alcohol: number[];
  food: number[];
  scrolls: { id: number; stat: string; lowerRank: boolean }[];
};
export const BUFF_IDS = {
  flask: new Set(buffs.flask),
  elixir: new Set(buffs.elixir),
  food: new Set(buffs.food),
  alcohol: new Set(buffs.alcohol),
  scroll: new Map(buffs.scrolls.map((s) => [s.id, s])),
};

export const CONFIG_SOURCE = config._source as unknown as {
  author: string;
  basedOn: string;
  rpb: string;
  cla: string;
  version: string;
};
