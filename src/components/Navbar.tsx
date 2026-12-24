"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, Menu, X } from "lucide-react";
import { DISCORD_URL } from "@/lib/site";
import { DiscordIcon } from "./DiscordIcon";

const ARMORY_URL = "https://worldofwarcraft.blizzard.com/pt-br/forever/us/armory/guild/sepultura";

const LINKS = [
  { href: "/#membros", label: "Membros" },
  { href: "/#top-10", label: "Top 10" },
  { href: "/talentos", label: "Talentos" },
  { href: "/macros", label: "Macros" },
  { href: "/analise", label: "Análise" },
];

const isActive = (pathname: string, href: string) =>
  !href.startsWith("/#") && (pathname === href || pathname.startsWith(`${href}/`));

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Fecha ao trocar de página
  useEffect(() => setOpen(false), [pathname]);

  // Esc fecha; trava a rolagem do fundo enquanto o menu está aberto
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 1024) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      document.body.style.overflow = overflow;
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-borda bg-onix/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
        <Link href="/" className="group flex min-w-0 shrink-0 items-center gap-3">
          <img
            src="/brand/sepultura-emblema-nav.webp"
            alt=""
            width={44}
            height={53}
            className="h-11 w-auto sm:h-[53px]"
          />
          <div className="leading-tight">
            <span className="font-display text-lg font-bold tracking-[0.12em] text-marfim transition group-hover:text-white sm:text-xl">
              Sepultura
            </span>
            <p className="text-[10px] uppercase tracking-[0.18em] text-pedra sm:text-[11px]">Armory · Horda</p>
          </div>
        </Link>

        {/* Desktop (≥ 1024px) */}
        <nav aria-label="Principal" className="hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => {
            const active = isActive(pathname, l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`rounded px-3 py-2 text-sm font-medium transition ${
                  active ? "text-marfim" : "text-pedra hover:text-marfim"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
          <a
            href={DISCORD_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-2 inline-flex items-center gap-1.5 rounded border border-sangue bg-sangue px-3 py-2 text-xs font-semibold text-marfim transition hover:bg-sangue-hover"
          >
            <DiscordIcon className="h-4 w-4" />
            Discord
          </a>
          <a
            href={ARMORY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-1 inline-flex items-center gap-1.5 rounded border border-borda bg-aco px-3 py-2 text-xs font-semibold text-marfim transition hover:border-pedra"
          >
            Armory oficial
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </nav>

        {/* Mobile e tablet: Discord + hambúrguer */}
        <div className="flex shrink-0 items-center gap-2 lg:hidden">
          <a
            href={DISCORD_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Discord da guilda (abre em nova aba)"
            className="inline-flex h-10 w-10 items-center justify-center rounded border border-sangue bg-sangue text-marfim transition hover:bg-sangue-hover"
          >
            <DiscordIcon className="h-5 w-5" />
          </a>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="menu-mobile"
            aria-label={open ? "Fechar menu" : "Abrir menu"}
            className="inline-flex h-10 w-10 items-center justify-center rounded border border-borda bg-aco text-marfim transition hover:border-pedra"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Painel + fundo escurecido. Fica em "absolute" porque o backdrop-blur
          do header faz elementos "fixed" ficarem presos dentro dele. */}
      {open && (
        <div
          className="absolute inset-x-0 top-full h-[100dvh] bg-onix/70 lg:hidden"
          onClick={() => setOpen(false)}
        >
          <nav
            id="menu-mobile"
            aria-label="Principal"
            onClick={(e) => e.stopPropagation()}
            className="border-b border-borda bg-onix shadow-2xl"
          >
            <ul className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
              {LINKS.map((l) => {
                const active = isActive(pathname, l.href);
                return (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center border-l-[3px] px-4 py-3.5 font-display text-lg font-semibold tracking-wide transition ${
                        active
                          ? "border-sangue-vivo bg-aco text-marfim"
                          : "border-transparent text-pedra hover:bg-aco hover:text-marfim"
                      }`}
                    >
                      {l.label}
                    </Link>
                  </li>
                );
              })}
              <li className="mt-3 border-t border-borda pt-3">
                <a
                  href={ARMORY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded border border-borda bg-aco px-4 py-3 text-sm font-semibold text-marfim transition hover:border-pedra"
                >
                  Armory oficial
                  <ExternalLink className="h-4 w-4 text-pedra" />
                </a>
              </li>
            </ul>
          </nav>
        </div>
      )}
    </header>
  );
}
