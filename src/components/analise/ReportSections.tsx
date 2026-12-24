// Blocos visuais da página de um relatório (componentes de servidor).
import { Skull } from "lucide-react";
import { getClassInfo } from "@/lib/wow-constants";
import { abilityIcon, classIdOf, ROLE_LABELS } from "@/lib/wcl-labels";
import type { Death, Fight, Player, PlayerStat, ReportAnalysis, Role } from "@/lib/wcl-reports";
import { fmtCompact, fmtDuration, fmtInt } from "@/lib/format";

export const classColor = (className: string) => getClassInfo(classIdOf(className)).color;

export function PlayerName({ name, className }: { name: string; className: string }) {
  return (
    <span className="font-medium" style={{ color: classColor(className) }}>
      {name}
    </span>
  );
}

// ---------------------------------------------------------------------------

export function StatCards({ a }: { a: ReportAnalysis }) {
  const idlePct = a.totals.duration ? Math.round((a.totals.idle / a.totals.duration) * 100) : 0;
  const cards = [
    { label: "Duração", value: fmtDuration(a.totals.duration), hint: `${idlePct}% parado entre lutas` },
    {
      label: "Chefes",
      value: a.totals.bosses ? `${a.totals.kills} ${a.totals.kills === 1 ? "morto" : "mortos"}` : "nenhum",
      hint: a.totals.wipes ? `${a.totals.wipes} ${a.totals.wipes === 1 ? "wipe" : "wipes"}` : "sem wipes",
    },
    { label: "Mortes", value: String(a.deaths.length), hint: a.deaths.length ? "veja abaixo quem e por quê" : "ninguém caiu" },
    { label: "Grupo", value: `${a.players.length} ${a.players.length === 1 ? "jogador" : "jogadores"}`, hint: `${a.fights.length} lutas` },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((c) => (
        <div key={c.label} className="rounded-lg border border-borda bg-aco p-4">
          <dt className="text-xs text-pedra">{c.label}</dt>
          <dd className="mt-1 font-display text-2xl font-bold text-marfim">{c.value}</dd>
          <dd className="mt-0.5 text-xs text-pedra">{c.hint}</dd>
        </div>
      ))}
    </dl>
  );
}

// ---------------------------------------------------------------------------

export function Composition({ players }: { players: Player[] }) {
  const roles: Role[] = ["tank", "healer", "dps"];
  return (
    <div className="space-y-3 rounded-lg border border-borda bg-aco p-4">
      {roles.map((role) => {
        const list = players.filter((p) => p.role === role);
        if (!list.length) return null;
        return (
          <div key={role} className="flex flex-col gap-2 sm:flex-row sm:items-start">
            <h3 className="w-28 shrink-0 pt-1 text-xs font-medium text-pedra">
              {ROLE_LABELS[role]} · {list.length}
            </h3>
            <ul className="flex flex-wrap gap-1.5">
              {list.map((p) => (
                <li
                  key={p.id}
                  title={[p.spec, p.maxItemLevel ? `iLvl ${p.maxItemLevel}` : null].filter(Boolean).join(" · ")}
                  className="rounded border border-borda bg-onix px-2 py-1 text-xs"
                >
                  <PlayerName name={p.name} className={p.className} />
                  {p.spec && <span className="ml-1.5 text-pedra" lang="en">{p.spec}</span>}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------

const fightTone = (f: Fight) =>
  !f.isBoss ? "bg-pedra/35" : f.kill ? "bg-vil" : "bg-sangue-vivo";

export function Timeline({ fights }: { fights: Fight[] }) {
  if (!fights.length) return null;
  const first = fights[0].start;
  const span = Math.max(1, fights.reduce((m, f) => Math.max(m, f.end), 0) - first);
  return (
    <div className="space-y-2">
      <div className="relative h-9 w-full overflow-hidden rounded border border-borda bg-onix" role="img"
        aria-label="Linha do tempo das lutas: cinza é trash, verde é chefe morto, vermelho é wipe; os espaços vazios são tempo parado.">
        {fights.map((f) => (
          <div
            key={f.id}
            title={`${f.name} · ${fmtDuration(f.duration)}`}
            className={`absolute inset-y-1 rounded-sm ${fightTone(f)}`}
            style={{ left: `${((f.start - first) / span) * 100}%`, width: `max(2px, ${(f.duration / span) * 100}%)` }}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-pedra">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-pedra/35" />Trash</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-vil" />Chefe morto</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-sangue-vivo" />Wipe</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm border border-borda bg-onix" />Parado</span>
        <span className="ml-auto">0:00 — {fmtDuration(span)}</span>
      </div>
    </div>
  );
}

export function FightsTable({ fights, deaths }: { fights: Fight[]; deaths: Death[] }) {
  const first = fights[0]?.start ?? 0;
  const deathsBy = new Map<number, number>();
  for (const d of deaths) if (d.fightId != null) deathsBy.set(d.fightId, (deathsBy.get(d.fightId) ?? 0) + 1);
  return (
    <div className="overflow-x-auto rounded-lg border border-borda">
      <table className="w-full min-w-[560px] text-sm">
        <thead className="bg-aco text-left text-xs text-pedra">
          <tr>
            <th className="px-3 py-2 font-medium">Luta</th>
            <th className="px-3 py-2 text-right font-medium">Início</th>
            <th className="px-3 py-2 text-right font-medium">Duração</th>
            <th className="px-3 py-2 text-right font-medium">Parado antes</th>
            <th className="px-3 py-2 text-right font-medium">Mortes</th>
            <th className="px-3 py-2 font-medium">Resultado</th>
          </tr>
        </thead>
        <tbody>
          {fights.map((f) => (
            <tr key={f.id} className={`border-t border-borda ${f.isBoss ? "bg-aco-alto/40" : ""}`}>
              <td className={`px-3 py-2 ${f.isBoss ? "font-semibold text-marfim" : "text-pedra"}`}>{f.name}</td>
              <td className="px-3 py-2 text-right font-mono text-xs text-pedra">{fmtDuration(f.start - first)}</td>
              <td className="px-3 py-2 text-right font-mono text-xs text-marfim">{fmtDuration(f.duration)}</td>
              <td className={`px-3 py-2 text-right font-mono text-xs ${f.idleBefore > 60_000 ? "text-brasa" : "text-pedra"}`}>
                {f.idleBefore ? fmtDuration(f.idleBefore) : "—"}
              </td>
              <td className="px-3 py-2 text-right text-xs text-pedra">{deathsBy.get(f.id) ?? "—"}</td>
              <td className="px-3 py-2 text-xs">
                {!f.isBoss ? (
                  <span className="text-pedra">Trash</span>
                ) : f.kill ? (
                  <span className="text-vil">Morto</span>
                ) : (
                  <span className="text-sangue-vivo">
                    Wipe{f.bossPercentage != null && ` · chefe com ${Math.round(f.bossPercentage)}%`}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function RankList({ stats, unit, showOverheal }: { stats: PlayerStat[]; unit: string; showOverheal?: boolean }) {
  if (!stats.length) return <p className="text-sm text-pedra">Sem dados.</p>;
  const max = stats[0].total || 1;
  const sum = stats.reduce((s, x) => s + x.total, 0) || 1;
  return (
    <ol className="space-y-2">
      {stats.map((s, i) => {
        const over = showOverheal && s.overheal ? (s.overheal / (s.total + s.overheal)) * 100 : null;
        return (
          <li key={s.id} className="space-y-1">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate">
                <span className="mr-2 font-mono text-xs text-pedra">{i + 1}</span>
                <PlayerName name={s.name} className={s.className} />
              </span>
              <span className="shrink-0 font-mono text-xs text-marfim">
                {fmtCompact(s.total)} · {fmtInt(s.perSecond)} {unit}
                <span className="text-pedra"> · {Math.round((s.total / sum) * 100)}%</span>
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-onix">
              <div className="h-1.5 rounded-full" style={{ width: `${(s.total / max) * 100}%`, background: classColor(s.className) }} />
            </div>
            {(s.activePct != null || over != null) && (
              <p className="text-[11px] text-pedra">
                {s.activePct != null && <>ativo {Math.round(s.activePct)}% do tempo</>}
                {s.activePct != null && over != null && " · "}
                {over != null && <>overheal {Math.round(over)}%</>}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}

// ---------------------------------------------------------------------------

export function DeathsList({ deaths, fights }: { deaths: Death[]; fights: Fight[] }) {
  if (!deaths.length) return <p className="text-sm text-pedra">Ninguém morreu nesta run.</p>;

  // Agrupa por luta, na ordem em que aconteceram
  const groups: { fight: Fight | null; deaths: Death[] }[] = [];
  for (const d of deaths) {
    const g = groups[groups.length - 1];
    if (g && (g.fight?.id ?? null) === d.fightId) g.deaths.push(d);
    else groups.push({ fight: fights.find((f) => f.id === d.fightId) ?? null, deaths: [d] });
  }

  return (
    <div className="space-y-3">
      {groups.map((g, gi) => {
        const f = g.fight;
        const result = !f ? null : !f.isBoss ? "trash" : f.kill ? "morto" : "wipe";
        return (
          <details key={gi} open={gi === 0 || g.deaths.length <= 8} className="group rounded-lg border border-borda bg-aco">
            <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 text-sm">
              <span className="font-semibold text-marfim" lang="en">{f?.name ?? "Fora de luta"}</span>
              {result === "wipe" && <span className="text-xs text-sangue-vivo">Wipe</span>}
              {result === "morto" && <span className="text-xs text-vil">Morto</span>}
              <span className="ml-auto text-xs text-pedra">
                {g.deaths.length} {g.deaths.length === 1 ? "morte" : "mortes"}
              </span>
              <span className="text-pedra transition group-open:rotate-90" aria-hidden>›</span>
            </summary>
            <ul className="divide-y divide-borda border-t border-borda">
              {g.deaths.map((d, i) => {
                const icon = abilityIcon(d.ability?.icon ?? null);
                return (
                  <li key={i} className={`flex items-center gap-3 px-4 py-2.5 text-sm ${i === 0 && f?.isBoss ? "bg-sangue/10" : ""}`}>
                    <span className="w-14 shrink-0 font-mono text-xs text-pedra">
                      {f ? `+${fmtDuration(d.time - f.start)}` : "—"}
                    </span>
                    {icon ? (
                      <img src={icon} alt="" width={24} height={24} loading="lazy" className="h-6 w-6 shrink-0 rounded border border-borda" />
                    ) : (
                      <Skull className="h-5 w-5 shrink-0 text-pedra" aria-hidden />
                    )}
                    <span className="min-w-0 flex-1">
                      <PlayerName name={d.name} className={d.className} />
                      <span className="text-pedra"> morreu para </span>
                      <span className="text-marfim" lang="en">{d.ability?.name ?? "causa desconhecida"}</span>
                      {d.source && d.source !== d.name && (
                        <span className="text-pedra"> de <span lang="en">{d.source}</span></span>
                      )}
                    </span>
                    {i === 0 && f?.isBoss && (
                      <span className="shrink-0 rounded border border-sangue-vivo/40 px-1.5 py-0.5 text-[10px] text-sangue-vivo">1ª morte</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
