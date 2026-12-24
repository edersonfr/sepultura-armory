"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight } from "lucide-react";
import { parseReportCode } from "@/lib/wcl-labels";

interface Option {
  code: string;
  label: string;
}

/** Escolha dos dois relatórios a comparar (lista da guilda ou link colado). */
export function CompareForm({ options, a, b }: { options: Option[]; a?: string; b?: string }) {
  const router = useRouter();
  const [left, setLeft] = useState(a ?? options[1]?.code ?? "");
  const [right, setRight] = useState(b ?? options[0]?.code ?? "");
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const ca = parseReportCode(left);
    const cb = parseReportCode(right);
    if (!ca || !cb) return setError("Escolha dois relatórios (ou cole o link de cada um).");
    if (ca === cb) return setError("Escolha dois relatórios diferentes.");
    setError(null);
    router.push(`/analise/comparar?a=${ca}&b=${cb}`);
  };

  const field = (id: string, label: string, value: string, set: (v: string) => void) => (
    <label htmlFor={id} className="flex-1 space-y-1">
      <span className="text-xs text-pedra">{label}</span>
      <input
        id={id}
        list="relatorios-guilda"
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder="código ou link do relatório"
        className="w-full rounded border border-borda bg-onix px-3 py-2 text-sm text-marfim placeholder:text-pedra/70 focus:border-pedra focus:outline-none"
      />
    </label>
  );

  return (
    <form onSubmit={submit} className="space-y-2 rounded-lg border border-borda bg-aco p-4">
      <datalist id="relatorios-guilda">
        {options.map((o) => (
          <option key={o.code} value={o.code}>{o.label}</option>
        ))}
      </datalist>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        {field("cmp-a", "Run A (antes)", left, setLeft)}
        <ArrowLeftRight className="mx-auto hidden h-5 w-5 shrink-0 text-pedra sm:mb-2.5 sm:block" aria-hidden />
        {field("cmp-b", "Run B (depois)", right, setRight)}
        <button type="submit" className="shrink-0 rounded border border-sangue bg-sangue px-4 py-2 text-sm font-semibold text-marfim transition hover:bg-sangue-hover">
          Comparar
        </button>
      </div>
      {error && <p className="text-xs text-sangue-vivo">{error}</p>}
    </form>
  );
}
