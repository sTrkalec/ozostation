"use server";

import { lerConfig, verificar } from "@/lib/orcamento/config";
import { plataforma, type Plataforma } from "@/lib/plataforma";
import type { ItemVerificado } from "@/lib/orcamento/types";

export type Ambiente = {
  itens: ItemVerificado[];
  /** Pasta onde o ozoStation está instalado: os comandos do Python rodam dentro dela. */
  pastaDoProjeto: string;
  node: string;
  plataforma: Plataforma;
  /** Hora em que a conferência foi feita, para a tela mostrar "verificado às…". */
  quando: string;
};

/**
 * Confere agora, rodando cada programa neste computador, o que está instalado.
 * Nada disso é gravado: cada chamada refaz a conferência.
 */
export async function acaoVerificarAmbiente(): Promise<Ambiente> {
  const { config } = await lerConfig();
  const { itens } = await verificar(config);
  return {
    itens: itens.filter((i) => ["git", "python", "openpyxl", "claude"].includes(i.chave)),
    pastaDoProjeto: process.cwd(),
    node: process.version,
    plataforma,
    quando: new Date().toISOString(),
  };
}
