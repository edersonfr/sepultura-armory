import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { buildMembers, getGuildRuns, memberSlug, parseColor } from "@/lib/wcl-history";
import { fmtInt } from "@/lib/format";
import { AnaliseNav } from "@/components/analise/AnaliseNav";
import { PlayerName } from "@/components/analise/ReportSections";

export const metadata: Metadata = {
  title: "Membros • Análise • Sepultura Armory",
  description: "Histórico de desempenho de cada membro nos relatórios da guilda.",
};

export const revalidate = 1800;
export const maxDuration = 60;

const ROLE_SINGULAR = { tank: "Tanque", healer: "Cura", dps: "Dano" } as const;

export default async function MembrosPage() {
  let error: string | null = null;
  let members: ReturnType<typeof buildMembers> = [];
  try {
    members = buildMembers(await getGuildRuns(25));
  } catch (e) {
    error = (e as Error).message;
  }

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <p className="text-xs font-medium uppercase tracking-[0.22em] text-pedra">Warcraft Logs Forever</p>
        <h1 className="font-display text-4xl font-bold text-marfim sm:text-5xl">Análise de logs</h1>
        <div className="h-[3px] w-24 bg-sangue-vivo" />
      </header>
      <AnaliseNav active="membros" />

      {error ? (
        <p className="rounded-lg border border-sangue-vivo/40 bg-sangue/10 p-4 text-sm text-marfim">
          Não foi possível falar com o Warcraft Logs agora ({error}).
        </p>
      ) : members.length === 0 ? (
        <p className="text-sm text-pedra">Ninguém aparece ainda nos relatórios da guilda.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-borda">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-aco text-left text-xs text-pedra">
              <tr>
                <th className="px-3 py-2 font-medium">Membro</th>
                <th className="px-3 py-2 font-medium">Função</th>
                <th className="px-3 py-2 text-right font-medium">Runs</th>
                <th className="px-3 py-2 text-right font-medium" title="Média da run inteira, na função principal">Média</th>
                <th className="px-3 py-2 text-right font-medium">Parse médio</th>
                <th className="px-3 py-2 text-right font-medium">Mortes/run</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const vals = m.runs.map((r) => (m.mainRole === "healer" ? r.hps : r.dps));
                const avg = vals.reduce((s, v) => s + v, 0) / (vals.length || 1);
                return (
                  <tr key={m.name} className="border-t border-borda">
                    <td className="px-3 py-2">
                      <Link href={`/analise/membro/${memberSlug(m.name)}`} className="hover:underline">
                        <PlayerName name={m.name} className={m.className} />
                      </Link>
                    </td>
                    <td className="px-3 py-2 text-xs text-pedra">{ROLE_SINGULAR[m.mainRole]}</td>
                    <td className="px-3 py-2 text-right font-mono text-xs text-marfim">{m.runs.length}</td>
                    <td className="px-3 py-2 text-right font-mono text-xs text-marfim">
                      {fmtInt(avg)} {m.mainRole === "healer" ? "HPS" : "DPS"}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-xs" style={{ color: parseColor(m.avgParse) }}>
                      {m.avgParse != null ? Math.round(m.avgParse) : "—"}
                    </td>
                    <td className={`px-3 py-2 text-right font-mono text-xs ${m.deathsPerRun >= 3 ? "text-brasa" : "text-pedra"}`}>
                      {m.deathsPerRun.toFixed(1)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Link href={`/analise/membro/${memberSlug(m.name)}`} aria-label={`Histórico de ${m.name}`}>
                        <ChevronRight className="ml-auto h-4 w-4 text-pedra" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-pedra">
        A função principal é a que a pessoa mais jogou nos relatórios. A média é da run inteira; o parse vem dos rankings do Warcraft Logs por chefe, quando existem.
      </p>
    </div>
  );
}
