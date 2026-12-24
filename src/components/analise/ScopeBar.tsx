import Link from "next/link";
import { fmtDuration } from "@/lib/format";

/** Barra fixa com o seletor "Só chefes / Run inteira" e atalhos para as seções. */
export function ScopeBar({
  basePath,
  scope,
  hasBosses,
  fightTime,
  nav,
}: {
  basePath: string;
  scope?: "chefes" | "tudo";
  hasBosses: boolean;
  fightTime?: number;
  nav: readonly (readonly [string, string])[];
}) {
  return (
    <div className="sticky top-[65px] z-30 -mx-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-borda bg-onix/95 px-4 py-2 backdrop-blur sm:top-[74px]">
      {scope && (
        <div role="group" aria-label="Quais lutas analisar" className="inline-flex rounded border border-borda bg-aco p-0.5">
          {(
            [
              ["chefes", "Só chefes"],
              ["tudo", "Run inteira"],
            ] as const
          ).map(([key, label]) => {
            const active = scope === key;
            const disabled = key === "chefes" && !hasBosses;
            return disabled ? (
              <span key={key} className="cursor-not-allowed rounded px-3 py-1.5 text-xs font-semibold text-pedra/50" title="Este relatório não tem lutas de chefe">
                {label}
              </span>
            ) : (
              <Link
                key={key}
                href={`${basePath}${key === "tudo" ? "?escopo=tudo" : ""}`}
                aria-current={active ? "true" : undefined}
                scroll={false}
                className={`rounded px-3 py-1.5 text-xs font-semibold transition ${active ? "bg-sangue text-marfim" : "text-pedra hover:text-marfim"}`}
              >
                {label}
              </Link>
            );
          })}
        </div>
      )}
      {fightTime != null && <span className="text-xs text-pedra">{fmtDuration(fightTime)} de luta analisados</span>}
      <ul className="flex gap-1 overflow-x-auto text-sm sm:ml-auto">
        {nav.map(([id, label]) => (
          <li key={id}>
            <a href={`#${id}`} className="block whitespace-nowrap rounded px-3 py-1.5 text-pedra transition hover:bg-aco hover:text-marfim">
              {label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Rodapé de crédito das listas do bl4ut0 (RPB/CLA). */
export function ConfigCredit({ extra }: { extra?: string }) {
  return (
    <p className="border-t border-borda pt-4 text-xs leading-relaxed text-pedra">
      Listas de habilidades, consumíveis e buffs:{" "}
      <a href="https://docs.google.com/spreadsheets/d/1hlqYGoEOaKzWdQq9mKp5tKme9bjSc9HT_28Rm7vz5xY" target="_blank" rel="noopener noreferrer" className="text-marfim underline underline-offset-4 hover:text-white">
        Role Performance Breakdown
      </a>{" "}
      e{" "}
      <a href="https://docs.google.com/spreadsheets/d/1iDJkYgGaau7koPjGZk4EITeSXjdKGllp-JW02IakNW8" target="_blank" rel="noopener noreferrer" className="text-marfim underline underline-offset-4 hover:text-white">
        Combat Log Analytics
      </a>{" "}
      para WoW Forever, de <span className="text-marfim">bl4ut0</span> (baseado no CLA original de Sariva). Dados dos logs: Warcraft Logs.
      {extra && <> {extra}</>}
    </p>
  );
}
