"use client";

import { useRef } from "react";
import { ChevronDown } from "lucide-react";

/**
 * Atalhos para as seções da página.
 * Celular: menu suspenso "Ir para…" que fecha ao escolher.
 * Telas maiores: links lado a lado.
 */
export function SectionJump({ nav, className = "" }: { nav: readonly (readonly [string, string])[]; className?: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  if (!nav.length) return null;
  return (
    <div className={className}>
      <details ref={ref} className="group relative sm:hidden">
        <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded border border-borda bg-aco px-3 py-1.5 text-xs font-semibold text-marfim [&::-webkit-details-marker]:hidden">
          Ir para…
          <ChevronDown className="h-3.5 w-3.5 text-pedra transition group-open:rotate-180" aria-hidden />
        </summary>
        <ul className="absolute right-0 top-full z-40 mt-1 min-w-[11rem] overflow-hidden rounded border border-borda bg-onix py-1 shadow-2xl">
          {nav.map(([id, label]) => (
            <li key={id}>
              <a
                href={`#${id}`}
                onClick={() => ref.current?.removeAttribute("open")}
                className="block px-4 py-2.5 text-sm text-pedra transition hover:bg-aco hover:text-marfim"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </details>

      <ul className="hidden gap-1 text-sm sm:flex">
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
