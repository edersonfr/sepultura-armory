import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import type { ReportAnalysis } from "@/lib/wcl-reports";
import { fmtDateTime } from "@/lib/format";

const TABS = [
  { key: "resumo", label: "Resumo", path: "" },
  { key: "desempenho", label: "Desempenho", path: "/desempenho" },
  { key: "habilidades", label: "Habilidades", path: "/habilidades" },
  { key: "preparo", label: "Preparo", path: "/preparo" },
] as const;

export type ReportTab = (typeof TABS)[number]["key"];

/** Título do relatório + abas (Resumo, Desempenho…). */
export function ReportHeader({ a, active }: { a: ReportAnalysis; active: ReportTab }) {
  return (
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
      <nav aria-label="Abas do relatório" className="flex gap-1 overflow-x-auto border-b border-borda">
        {TABS.map((t) => {
          const isActive = t.key === active;
          return (
            <Link
              key={t.key}
              href={`/analise/${a.code}${t.path}`}
              aria-current={isActive ? "page" : undefined}
              className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                isActive ? "border-sangue-vivo text-marfim" : "border-transparent text-pedra hover:text-marfim"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}

export function BackLink() {
  return (
    <Link href="/analise" className="inline-flex items-center gap-1.5 text-sm text-pedra transition hover:text-marfim">
      <ArrowLeft className="h-4 w-4" />
      Todos os relatórios
    </Link>
  );
}

/** Aviso de erro ao abrir um relatório. */
export function ReportError({ error, status }: { error: string | null; status?: number }) {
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
