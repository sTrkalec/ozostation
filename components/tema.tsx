"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";

type Tema = "light" | "dark" | "system";

const CHAVE = "ozostation-tema";
const ouvintes = new Set<() => void>();

// O tema mora no atributo data-theme do <html> (e no localStorage, para a
// próxima visita). useSyncExternalStore lê esse valor "de fora do React" sem
// precisar de useEffect + useState.
function ler(): Tema {
  const t = document.documentElement.dataset.theme;
  return t === "light" || t === "dark" ? t : "system";
}

function assinar(aviso: () => void) {
  ouvintes.add(aviso);
  return () => {
    ouvintes.delete(aviso);
  };
}

function definir(tema: Tema) {
  if (tema === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = tema;
  try {
    if (tema === "system") localStorage.removeItem(CHAVE);
    else localStorage.setItem(CHAVE, tema);
  } catch {
    // navegador sem localStorage: o tema vale só até recarregar
  }
  ouvintes.forEach((aviso) => aviso());
}

const OPCOES: { tema: Tema; nome: string; icone: typeof Sun }[] = [
  { tema: "light", nome: "Claro", icone: Sun },
  { tema: "dark", nome: "Escuro", icone: Moon },
  { tema: "system", nome: "Sistema", icone: Monitor },
];

export function SeletorDeTema() {
  const atual = useSyncExternalStore(assinar, ler, () => "system" as Tema);
  return (
    <div className="inline-flex gap-0.5 rounded-md bg-surface-2 p-[3px]" role="group" aria-label="Tema">
      {OPCOES.map(({ tema, nome, icone: Icone }) => (
        <button
          key={tema}
          type="button"
          aria-pressed={atual === tema}
          aria-label={`Tema ${nome.toLowerCase()}`}
          title={nome}
          onClick={() => definir(tema)}
          className={`grid h-7 w-8 place-items-center rounded-md ${
            atual === tema ? "bg-surface text-ink shadow-[0_1px_2px_var(--shadow)]" : "text-ink-3"
          }`}
        >
          <Icone size={14} aria-hidden />
        </button>
      ))}
    </div>
  );
}
