export function Topbar({
  trilha,
  titulo,
  direita,
}: {
  trilha: string;
  titulo: string;
  direita?: React.ReactNode;
}) {
  return (
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-[18px] lg:px-8">
      <div className="flex flex-col gap-0.5">
        <p className="text-xs text-ink-3">{trilha}</p>
        <h1 className="text-xl font-semibold tracking-[-0.3px]">{titulo}</h1>
      </div>
      {direita}
    </header>
  );
}

/** Etiqueta arredondada de estado: "encontrado", "não encontrado", "Pronta"... */
export function Pilula({
  tom,
  children,
}: {
  tom: "green" | "red" | "amber" | "neutro";
  children: React.ReactNode;
}) {
  const cores = {
    green: "bg-green-soft text-green",
    red: "bg-red-soft text-red",
    amber: "bg-amber-soft text-amber",
    neutro: "bg-surface-2 text-ink-2",
  }[tom];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${cores}`}
    >
      {children}
    </span>
  );
}
