import type { Metadata } from "next";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { buildRecords, getGuildRuns, memberSlug, parseColor, type RecordHolder } from "@/lib/wcl-history";
import { fmtDate, fmtDuration, fmtInt } from "@/lib/format";
import { AnaliseNav } from "@/components/analise/AnaliseNav";
import { PlayerName } from "@/components/analise/ReportSections";

export const metadata: Metadata = {
  title: "Recordes • Análise • Sepultura Armory",
  description: "Recordes da guilda Sepultura por chefe no WoW Forever.",
};

/** Recalcula no máximo a cada 30 minutos (cada relatório já fica em cache). */
export const revalidate = 1800;
export const maxDuration = 60;

function Holder({ label, h, unit }: { label: string; h: RecordHolder | null; unit: string }) {
  return (
    <div className="rounded bg-onix p-2.5">
      <dt className="text-[11px] text-pedra">{label}</dt>
      {h ? (
        <dd className="mt-0.5 space-y-0.5 text-sm">
          <Link href={`/analise/membro/${memberSlug(h.name)}`} className="hover:underline">
            <PlayerName name={h.name} className={h.className} />
          </Link>
          <div className="font-mono text-xs text-marfim">
            {fmtInt(h.amount)} {unit} <span className="text-pedra">· {fmtDate(h.date)}</span>
          </div>
        </dd>
      ) : (
        <dd className="mt-0.5 text-sm text-pedra">—</dd>
      )}
    </div>
  );
}

export default async function RecordesPage() {
  let error: string | null = null;
  let records: ReturnType<typeof buildRecords> = [];
  let runsCount = 0;
  let hasRankings = false;
  try {
    const runs = await getGuildRuns(25);
    runsCount = runs.length;
    hasRankings = runs.some((r) => r.kills.length > 0);
    records = buildRecords(runs);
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
      <AnaliseNav active="recordes" />

      {error ? (
        <p className="rounded-lg border border-sangue-vivo/40 bg-sangue/10 p-4 text-sm text-marfim">
          Não foi possível falar com o Warcraft Logs agora ({error}).
        </p>
      ) : records.length === 0 ? (
        <p className="text-sm text-pedra">Ainda não há chefes nos relatórios da guilda.</p>
      ) : (
        <>
          <p className="text-sm text-pedra">
            Melhores marcas por chefe em {runsCount} {runsCount === 1 ? "relatório" : "relatórios"} da guilda.
            {!hasRankings && " O Warcraft Logs ainda não tem ranking para estas lutas, então DPS e HPS por chefe aparecem quando houver."}
          </p>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {records.map((r) => (
              <article key={r.encounterID} className="space-y-3 rounded-lg border border-borda bg-aco p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="font-semibold text-marfim" lang="en">{r.name}</h2>
                  <span className="text-xs text-pedra">
                    {r.kills} {r.kills === 1 ? "kill" : "kills"} · {r.wipes} {r.wipes === 1 ? "wipe" : "wipes"}
                  </span>
                </div>
                <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded bg-onix p-2.5">
                    <dt className="flex items-center gap-1.5 text-[11px] text-pedra">
                      <Trophy className="h-3 w-3 text-brasa" aria-hidden /> Kill mais rápida
                    </dt>
                    {r.fastest ? (
                      <dd className="mt-0.5 text-sm">
                        <Link href={`/analise/${r.fastest.code}`} className="font-mono text-marfim hover:underline">
                          {fmtDuration(r.fastest.duration)}
                        </Link>
                        <span className="ml-1.5 text-xs text-pedra">{fmtDate(r.fastest.date)}</span>
                      </dd>
                    ) : (
                      <dd className="mt-0.5 text-sm text-pedra">ainda sem kill</dd>
                    )}
                  </div>
                  <div className="rounded bg-onix p-2.5">
                    <dt className="text-[11px] text-pedra">Melhor parse</dt>
                    {r.bestParse ? (
                      <dd className="mt-0.5 text-sm">
                        <PlayerName name={r.bestParse.name} className={r.bestParse.className} />
                        <span className="ml-1.5 font-mono text-xs" style={{ color: parseColor(r.bestParse.parse) }}>
                          {Math.round(r.bestParse.parse)}
                        </span>
                      </dd>
                    ) : (
                      <dd className="mt-0.5 text-sm text-pedra">—</dd>
                    )}
                  </div>
                  <Holder label="Maior DPS" h={r.topDps} unit="DPS" />
                  <Holder label="Maior HPS" h={r.topHps} unit="HPS" />
                </dl>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
