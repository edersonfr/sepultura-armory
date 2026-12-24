import { Fragment } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { parseReportCode } from "@/lib/wcl-labels";
import { getAbilities, type AbilityRow, type ClassBlock } from "@/lib/wcl-abilities";
import type { Scope } from "@/lib/wcl-performance";
import { getClassInfo } from "@/lib/wow-constants";
import { classIdOf } from "@/lib/wcl-labels";
import { ReportError, ReportHeader } from "@/components/analise/ReportHeader";
import { ConfigCredit, ScopeBar } from "@/components/analise/ScopeBar";
import { PlayerName } from "@/components/analise/ReportSections";

export const maxDuration = 60;

interface PageProps {
  params: Promise<{ codigo: string }>;
  searchParams: Promise<{ escopo?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { codigo } = await params;
  return { title: `Habilidades ${codigo} • Análise • Sepultura Armory`, robots: { index: false } };
}

const KIND_LABEL: Record<AbilityRow["kind"], string> = {
  single: "Alvo único",
  aoe: "Área",
  cooldowns: "Recargas longas",
};

function Cell({ row, id }: { row: AbilityRow; id: number }) {
  const c = row.cells[id];
  if (!c || c.count === 0) {
    // recarga nunca usada é um alerta; habilidade comum não usada, só um traço
    return row.kind === "cooldowns" ? <span className="text-brasa">0</span> : <span className="text-pedra/60">—</span>;
  }
  return (
    <span className="whitespace-nowrap">
      <span className="text-marfim">{c.count}</span>
      {c.possible ? <span className="text-pedra"> / {c.possible}</span> : null}
      {c.lower > 0 && (
        <span className="ml-1 text-brasa" title="Lançamentos com grau menor que o máximo">
          ({c.lower} grau baixo)
        </span>
      )}
    </span>
  );
}

function ClassTable({ block }: { block: ClassBlock }) {
  const info = getClassInfo(classIdOf(block.className));
  const kinds = (["single", "aoe", "cooldowns"] as const).filter((k) => block.rows.some((r) => r.kind === k));
  return (
    <section id={`classe-${block.className.toLowerCase()}`} className="scroll-mt-36 space-y-3">
      <h2 className="flex items-center gap-3 font-display text-xl font-bold" style={{ color: info.color }}>
        <img src={info.icon} alt="" className="h-7 w-7 rounded-full border" style={{ borderColor: info.color }} />
        {info.name}
        <span className="font-sans text-xs font-normal text-pedra">{block.players.length}</span>
      </h2>
      <div className="overflow-x-auto rounded-lg border border-borda">
        <table className="w-full text-sm" style={{ minWidth: 260 + block.players.length * 130 }}>
          <thead className="bg-aco text-left text-xs text-pedra">
            <tr>
              <th className="px-3 py-2 font-medium">Habilidade</th>
              {block.players.map((p) => (
                <th key={p.id} className="px-3 py-2 text-right font-medium">
                  <PlayerName name={p.name} className={block.className} />
                  {p.spec && <div className="text-[10px] font-normal text-pedra" lang="en">{p.spec}</div>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {kinds.map((k) => (
              <Fragment key={k}>
                <tr className="border-t border-borda bg-onix">
                  <td colSpan={block.players.length + 1} className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-pedra">
                    {KIND_LABEL[k]}
                    {k === "cooldowns" && <span className="ml-2 font-normal normal-case tracking-normal">usos / possíveis</span>}
                  </td>
                </tr>
                {block.rows
                  .filter((r) => r.kind === k)
                  .map((r) => (
                    <tr key={`${k}-${r.name}`} className="border-t border-borda">
                      <td className="px-3 py-1.5 text-marfim" lang="en" title={r.note}>
                        {r.name}
                        {r.cooldown ? <span className="ml-1.5 text-[10px] text-pedra">{Math.round(r.cooldown / 60)} min</span> : null}
                      </td>
                      {block.players.map((p) => (
                        <td key={p.id} className="px-3 py-1.5 text-right font-mono text-xs">
                          <Cell row={r} id={p.id} />
                        </td>
                      ))}
                    </tr>
                  ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default async function HabilidadesPage({ params, searchParams }: PageProps) {
  const { codigo } = await params;
  const { escopo } = await searchParams;
  if (parseReportCode(codigo) !== codigo) notFound();
  const scope: Scope = escopo === "tudo" ? "tudo" : "chefes";

  let res: Awaited<ReturnType<typeof getAbilities>> | null = null;
  let error: string | null = null;
  let status: number | undefined;
  try {
    res = await getAbilities(codigo, scope);
  } catch (e) {
    error = (e as Error).message;
    status = (e as { status?: number }).status;
  }
  if (!res) return <ReportError error={error} status={status} />;
  const { a, r } = res;
  const nav = r.classes.map((c) => [`classe-${c.className.toLowerCase()}`, getClassInfo(classIdOf(c.className)).name] as const);

  return (
    <div className="space-y-10">
      <ReportHeader a={a} active="habilidades" />
      <ScopeBar basePath={`/analise/${a.code}/habilidades`} scope={r.scope} hasBosses={r.hasBosses} fightTime={r.fightTime} nav={nav} />

      <p className="max-w-3xl text-sm text-pedra">
        Quantas vezes cada um usou as habilidades que mais importam para a classe. Em <span className="text-marfim">recargas longas</span>,
        o segundo número é quantas vezes daria para usar nas lutas analisadas. Em{" "}
        <span className="text-brasa">laranja</span>: recarga nunca usada ou magia lançada com grau menor que o máximo.
      </p>

      {r.classes.length === 0 ? (
        <p className="text-sm text-pedra">Nenhuma habilidade acompanhada foi usada neste escopo.</p>
      ) : (
        r.classes.map((c) => <ClassTable key={c.className} block={c} />)
      )}

      <ConfigCredit />
    </div>
  );
}
