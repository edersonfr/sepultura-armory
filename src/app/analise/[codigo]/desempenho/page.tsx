import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { parseReportCode } from "@/lib/wcl-labels";
import { getPerformance, type Scope } from "@/lib/wcl-performance";
import { SectionTitle } from "@/components/SectionTitle";
import { ReportError, ReportHeader } from "@/components/analise/ReportHeader";
import { DamageTable, HealingTable, TanksBlock, UtilityBlock } from "@/components/analise/PerformanceSections";
import { ScopeBar } from "@/components/analise/ScopeBar";

/** Primeira leitura de um relatório pode demorar (várias tabelas do WCL). */
export const maxDuration = 60;

interface PageProps {
  params: Promise<{ codigo: string }>;
  searchParams: Promise<{ escopo?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { codigo } = await params;
  return { title: `Desempenho ${codigo} • Análise • Sepultura Armory`, robots: { index: false } };
}

const NAV = [
  ["tanques", "Tanques"],
  ["dano", "Dano"],
  ["cura", "Cura"],
  ["utilidade", "Utilidade"],
] as const;

export default async function DesempenhoPage({ params, searchParams }: PageProps) {
  const { codigo } = await params;
  const { escopo } = await searchParams;
  if (parseReportCode(codigo) !== codigo) notFound();
  const scope: Scope = escopo === "tudo" ? "tudo" : "chefes";

  let result: Awaited<ReturnType<typeof getPerformance>> | null = null;
  let error: string | null = null;
  let status: number | undefined;
  try {
    result = await getPerformance(codigo, scope);
  } catch (e) {
    error = (e as Error).message;
    status = (e as { status?: number }).status;
  }
  if (!result) return <ReportError error={error} status={status} />;

  const { a, p } = result;
  const byRole = (role: string) => p.rows.filter((r) => r.role === role);
  const tanks = byRole("tank").sort((x, y) => y.taken - x.taken);
  const dps = byRole("dps").sort((x, y) => y.dps - x.dps);
  const healers = byRole("healer").sort((x, y) => y.hps - x.hps);

  return (
    <div className="space-y-10">
      <ReportHeader a={a} active="desempenho" />

      <ScopeBar basePath={`/analise/${a.code}/desempenho`} scope={p.scope} hasBosses={p.hasBosses} fightTime={p.fightTime} nav={NAV} />

      <section id="tanques" className="scroll-mt-36 space-y-4">
        <SectionTitle title="Tanques" description="quanto e de onde apanharam" />
        <TanksBlock rows={tanks} />
      </section>

      <section id="dano" className="scroll-mt-36 space-y-4">
        <SectionTitle title="Dano" description="DPS, atividade e rotação" />
        <DamageTable rows={dps} />
        <p className="text-xs text-pedra">
          <span className="text-brasa">Laranja</span>: ativo abaixo de 85% do tempo de luta, ou overheal acima de 40% na cura.
          Passe o mouse sobre uma habilidade para ver o total.
        </p>
      </section>

      <section id="cura" className="scroll-mt-36 space-y-4">
        <SectionTitle title="Cura" description="cura efetiva, desperdício e dissipações" />
        <HealingTable rows={healers} />
      </section>

      <section id="utilidade" className="scroll-mt-36 space-y-4">
        <SectionTitle title="Utilidade" description="interrupções, dissipações e fogo amigo" />
        <UtilityBlock rows={p.rows} enemySpells={p.enemySpells} dispelled={p.dispelled} />
      </section>

      <p className="border-t border-borda pt-4 text-xs leading-relaxed text-pedra">
        Dados: <a href={a.url} target="_blank" rel="noopener noreferrer" className="text-marfim underline underline-offset-4 hover:text-white">Warcraft Logs</a>.
        A função de cada um (tanque, cura, dano) vem da especialização detectada pelo Warcraft Logs. Nomes de magias e
        inimigos aparecem como no log, em inglês.
      </p>
    </div>
  );
}
