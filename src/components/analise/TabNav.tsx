import Link from "next/link";
import { ChevronDown } from "lucide-react";

export interface TabItem {
  key: string;
  href: string;
  label: string;
}

/**
 * Abas da área de análise.
 * Celular: menu suspenso (sem JavaScript, com <details>) mostrando a aba atual.
 * Telas maiores: abas lado a lado com a ativa sublinhada em vermelho.
 */
export function TabNav({ items, active, label }: { items: readonly TabItem[]; active: string; label: string }) {
  const current = items.find((i) => i.key === active) ?? items[0];
  return (
    <>
      {/* Celular */}
      <details className="group relative sm:hidden">
        <summary
          className="flex cursor-pointer list-none items-center justify-between rounded border border-borda bg-aco px-4 py-3 text-sm font-semibold text-marfim [&::-webkit-details-marker]:hidden"
          aria-label={`${label}: ${current.label}. Toque para trocar`}
        >
          <span className="flex items-center gap-2">
            <span className="h-4 w-[3px] rounded bg-sangue-vivo" aria-hidden />
            {current.label}
          </span>
          <ChevronDown className="h-4 w-4 text-pedra transition group-open:rotate-180" aria-hidden />
        </summary>
        <nav aria-label={label} className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded border border-borda bg-onix shadow-2xl">
          <ul>
            {items.map((i) => {
              const isActive = i.key === active;
              return (
                <li key={i.key}>
                  <Link
                    href={i.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`block border-l-[3px] px-4 py-3 text-sm transition ${
                      isActive
                        ? "border-sangue-vivo bg-aco font-semibold text-marfim"
                        : "border-transparent text-pedra hover:bg-aco hover:text-marfim"
                    }`}
                  >
                    {i.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </details>

      {/* Telas maiores */}
      <nav aria-label={label} className="hidden gap-1 border-b border-borda sm:flex">
        {items.map((i) => {
          const isActive = i.key === active;
          return (
            <Link
              key={i.key}
              href={i.href}
              aria-current={isActive ? "page" : undefined}
              className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                isActive ? "border-sangue-vivo text-marfim" : "border-transparent text-pedra hover:text-marfim"
              }`}
            >
              {i.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
