"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { parseReportCode } from "@/lib/wcl-labels";

/** Campo para colar o link (ou código) de um relatório do Warcraft Logs Forever. */
export function ReportCodeForm() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const code = parseReportCode(value);
    if (!code) {
      setError("Não reconheci o link. Cole o endereço do relatório, como forever.warcraftlogs.com/reports/AbC123…");
      return;
    }
    setError(null);
    router.push(`/analise/${code}`);
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      <label htmlFor="report-url" className="text-sm font-medium text-marfim">
        Analisar um relatório
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="report-url"
          type="text"
          inputMode="url"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="forever.warcraftlogs.com/reports/…"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "report-url-error" : undefined}
          className="w-full rounded border border-borda bg-onix px-3 py-2.5 text-sm text-marfim placeholder:text-pedra/70 focus:border-pedra focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded border border-sangue bg-sangue px-4 py-2.5 text-sm font-semibold text-marfim transition hover:bg-sangue-hover"
        >
          Analisar
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
      {error && (
        <p id="report-url-error" className="text-xs text-sangue-vivo">
          {error}
        </p>
      )}
    </form>
  );
}
