// Utilidades da área de análise seguras para componentes de cliente (sem chamadas à API).

export const WCL_REPORT_URL = (code: string) => `https://forever.warcraftlogs.com/reports/${code}`;

/** Extrai o código de um link do WCL (…/reports/AbC123#fight=3) ou devolve o próprio código. */
export function parseReportCode(input: string): string | null {
  const s = input.trim();
  const m = s.match(/reports\/([A-Za-z0-9]{8,24})/) ?? s.match(/^([A-Za-z0-9]{8,24})$/);
  return m ? m[1] : null;
}

const CLASS_IDS: Record<string, number> = {
  Warrior: 1, Paladin: 2, Hunter: 3, Rogue: 4, Priest: 5, Shaman: 7, Mage: 8, Warlock: 9, Druid: 11,
};
export const classIdOf = (className: string) => CLASS_IDS[className] ?? 0;

export const abilityIcon = (icon: string | null) =>
  icon ? `https://wow.zamimg.com/images/wow/icons/medium/${icon.replace(/\.(jpg|png)$/i, "").toLowerCase()}.jpg` : null;

export const ROLE_LABELS = { tank: "Tanques", healer: "Curadores", dps: "Dano" } as const;
