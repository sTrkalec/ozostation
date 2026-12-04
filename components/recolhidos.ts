"use client";

import { useSyncExternalStore } from "react";

// Quais seções a pessoa deixou minimizadas. A preferência fica no
// localStorage do navegador (vale para todos os orçamentos, só neste
// navegador). useSyncExternalStore lê esse valor "de fora do React": no
// servidor tudo começa aberto e, ao carregar, a tela se ajusta sem erro de
// hidratação.

const CHAVE = "ozostation-secoes-minimizadas";
const ouvintes = new Set<() => void>();
let cache: string | null = null;

function ler(): string {
  if (cache === null) {
    try {
      cache = localStorage.getItem(CHAVE) ?? "[]";
    } catch {
      cache = "[]";
    }
  }
  return cache;
}

function assinar(aviso: () => void) {
  ouvintes.add(aviso);
  return () => {
    ouvintes.delete(aviso);
  };
}

/** [está minimizada?, alternar] para a seção de nome `id`. */
export function useMinimizada(id: string): [boolean, () => void] {
  const bruto = useSyncExternalStore(assinar, ler, () => "[]");
  const lista: string[] = JSON.parse(bruto);
  const minimizada = lista.includes(id);

  function alternar() {
    const nova = minimizada ? lista.filter((x) => x !== id) : [...lista, id];
    cache = JSON.stringify(nova);
    try {
      localStorage.setItem(CHAVE, cache);
    } catch {
      // navegador sem localStorage: vale só até recarregar
    }
    ouvintes.forEach((aviso) => aviso());
  }

  return [minimizada, alternar];
}
