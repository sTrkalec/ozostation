"use server";

import { refresh } from "next/cache";
import { escolherNoSistema, gravarConfig } from "@/lib/orcamento/gerar";
import type { Config, ContextoConfig, Resultado } from "@/lib/orcamento/types";

const falha = (erro: unknown) => ({
  ok: false as const,
  erro: erro instanceof Error ? erro.message : "Erro inesperado.",
});

export async function acaoSalvarConfig(
  config: Config,
): Promise<Resultado<{ contexto: ContextoConfig }>> {
  try {
    const contexto = await gravarConfig(config);
    refresh(); // as outras telas passam a ler a configuração nova
    return { ok: true, contexto };
  } catch (erro) {
    return falha(erro);
  }
}

/** Abre o seletor do macOS neste computador. `caminho: null` = a pessoa cancelou. */
export async function acaoEscolher(
  tipo: "pasta" | "arquivo",
): Promise<Resultado<{ caminho: string | null }>> {
  try {
    return { ok: true, caminho: await escolherNoSistema(tipo) };
  } catch (erro) {
    return falha(erro);
  }
}
