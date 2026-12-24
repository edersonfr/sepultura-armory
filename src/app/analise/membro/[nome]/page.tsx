import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { buildMembers, getGuildRuns, parseColor } from "@/lib/wcl-history";
import { getClassInfo } from "@/lib/wow-constants";
import { classIdOf } from "@/lib/wcl-labels";
import { fmtDate, fmtInt } from "@/lib/format";
import { SectionTitle } from "@/components/SectionTitle";
import { Sparkline } from "@/components/analise/AnaliseNav";

export const revalidate = 1800;
export const maxDuration = 60;

interface PageProps {
  params: Promise<{ nome: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { nome } = await params;
  return { title: `${decodeURIComponent(nome)} • Análise • Sepultura Armory`, robots: { index: false } };
}

const ROLE_SINGULAR = { tank: "Tanque", healer: "Cura", dps: "Dano" } as const;

export default async function MembroPage({ params }: PageProps) {
  const { nome } = await params;
  const name = decodeURIComponent(nome);
  const members = buildMembers(await getGuildRuns(25));
  const m = members.find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!m) return notFound();

  const info = getClassInfo(classIdOf(m.className));
  const healer = m.mainRole === "healer";
  const unit = healer ? "HPS" : "DPS";
  const values = [...m.runs].reverse().map((r) => (healer ? r.hps : r.dps));
  const best = Math.max(...values, 0);
  const avg = values.reduce((s, v) => s + v, 0) / (values.length || 1);

  // Melhor marca por chefe
  const byBoss = new Map<string, { amount: number; parse: number | null; kills: number }>();
  for (const r of m.runs)
    for (const b of r.bosses) {
      const cur = byBoss.get(b.name) ?? { amount: 0, parse: null, kills: 0 };
      cur.kills++;
      cur.amount = Math.max(cur.amount, b.amount);
      if (b.parse != null) cur.parse = Math.max(cur.parse ?? 0, b.parse);
      byBoss.set(b.name, cur);
    }

  return (
    <div className="space-y-10">
      <header className="space-y-4">
        <Link href="/analise/membros" className="inline-flex items-center gap-1.5 text-sm text-pedra transition hover:text-marfim">
          <ArrowLeft className="h-4 w-4" />
          Todos os membros
        </Link>
        <div className="flex items-center gap-4">
          <img src={info.icon} alt="" className="h-14 w-14 rounded-full border-2" style={{ borderColor: info.color }} />
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.22em] text-pedra">
              {info.name} · {ROLE_SINGULAR[m.mainRole]}
            </p>
            <h1 className="font-display text-4xl font-bold" style={{ color: info.color }}>{m.name}</h1>
          </div>
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          ["Runs", String(m.runs.length)],
          [`${unit} médio`, fmtInt(avg)],
          [`Melhor ${unit}`, fmtInt(best)],
          ["Parse médio", m.avgParse != null ? String(Math.round(m.avgParse)) : "—"],
          ["Mortes por run", m.deathsPerRun.toFixed(1)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg border border-borda bg-aco p-4">
            <dt className="text-xs text-pedra">{label}</dt>
            <dd className="mt-1 font-display text-2xl font-bold text-marfim" style={label === "Parse médio" ? { color: parseColor(m.avgParse) } : undefined}>
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {values.length >= 2 && (
        <section className="space-y-3">
          <SectionTitle title="Evolução" description={`${unit} da run inteira, da mais antiga à mais recente`} />
          <div className="rounded-lg border border-borda bg-aco p-4">
            <Sparkline values={values} color={info.color} width={640} height={80} />
          </div>
        </section>
      )}

      {byBoss.size > 0 && (
        <section className="space-y-3">
          <SectionTitle title="Por chefe" description="melhor marca em cada um" />
          <div className="overflow-x-auto rounded-lg border border-borda">
            <table className="w-full min-w-[420px] text-sm">
              <thead className="bg-aco text-left text-xs text-pedra">
                <tr>
                  <th className="px-3 py-2 font-medium">Chefe</th>
                  <th className="px-3 py-2 text-right font-medium">Kills</th>
                  <th className="px-3 py-2 text-right font-medium">Melhor {unit}</th>
                  <th className="px-3 py-2 text-right font-medium">Melhor parse</th>
                </tr>
              </thead>
              <tbody>
                {[...byBoss.entries()].map(([boss, b]) => (
                  <tr key={boss} className="border-t border-borda">
                    <td className="px-3 py-2 text-marfim" lang="en">{boss}</td>
                    <td className="px-3 py-2 text-right font-mono text-xs text-pedra">{b.kills}</td>
                    <td className="px-3 py-2 text-right font-mono text-xs text-marfim">{fmtInt(b.amount)}</td>
                    <td className="px-3 py-2 text-right font-mono text-xs" style={{ color: parseColor(b.parse) }}>
                      {b.parse != null ? Math.round(b.parse) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="space-y-3">
        <SectionTitle title="Runs" description="mais recentes primeiro" />
        <div className="overflow-x-auto rounded-lg border border-borda">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-aco text-left text-xs text-pedra">
              <tr>
                <th className="px-3 py-2 font-medium">Data</th>
                <th className="px-3 py-2 font-medium">Run</th>
                <th className="px-3 py-2 font-medium">Função</th>
                <th className="px-3 py-2 text-right font-medium">DPS</th>
                <th className="px-3 py-2 text-right font-medium">HPS</th>
                <th className="px-3 py-2 text-right font-medium">Ativo</th>
                <th className="px-3 py-2 text-right font-medium">Mortes</th>
              </tr>
            </thead>
            <tbody>
              {m.runs.map((r) => (
                <tr key={r.code} className="border-t border-borda">
                  <td className="px-3 py-2 text-xs text-pedra">{fmtDate(r.date)}</td>
                  <td className="px-3 py-2">
                    <Link href={`/analise/${r.code}/desempenho`} className="text-marfim hover:underline">{r.title || r.zone || r.code}</Link>
                  </td>
                  <td className="px-3 py-2 text-xs text-pedra">
                    {ROLE_SINGULAR[r.role]}
                    {r.spec && <span className="ml-1" lang="en">· {r.spec}</span>}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-xs text-marfim">{r.dps ? fmtInt(r.dps) : "—"}</td>
                  <td className="px-3 py-2 text-right font-mono text-xs text-marfim">{r.hps ? fmtInt(r.hps) : "—"}</td>
                  <td className="px-3 py-2 text-right font-mono text-xs text-pedra">{r.activePct != null ? `${Math.round(r.activePct)}%` : "—"}</td>
                  <td className={`px-3 py-2 text-right font-mono text-xs ${r.deaths ? "text-sangue-vivo" : "text-pedra"}`}>{r.deaths || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="border-t border-borda pt-4 text-xs text-pedra">
        Dados dos relatórios da guilda no Warcraft Logs. DPS e HPS são da run inteira (trash e chefes); por chefe, quando o Warcraft Logs tem ranking da luta.
      </p>
    </div>
  );
}
