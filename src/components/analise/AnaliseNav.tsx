import Link from "next/link";

const LINKS = [
  { key: "relatorios", href: "/analise", label: "Relatórios" },
  { key: "recordes", href: "/analise/recordes", label: "Recordes" },
  { key: "membros", href: "/analise/membros", label: "Membros" },
  { key: "comparar", href: "/analise/comparar", label: "Comparar runs" },
] as const;

export type AnaliseSection = (typeof LINKS)[number]["key"];

/** Abas da área de análise da guilda. */
export function AnaliseNav({ active }: { active: AnaliseSection }) {
  return (
    <nav aria-label="Área de análise" className="flex gap-1 overflow-x-auto border-b border-borda">
      {LINKS.map((l) => {
        const isActive = l.key === active;
        return (
          <Link
            key={l.key}
            href={l.href}
            aria-current={isActive ? "page" : undefined}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              isActive ? "border-sangue-vivo text-marfim" : "border-transparent text-pedra hover:text-marfim"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Mini gráfico de linha (sem bibliotecas) para a evolução de um valor. */
export function Sparkline({ values, color = "#C8372D", width = 220, height = 48 }: {
  values: number[];
  color?: string;
  width?: number;
  height?: number;
}) {
  if (values.length < 2) return null;
  const max = Math.max(...values) || 1;
  const min = Math.min(...values);
  const span = max - min || 1;
  const step = width / (values.length - 1);
  const pts = values.map((v, i) => [i * step, height - 4 - ((v - min) / span) * (height - 8)]);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Evolução nas últimas runs">
      <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r={3} fill={color} />
    </svg>
  );
}
