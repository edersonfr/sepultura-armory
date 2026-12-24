import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { getReportAnalysis, parseReportCode, type ReportAnalysis } from "@/lib/wcl-reports";
import { fmtDateTime } from "@/lib/format";
import { SectionTitle } from "@/components/SectionTitle";
import {
  Composition,
  DeathsList,
  FightsTable,
  RankList,
  StatCards,
  Timeline,
} from "@/components/analise/ReportSections";

interface PageProps {
  params: Promise<{ codigo: string }>;
}

export const revalidate = 600;

async function load(codigo: string): Promise<{ a: ReportAnalysis | null; error: string | null; status?: number }> {
  try {
    return { a: await getReportAnalysis(codigo), error: null };
  } catch (e) {
    return { a: null, error: (e as Error).message, status: (e as { status?: number }).status };
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { codigo } = await params;
  return { title: `Relatório ${codigo} • Análise • Sepultura Armory`, robots: { index: false } };
}

const NAV = [
  ["visao-geral", "Visão geral"],
  ["lutas", "Lutas"],
  ["dano", "Dano"],
  ["cura", "Cura"],
  ["recebido", "Dano recebido"],
  ["mortes", "Mortes"],
] as const;

export default async function RelatorioPage({ params }: PageProps) {
  const { codigo } = await params;
  if (parseReportCode(codigo) !== codigo) notFound();
  const { a, error, status } = await load(codigo);

  if (!a) {
    return (
      <div className="space-y-6">
        <BackLink />
        <div className="rounded-lg border border-sangue-vivo/40 bg-sangue/10 p-6 text-sm text-marfim">
          <p className="font-semibold">Não foi possível abrir este relatório.</p>
          <p className="mt-1 text-pedra">
            {status === 404 || /not exist|não encontrado|private|permission/i.test(error ?? "")
              ? "Ele não existe ou está privado. Peça para quem enviou mudar a visibilidade para Pública ou Não listada."
              : `O Warcraft Logs respondeu com um erro: ${error}`}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <header className="space-y-4">
        <BackLink />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <p className="text-xs font-medium uppercase tracking-[0.22em] text-pedra">
              {a.zone ?? "Relatório"}
              {a.guild && <> · {a.guild}</>}
            </p>
            <h1 className="font-display text-3xl font-bold text-marfim sm:text-4xl">{a.title || a.code}</h1>
            <p className="text-sm text-pedra">
              {fmtDateTime(a.startTime)}
              {a.owner && <> · enviado por {a.owner}</>}
            </p>
          </div>
          <a
            href={a.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded border border-borda bg-aco px-3 py-2 text-xs font-semibold text-marfim transition hover:border-pedra"
          >
            Ver no Warcraft Logs
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </header>

      <nav aria-label="Seções do relatório" className="sticky top-[65px] z-30 -mx-4 overflow-x-auto border-y border-borda bg-onix/95 px-4 backdrop-blur sm:top-[74px]">
          <ul className="flex gap-1 py-2 text-sm">
            {NAV.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} className="block whitespace-nowrap rounded px-3 py-1.5 text-pedra transition hover:bg-aco hover:text-marfim">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

      <section id="visao-geral" className="scroll-mt-36 space-y-4">
        <SectionTitle title="Visão geral" />
        <StatCards a={a} />
        <Composition players={a.players} />
      </section>

      <section id="lutas" className="scroll-mt-36 space-y-4">
        <SectionTitle title="Lutas" description="trash, chefes e tempo parado" />
        <Timeline fights={a.fights} />
        <FightsTable fights={a.fights} deaths={a.deaths} />
      </section>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
        <section id="dano" className="scroll-mt-36 space-y-4">
          <SectionTitle title="Dano causado" description="run inteira" />
          <RankList stats={a.damage} unit="DPS" />
        </section>
        <section id="cura" className="scroll-mt-36 space-y-4">
          <SectionTitle title="Cura" description="cura efetiva" />
          <RankList stats={a.healing} unit="HPS" showOverheal />
        </section>
      </div>

      <section id="recebido" className="scroll-mt-36 space-y-4">
        <SectionTitle title="Dano recebido" description="quem apanhou mais" />
        <RankList stats={a.taken} unit="por seg." />
      </section>

      <section id="mortes" className="scroll-mt-36 space-y-4">
        <SectionTitle title="Mortes" description="golpe final de cada uma" />
        <DeathsList deaths={a.deaths} fights={a.fights} />
      </section>

      <p className="border-t border-borda pt-4 text-xs leading-relaxed text-pedra">
        Dados: <a href={a.url} target="_blank" rel="noopener noreferrer" className="text-marfim underline underline-offset-4 hover:text-white">Warcraft Logs</a>.
        Nomes de inimigos e habilidades aparecem como no log, em inglês. Nomes de magias, itens e personagens pertencem à Blizzard Entertainment.
      </p>
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/analise" className="inline-flex items-center gap-1.5 text-sm text-pedra transition hover:text-marfim">
      <ArrowLeft className="h-4 w-4" />
      Todos os relatórios
    </Link>
  );
}
