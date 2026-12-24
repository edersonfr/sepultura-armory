export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <div className="h-4 w-40 animate-pulse rounded bg-aco" />
      <div className="h-10 w-2/3 animate-pulse rounded bg-aco" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-lg bg-aco" />
        ))}
      </div>
      <p className="text-sm text-pedra">Lendo o relatório no Warcraft Logs… a primeira vez leva alguns segundos.</p>
    </div>
  );
}
