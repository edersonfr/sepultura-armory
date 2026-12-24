import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Check, X } from "lucide-react";
import { abilityIcon, parseReportCode } from "@/lib/wcl-labels";
import { getPrep, type BuffKind, type ConsumableRow } from "@/lib/wcl-prep";
import { SectionTitle } from "@/components/SectionTitle";
import { ReportError, ReportHeader } from "@/components/analise/ReportHeader";
import { ConfigCredit, ScopeBar } from "@/components/analise/ScopeBar";
import { PlayerName } from "@/components/analise/ReportSections";

export const maxDuration = 60;

interface PageProps {
  params: Promise<{ codigo: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { codigo } = await params;
  return { title: `Preparo ${codigo} • Análise • Sepultura Armory`, robots: { index: false } };
}

const BUFFS: [BuffKind, string][] = [
  ["flask", "Frasco"],
  ["elixir", "Elixir"],
  ["food", "Comida"],
  ["alcohol", "Bebida"],
  ["scroll", "Pergaminho"],
];

const NAV = [
  ["consumiveis", "Consumíveis"],
  ["equipamento", "Equipamento"],
  ["debuffs", "Debuffs no chefe"],
] as const;

function BuffCell({ row, kind }: { row: ConsumableRow; kind: BuffKind }) {
  if (!row.pulls) return <span className="text-pedra/60">—</span>;
  const n = row.withBuff[kind];
  const pct = Math.round((n / row.pulls) * 100);
  const tone = pct >= 90 ? "text-vil" : pct > 0 ? "text-brasa" : "text-pedra/60";
  return (
    <span className={tone} title={`${n} de ${row.pulls} lutas de chefe`}>
      {pct}%
    </span>
  );
}

export default async function PreparoPage({ params }: PageProps) {
  const { codigo } = await params;
  if (parseReportCode(codigo) !== codigo) notFound();

  let res: Awaited<ReturnType<typeof getPrep>> | null = null;
  let error: string | null = null;
  let status: number | undefined;
  try {
    res = await getPrep(codigo);
  } catch (e) {
    error = (e as Error).message;
    status = (e as { status?: number }).status;
  }
  if (!res) return <ReportError error={error} status={status} />;
  const { a, r } = res;

  return (
    <div className="space-y-10">
      <ReportHeader a={a} active="preparo" />
      <ScopeBar basePath={`/analise/${a.code}/preparo`} hasBosses={r.hasBosses} nav={NAV} />

      <section id="consumiveis" className="scroll-mt-36 space-y-4">
        <SectionTitle
          title="Consumíveis"
          description={r.hasBosses ? `buffs no início de ${r.bossPulls} lutas de chefe` : "sem lutas de chefe neste relatório"}
        />
        {r.consumables.length === 0 ? (
          <p className="text-sm text-pedra">Nenhum consumível registrado.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-borda">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="bg-aco text-left text-xs text-pedra">
                <tr>
                  <th className="px-3 py-2 font-medium">Jogador</th>
                  {BUFFS.map(([k, label]) => (
                    <th key={k} className="px-3 py-2 text-right font-medium">{label}</th>
                  ))}
                  <th className="px-3 py-2 font-medium">Usou durante as lutas</th>
                </tr>
              </thead>
              <tbody>
                {r.consumables.map((row) => (
                  <tr key={row.id} className="border-t border-borda align-top">
                    <td className="px-3 py-2">
                      <PlayerName name={row.name} className={row.className} />
                      {row.buffNames.length > 0 && (
                        <div className="mt-0.5 max-w-[16rem] text-[11px] text-pedra" lang="en">{row.buffNames.join(", ")}</div>
                      )}
                    </td>
                    {BUFFS.map(([k]) => (
                      <td key={k} className="px-3 py-2 text-right font-mono text-xs">
                        <BuffCell row={row} kind={k} />
                      </td>
                    ))}
                    <td className="px-3 py-2 text-xs text-marfim">
                      {row.used.length ? (
                        <span className="flex flex-wrap gap-1.5">
                          {row.used.map((u) => (
                            <span key={u.name} className="rounded border border-borda bg-onix px-1.5 py-0.5" lang="en">
                              {u.name} <span className="text-pedra">×{u.count}</span>
                            </span>
                          ))}
                        </span>
                      ) : (
                        <span className="text-pedra">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-pedra">
          % das lutas de chefe em que a pessoa começou com o buff. <span className="text-vil">Verde</span>: 90% ou mais;{" "}
          <span className="text-brasa">laranja</span>: só em parte das lutas.
        </p>
      </section>

      <section id="equipamento" className="scroll-mt-36 space-y-4">
        <SectionTitle title="Equipamento" description="encantamentos que faltam" />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {r.gear.map((g) => (
            <article key={g.id} className="space-y-2 rounded-lg border border-borda bg-aco p-4">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <PlayerName name={g.name} className={g.className} />
                <span className={`font-mono text-xs ${g.missing.length ? "text-brasa" : "text-vil"}`}>
                  {g.enchanted}/{g.enchantable} encantados
                </span>
              </div>
              {g.weapon && (
                <p className="text-xs text-pedra">
                  Arma: <span className="text-marfim" lang="en">{g.weapon.item}</span>
                  {g.weapon.temporary ? (
                    <> · <span className="text-vil" lang="en">{g.weapon.temporary}</span></>
                  ) : (
                    <> · <span className="text-brasa">sem óleo/pedra</span></>
                  )}
                </p>
              )}
              {g.missing.length === 0 ? (
                <p className="flex items-center gap-1.5 text-xs text-vil"><Check className="h-3.5 w-3.5" /> Tudo encantado</p>
              ) : (
                <ul className="space-y-1">
                  {g.missing.map((s) => {
                    const icon = abilityIcon(s.icon);
                    return (
                      <li key={s.slot} className="flex items-center gap-2 text-xs">
                        {icon && <img src={icon} alt="" width={18} height={18} loading="lazy" className="h-[18px] w-[18px] rounded-sm" />}
                        <span className="w-24 shrink-0 text-pedra">{s.label}</span>
                        <span className="min-w-0 flex-1 truncate text-marfim" lang="en">{s.item}</span>
                        <X className="h-3.5 w-3.5 shrink-0 text-brasa" aria-label="sem encantamento" />
                      </li>
                    );
                  })}
                </ul>
              )}
            </article>
          ))}
        </div>
        <p className="text-xs text-pedra">
          Cabeça e pernas dependem de reputação ou de itens raros; vale olhar primeiro torso, costas, pulsos, mãos, pés e arma.
        </p>
      </section>

      <section id="debuffs" className="scroll-mt-36 space-y-4">
        <SectionTitle title="Debuffs no chefe" description="tempo ativo nos inimigos durante as lutas" />
        {r.debuffs.length === 0 ? (
          <p className="text-sm text-pedra">Nenhum debuff registrado.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-x-6 gap-y-2 md:grid-cols-2">
            {r.debuffs.map((d) => {
              const icon = abilityIcon(d.icon);
              return (
                <li key={d.name} className="space-y-1">
                  <div className="flex items-center gap-2 text-sm">
                    {icon && <img src={icon} alt="" width={18} height={18} loading="lazy" className="h-[18px] w-[18px] rounded-sm" />}
                    <span className={d.key ? "font-semibold text-marfim" : "text-pedra"} lang="en">{d.name}</span>
                    <span className="ml-auto font-mono text-xs text-marfim">{Math.round(d.uptime)}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-onix">
                    <div className={`h-1.5 rounded-full ${d.key ? "bg-sangue-vivo" : "bg-pedra/50"}`} style={{ width: `${d.uptime}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="text-xs text-pedra">
          Em destaque, os debuffs de grupo que aumentam o dano de todos (armadura, vulnerabilidades, maldições, marca do caçador).
        </p>
      </section>

      <ConfigCredit />
    </div>
  );
}
