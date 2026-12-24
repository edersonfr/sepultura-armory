// Blocos da aba Desempenho (componentes de servidor).
import type { ReactNode } from "react";
import { abilityIcon } from "@/lib/wcl-labels";
import type { AbilityShare, EnemySpell, PerfRow } from "@/lib/wcl-performance";
import { fmtCompact, fmtInt } from "@/lib/format";
import { PlayerName } from "./ReportSections";

const th = "px-3 py-2 font-medium";
const td = "px-3 py-2";

function Abilities({ list }: { list: AbilityShare[] }) {
  if (!list.length) return <span className="text-pedra">—</span>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {list.map((ab) => {
        const icon = abilityIcon(ab.icon);
        return (
          <span
            key={ab.name}
            title={`${ab.name}: ${fmtCompact(ab.total)} (${Math.round(ab.pct)}%)`}
            className="inline-flex items-center gap-1 rounded border border-borda bg-onix px-1.5 py-0.5 text-[11px] text-marfim"
          >
            {icon && <img src={icon} alt="" width={16} height={16} loading="lazy" className="h-4 w-4 rounded-sm" />}
            <span className="max-w-[9rem] truncate" lang="en">{ab.name}</span>
            <span className="text-pedra">{Math.round(ab.pct)}%</span>
          </span>
        );
      })}
    </span>
  );
}

const pct = (v: number | null, warnBelow?: number, warnAbove?: number) => {
  if (v == null) return <span className="text-pedra">—</span>;
  const warn = (warnBelow != null && v < warnBelow) || (warnAbove != null && v > warnAbove);
  return <span className={warn ? "text-brasa" : "text-marfim"}>{Math.round(v)}%</span>;
};

function Name({ r }: { r: PerfRow }) {
  return (
    <span className="whitespace-nowrap">
      <PlayerName name={r.name} className={r.className} />
      {r.spec && <span className="ml-1.5 text-[11px] text-pedra" lang="en">{r.spec}</span>}
    </span>
  );
}

function Deaths({ n }: { n: number }) {
  return <span className={n ? "text-sangue-vivo" : "text-pedra"}>{n || "—"}</span>;
}

function Table({ head, children, min = 720 }: { head: ReactNode; children?: ReactNode; min?: number }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-borda">
      <table className="w-full text-sm" style={{ minWidth: min }}>
        <thead className="bg-aco text-left text-xs text-pedra">{head}</thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function TanksBlock({ rows }: { rows: PerfRow[] }) {
  if (!rows.length) return <p className="text-sm text-pedra">Nenhum tanque identificado neste escopo.</p>;
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {rows.map((r) => (
        <article key={r.id} className="space-y-3 rounded-lg border border-borda bg-aco p-4">
          <h3 className="text-sm"><Name r={r} /></h3>
          <dl className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded bg-onix p-2">
              <dt className="text-[11px] text-pedra">Recebido/s</dt>
              <dd className="font-mono text-sm text-marfim">{fmtInt(r.dtps)}</dd>
            </div>
            <div className="rounded bg-onix p-2">
              <dt className="text-[11px] text-pedra">% do grupo</dt>
              <dd className="font-mono text-sm text-marfim">{Math.round(r.takenShare)}%</dd>
            </div>
            <div className="rounded bg-onix p-2">
              <dt className="text-[11px] text-pedra">Mortes</dt>
              <dd className="font-mono text-sm"><Deaths n={r.deaths} /></dd>
            </div>
          </dl>
          <div className="space-y-1">
            <p className="text-[11px] text-pedra">O que mais causou dano nele</p>
            <Abilities list={r.topTaken} />
          </div>
          <p className="text-[11px] text-pedra">
            Dano causado: {fmtCompact(r.damage)} ({fmtInt(r.dps)} DPS) · {r.cpm.toFixed(1)} lançamentos/min
          </p>
        </article>
      ))}
    </div>
  );
}

export function DamageTable({ rows }: { rows: PerfRow[] }) {
  if (!rows.length) return <p className="text-sm text-pedra">Sem dados de dano.</p>;
  const max = rows[0]?.dps || 1;
  return (
    <Table
      head={
        <tr>
          <th className={th}>#</th>
          <th className={th}>Jogador</th>
          <th className={`${th} text-right`}>DPS</th>
          <th className={`${th} text-right`} title="Parte do tempo de luta em que esteve atacando ou lançando">Ativo</th>
          <th className={`${th} text-right`} title="Lançamentos por minuto de luta">Lanç./min</th>
          <th className={th}>Principais habilidades</th>
          <th className={`${th} text-right`}>Mortes</th>
        </tr>
      }
    >
      {rows.map((r, i) => (
        <tr key={r.id} className="border-t border-borda align-top">
          <td className={`${td} font-mono text-xs text-pedra`}>{i + 1}</td>
          <td className={td}>
            <Name r={r} />
            <div className="mt-1 h-1 rounded-full bg-onix">
              <div className="h-1 rounded-full bg-sangue-vivo" style={{ width: `${(r.dps / max) * 100}%` }} />
            </div>
          </td>
          <td className={`${td} text-right font-mono text-xs text-marfim`}>{fmtInt(r.dps)}</td>
          <td className={`${td} text-right font-mono text-xs`}>{pct(r.activePct, 85)}</td>
          <td className={`${td} text-right font-mono text-xs text-marfim`}>{r.cpm.toFixed(1)}</td>
          <td className={td}><Abilities list={r.topDamage} /></td>
          <td className={`${td} text-right font-mono text-xs`}><Deaths n={r.deaths} /></td>
        </tr>
      ))}
    </Table>
  );
}

export function HealingTable({ rows }: { rows: PerfRow[] }) {
  if (!rows.length) return <p className="text-sm text-pedra">Nenhum curador identificado neste escopo.</p>;
  return (
    <Table
      head={
        <tr>
          <th className={th}>Jogador</th>
          <th className={`${th} text-right`}>HPS</th>
          <th className={`${th} text-right`} title="Cura que passou da vida máxima e foi desperdiçada">Overheal</th>
          <th className={`${th} text-right`}>Ativo</th>
          <th className={`${th} text-right`}>Lanç./min</th>
          <th className={`${th} text-right`}>Dissip.</th>
          <th className={th}>Principais curas</th>
          <th className={`${th} text-right`}>Mortes</th>
        </tr>
      }
    >
      {rows.map((r) => (
        <tr key={r.id} className="border-t border-borda align-top">
          <td className={td}><Name r={r} /></td>
          <td className={`${td} text-right font-mono text-xs text-marfim`}>{fmtInt(r.hps)}</td>
          <td className={`${td} text-right font-mono text-xs`}>{pct(r.overhealPct, undefined, 40)}</td>
          <td className={`${td} text-right font-mono text-xs`}>{pct(r.activePct, 85)}</td>
          <td className={`${td} text-right font-mono text-xs text-marfim`}>{r.cpm.toFixed(1)}</td>
          <td className={`${td} text-right font-mono text-xs text-marfim`}>{r.dispels || "—"}</td>
          <td className={td}><Abilities list={r.topHealing} /></td>
          <td className={`${td} text-right font-mono text-xs`}><Deaths n={r.deaths} /></td>
        </tr>
      ))}
    </Table>
  );
}

// ---------------------------------------------------------------------------

function MiniRank({ title, rows, value, detail, empty }: {
  title: string;
  rows: PerfRow[];
  value: (r: PerfRow) => number;
  detail?: (r: PerfRow) => string;
  empty: string;
}) {
  const list = rows.filter((r) => value(r) > 0).sort((a, b) => value(b) - value(a));
  return (
    <div className="rounded-lg border border-borda bg-aco p-4">
      <h3 className="text-xs font-medium text-pedra">{title}</h3>
      {list.length === 0 ? (
        <p className="mt-2 text-sm text-pedra">{empty}</p>
      ) : (
        <ol className="mt-2 space-y-1.5">
          {list.map((r) => (
            <li key={r.id} className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate">
                <PlayerName name={r.name} className={r.className} />
                {detail && <span className="ml-1.5 text-[11px] text-pedra" lang="en">{detail(r)}</span>}
              </span>
              <span className="shrink-0 font-mono text-xs text-marfim">{fmtInt(value(r))}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function UtilityBlock({ rows, enemySpells, dispelled }: {
  rows: PerfRow[];
  enemySpells: EnemySpell[];
  dispelled: { name: string; icon: string | null; total: number }[];
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <MiniRank
          title="Interrupções"
          rows={rows}
          value={(r) => r.interrupts}
          detail={(r) => r.interruptWith.join(", ")}
          empty="Ninguém interrompeu."
        />
        <MiniRank title="Dissipações" rows={rows} value={(r) => r.dispels} empty="Ninguém dissipou." />
        <MiniRank
          title="Dano recebido de aliados"
          rows={rows}
          value={(r) => r.friendlyDamage}
          empty="Ninguém foi atingido por aliados."
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-marfim">Magias inimigas: quantas passaram</h3>
          {enemySpells.length === 0 ? (
            <p className="text-sm text-pedra">Nenhuma magia interrompível registrada.</p>
          ) : (
            <Table
              min={420}
              head={
                <tr>
                  <th className={th}>Magia</th>
                  <th className={`${th} text-right`}>Iniciadas</th>
                  <th className={`${th} text-right`}>Cortadas</th>
                  <th className={`${th} text-right`}>Passaram</th>
                </tr>
              }
            >
              {enemySpells.map((s) => {
                const icon = abilityIcon(s.icon);
                const ratio = s.begun ? s.interrupted / s.begun : 0;
                return (
                  <tr key={s.name} className="border-t border-borda">
                    <td className={td}>
                      <span className="flex items-center gap-2">
                        {icon && <img src={icon} alt="" width={18} height={18} loading="lazy" className="h-[18px] w-[18px] rounded-sm" />}
                        <span className="text-marfim" lang="en">{s.name}</span>
                      </span>
                    </td>
                    <td className={`${td} text-right font-mono text-xs text-pedra`}>{s.begun}</td>
                    <td className={`${td} text-right font-mono text-xs text-vil`}>{s.interrupted}</td>
                    <td className={`${td} text-right font-mono text-xs ${ratio < 0.5 && s.completed > 2 ? "text-brasa" : "text-marfim"}`}>
                      {s.completed}
                    </td>
                  </tr>
                );
              })}
            </Table>
          )}
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-marfim">Efeitos dissipados</h3>
          {dispelled.length === 0 ? (
            <p className="text-sm text-pedra">Nada foi dissipado.</p>
          ) : (
            <ul className="divide-y divide-borda rounded-lg border border-borda">
              {dispelled.map((s) => {
                const icon = abilityIcon(s.icon);
                return (
                  <li key={s.name} className="flex items-center gap-2 px-3 py-2 text-sm">
                    {icon && <img src={icon} alt="" width={18} height={18} loading="lazy" className="h-[18px] w-[18px] rounded-sm" />}
                    <span className="flex-1 text-marfim" lang="en">{s.name}</span>
                    <span className="font-mono text-xs text-pedra">{s.total}×</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
