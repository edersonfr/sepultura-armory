import type { Metadata } from "next";
import Link from "next/link";
import { getGuildReports, getReportAnalysis, parseReportCode, type ReportAnalysis, type ReportListItem } from "@/lib/wcl-reports";
import { fmtDate, fmtDuration, fmtInt } from "@/lib/format";
import { AnaliseNav } from "@/components/analise/AnaliseNav";
import { CompareForm } from "@/components/analise/CompareForm";
import { PlayerName } from "@/components/analise/ReportSections";
import { SectionTitle } from "@/components/SectionTitle";

export const metadata: Metadata = {
  title: "Comparar runs • Análise • Sepultura Armory",
  robots: { index: false },
};
export const maxDuration = 60;

interface PageProps {
  searchParams: Promise<{ a?: string; b?: string }>;
}

/** Diferença B − A com cor: para tempo e mortes, menos é melhor. */
function Delta({ a, b, lowerIsBetter, format }: { a: number; b: number; lowerIsBetter?: boolean; format: (n: number) => string }) {
  const d = b - a;
  if (!a && !b) return <span className="text-pedra">—</span>;
  if (Math.abs(d) < 1e-9) return <span className="text-pedra">=</span>;
  const good = lowerIsBetter ? d < 0 : d > 0;
  return (
    <span className={good ? "text-vil" : "text-sangue-vivo"}>
      {d > 0 ? "+" : "−"}
      {format(Math.abs(d))}
    </span>
  );
}

function Summary({ a, b }: { a: ReportAnalysis; b: ReportAnalysis }) {
  const rows: [string, number, number, boolean, (n: number) => string][] = [
    ["Duração", a.totals.duration, b.totals.duration, true, fmtDuration],
    ["Tempo de luta", a.totals.combat, b.totals.combat, true, fmtDuration],
    ["Tempo parado", a.totals.idle, b.totals.idle, true, fmtDuration],
    ["Chefes mortos", a.totals.kills, b.totals.kills, false, (n) => String(n)],
    ["Wipes", a.totals.wipes, b.totals.wipes, true, (n) => String(n)],
    ["Mortes", a.deaths.length, b.deaths.length, true, (n) => String(n)],
  ];
  return (
    <div className="overflow-x-auto rounded-lg border border-borda">
      <table className="w-full min-w-[480px] text-sm">
        <thead className="bg-aco text-left text-xs text-pedra">
          <tr>
            <th className="px-3 py-2 font-medium" />
            <th className="px-3 py-2 text-right font-medium">A · {fmtDate(a.startTime)}</th>
            <th className="px-3 py-2 text-right font-medium">B · {fmtDate(b.startTime)}</th>
            <th className="px-3 py-2 text-right font-medium">Diferença</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, va, vb, lower, fmt]) => (
            <tr key={label} className="border-t border-borda">
              <td className="px-3 py-2 text-pedra">{label}</td>
              <td className="px-3 py-2 text-right font-mono text-xs text-marfim">{fmt(va)}</td>
              <td className="px-3 py-2 text-right font-mono text-xs text-marfim">{fmt(vb)}</td>
              <td className="px-3 py-2 text-right font-mono text-xs"><Delta a={va} b={vb} lowerIsBetter={lower} format={fmt} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Bosses({ a, b }: { a: ReportAnalysis; b: ReportAnalysis }) {
  const kill = (r: ReportAnalysis, id: number) => r.fights.find((f) => f.encounterID === id && f.kill) ?? null;
  const pulls = (r: ReportAnalysis, id: number) => r.fights.filter((f) => f.encounterID === id).length;
  const ids = [...new Set([...a.fights, ...b.fights].filter((f) => f.isBoss).map((f) => f.encounterID))];
  if (!ids.length) return <p className="text-sm text-pedra">Nenhum chefe nas duas runs.</p>;
  const nameOf = (id: number) => [...a.fights, ...b.fights].find((f) => f.encounterID === id)?.name ?? `#${id}`;
  return (
    <div className="overflow-x-auto rounded-lg border border-borda">
      <table className="w-full min-w-[560px] text-sm">
        <thead className="bg-aco text-left text-xs text-pedra">
          <tr>
            <th className="px-3 py-2 font-medium">Chefe</th>
            <th className="px-3 py-2 text-right font-medium">A</th>
            <th className="px-3 py-2 text-right font-medium">B</th>
            <th className="px-3 py-2 text-right font-medium">Diferença</th>
          </tr>
        </thead>
        <tbody>
          {ids.map((id) => {
            const ka = kill(a, id);
            const kb = kill(b, id);
            const cell = (k: typeof ka, n: number) =>
              k ? (
                <>
                  {fmtDuration(k.duration)}
                  {n > 1 && <span className="text-pedra"> · {n} pulls</span>}
                </>
              ) : n ? (
                <span className="text-sangue-vivo">sem kill ({n})</span>
              ) : (
                <span className="text-pedra">—</span>
              );
            return (
              <tr key={id} className="border-t border-borda">
                <td className="px-3 py-2 text-marfim" lang="en">{nameOf(id)}</td>
                <td className="px-3 py-2 text-right font-mono text-xs text-marfim">{cell(ka, pulls(a, id))}</td>
                <td className="px-3 py-2 text-right font-mono text-xs text-marfim">{cell(kb, pulls(b, id))}</td>
                <td className="px-3 py-2 text-right font-mono text-xs">
                  {ka && kb ? <Delta a={ka.duration} b={kb.duration} lowerIsBetter format={fmtDuration} /> : <span className="text-pedra">—</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Players({ a, b }: { a: ReportAnalysis; b: ReportAnalysis }) {
  const names = [...new Set([...a.players, ...b.players].map((p) => p.name))];
  const stat = (r: ReportAnalysis, name: string) => {
    const p = r.players.find((x) => x.name === name);
    if (!p) return null;
    const healer = p.role === "healer";
    const s = (healer ? r.healing : r.damage).find((x) => x.id === p.id);
    return { p, value: s?.perSecond ?? 0, healer, deaths: r.deaths.filter((d) => d.playerId === p.id).length };
  };
  const rows = names
    .map((n) => ({ n, sa: stat(a, n), sb: stat(b, n) }))
    .sort((x, y) => Number(!!(y.sa && y.sb)) - Number(!!(x.sa && x.sb)) || (y.sb?.value ?? 0) - (x.sb?.value ?? 0));
  return (
    <div className="overflow-x-auto rounded-lg border border-borda">
      <table className="w-full min-w-[620px] text-sm">
        <thead className="bg-aco text-left text-xs text-pedra">
          <tr>
            <th className="px-3 py-2 font-medium">Jogador</th>
            <th className="px-3 py-2 text-right font-medium">A</th>
            <th className="px-3 py-2 text-right font-medium">B</th>
            <th className="px-3 py-2 text-right font-medium">Diferença</th>
            <th className="px-3 py-2 text-right font-medium">Mortes A → B</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ n, sa, sb }) => {
            const ref = (sb ?? sa)!;
            const unit = ref.healer ? "HPS" : "DPS";
            return (
              <tr key={n} className="border-t border-borda">
                <td className="px-3 py-2">
                  <PlayerName name={n} className={ref.p.className} />
                  <span className="ml-1.5 text-[11px] text-pedra">{unit}</span>
                </td>
                <td className="px-3 py-2 text-right font-mono text-xs text-marfim">{sa ? fmtInt(sa.value) : <span className="text-pedra">não estava</span>}</td>
                <td className="px-3 py-2 text-right font-mono text-xs text-marfim">{sb ? fmtInt(sb.value) : <span className="text-pedra">não estava</span>}</td>
                <td className="px-3 py-2 text-right font-mono text-xs">
                  {sa && sb ? <Delta a={sa.value} b={sb.value} format={fmtInt} /> : <span className="text-pedra">—</span>}
                </td>
                <td className="px-3 py-2 text-right font-mono text-xs text-pedra">
                  {sa ? sa.deaths : "—"} → {sb ? sb.deaths : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default async function CompararPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const ca = sp.a ? parseReportCode(sp.a) : null;
  const cb = sp.b ? parseReportCode(sp.b) : null;

  let reports: ReportListItem[] = [];
  try {
    reports = await getGuildReports(25);
  } catch {}
  const options = reports.map((r) => ({ code: r.code, label: `${fmtDate(r.startTime)} · ${r.title || r.zone || r.code}` }));

  let pair: [ReportAnalysis, ReportAnalysis] | null = null;
  let error: string | null = null;
  if (ca && cb) {
    try {
      pair = await Promise.all([getReportAnalysis(ca), getReportAnalysis(cb)]);
    } catch (e) {
      error = (e as Error).message;
    }
  }

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <p className="text-xs font-medium uppercase tracking-[0.22em] text-pedra">Warcraft Logs Forever</p>
        <h1 className="font-display text-4xl font-bold text-marfim sm:text-5xl">Análise de logs</h1>
        <div className="h-[3px] w-24 bg-sangue-vivo" />
      </header>
      <AnaliseNav active="comparar" />

      <CompareForm options={options} a={ca ?? undefined} b={cb ?? undefined} />
      {reports.length < 2 && !pair && (
        <p className="text-sm text-pedra">
          A guilda tem {reports.length} {reports.length === 1 ? "relatório" : "relatórios"} por enquanto. Para comparar, cole o link de outro
          relatório do Forever em um dos campos.
        </p>
      )}

      {error && (
        <p className="rounded-lg border border-sangue-vivo/40 bg-sangue/10 p-4 text-sm text-marfim">
          Não foi possível abrir um dos relatórios ({error}).
        </p>
      )}

      {pair && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {pair.map((r, i) => (
              <Link key={r.code} href={`/analise/${r.code}`} className="rounded-lg border border-borda bg-aco p-4 transition hover:border-pedra">
                <p className="text-xs text-pedra">Run {i === 0 ? "A" : "B"} · {fmtDate(r.startTime)}</p>
                <p className="font-semibold text-marfim">{r.title || r.code}</p>
                <p className="text-xs text-pedra">{r.zone} · {r.players.length} jogadores</p>
              </Link>
            ))}
          </div>
          <section className="space-y-3">
            <SectionTitle title="Resumo" description="verde é melhora de A para B" />
            <Summary a={pair[0]} b={pair[1]} />
          </section>
          <section className="space-y-3">
            <SectionTitle title="Chefes" description="tempo da kill" />
            <Bosses a={pair[0]} b={pair[1]} />
          </section>
          <section className="space-y-3">
            <SectionTitle title="Jogadores" description="DPS ou HPS da run inteira" />
            <Players a={pair[0]} b={pair[1]} />
          </section>
        </>
      )}
    </div>
  );
}
