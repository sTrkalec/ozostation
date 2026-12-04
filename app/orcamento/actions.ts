"use server";

// Server Actions: funções que rodam no servidor Node (têm acesso a disco, git
// e Python) e que a tela chama como se fossem funções comuns. O Next só aceita
// a chamada se ela vier da própria página (confere Origin x Host).

import { refresh } from "next/cache";
import {
  abrirGeracao,
  adicionarItem,
  alterarItem,
  atualizar,
  atualizarRepositorios,
  buscarItens,
  criarSessao,
  definirFavorito,
  definirPerfil,
  excluirGeracao,
  excluirSessao,
  gerarPlanilha,
  itensDaSessao,
  removerItem,
} from "@/lib/orcamento/gerar";
import type {
  Config,
  EntradaOrcamento,
  Geracao,
  Gerado,
  ItemCatalogo,
  ItemOrcamento,
  Previa,
  Resultado,
  ResultadoFetch,
  ResumoSessao,
} from "@/lib/orcamento/types";

const falha = (erro: unknown) => ({
  ok: false as const,
  erro: erro instanceof Error ? erro.message : "Erro inesperado.",
});

/**
 * Cria um orçamento em branco. Se já existe um do mês atual, devolve esse em
 * `jaExiste` (a tela pergunta se é para continuar nele), a menos que
 * `mesmoSeJaExistir` venha true.
 */
export async function acaoNovaSessao(
  mesmoSeJaExistir = false,
): Promise<Resultado<{ id?: string; jaExiste?: ResumoSessao; perfilPendente?: true }>> {
  try {
    return { ok: true, ...(await criarSessao(mesmoSeJaExistir)) };
  } catch (erro) {
    return falha(erro);
  }
}

export async function acaoExcluirGeracao(
  id: string,
  geracaoId: string,
): Promise<Resultado<{ geracoes: Geracao[] }>> {
  try {
    return { ok: true, geracoes: await excluirGeracao(id, geracaoId) };
  } catch (erro) {
    return falha(erro);
  }
}

export async function acaoExcluirSessao(id: string): Promise<Resultado<object>> {
  try {
    await excluirSessao(id);
    refresh(); // a lista de orçamentos é relida
    return { ok: true };
  } catch (erro) {
    return falha(erro);
  }
}

/** Salva o que está na tela como rascunho da sessão e devolve a prévia. */
export async function acaoAtualizar(
  id: string,
  entrada: EntradaOrcamento,
): Promise<Resultado<{ previa: Previa }>> {
  try {
    return { ok: true, previa: await atualizar(id, entrada) };
  } catch (erro) {
    return falha(erro);
  }
}

export async function acaoGerar(
  id: string,
  entrada: EntradaOrcamento,
): Promise<Resultado<{ gerado: Gerado }>> {
  try {
    return { ok: true, gerado: await gerarPlanilha(id, entrada) };
  } catch (erro) {
    return falha(erro);
  }
}

export async function acaoAbrir(
  geracaoId: string,
  origem: "saida" | "copia",
  modo: "abrir" | "finder",
): Promise<Resultado<object>> {
  try {
    await abrirGeracao(geracaoId, origem, modo);
    return { ok: true };
  } catch (erro) {
    return falha(erro);
  }
}

export async function acaoFavoritar(
  nome: string,
  favorito: boolean,
): Promise<Resultado<{ favoritos: string[] }>> {
  try {
    return { ok: true, favoritos: await definirFavorito(nome, favorito) };
  } catch (erro) {
    return falha(erro);
  }
}

/** `git fetch --all` em todos os repositórios; depois a página relê as branches. */
export async function acaoBuscarAtualizacoes(): Promise<Resultado<{ resultados: ResultadoFetch[] }>> {
  try {
    const resultados = await atualizarRepositorios();
    refresh();
    return { ok: true, resultados };
  } catch (erro) {
    return falha(erro);
  }
}

// --- catálogo e itens do orçamento ---

export async function acaoBuscarCatalogo(
  consulta: string,
): Promise<Resultado<{ itens: ItemCatalogo[] }>> {
  try {
    return { ok: true, itens: await buscarItens(consulta, 12) };
  } catch (erro) {
    return falha(erro);
  }
}

export async function acaoAdicionarItem(
  id: string,
  codigo: string,
  qtd: number,
  artefato: string,
): Promise<Resultado<{ itens: ItemOrcamento[] }>> {
  try {
    return { ok: true, itens: await adicionarItem(id, codigo, qtd, artefato) };
  } catch (erro) {
    return falha(erro);
  }
}

export async function acaoAlterarItem(
  id: string,
  itemId: string,
  mudanca: { qtd?: number; artefato?: string },
): Promise<Resultado<{ itens: ItemOrcamento[] }>> {
  try {
    return { ok: true, itens: await alterarItem(id, itemId, mudanca) };
  } catch (erro) {
    return falha(erro);
  }
}

export async function acaoRemoverItem(
  id: string,
  itemId: string,
): Promise<Resultado<{ itens: ItemOrcamento[] }>> {
  try {
    return { ok: true, itens: await removerItem(id, itemId) };
  } catch (erro) {
    return falha(erro);
  }
}

/** A tela pergunta de tempos em tempos: o chat (MCP) pode ter mexido nos itens. */
export async function acaoItens(id: string): Promise<Resultado<{ itens: ItemOrcamento[] }>> {
  try {
    const itens = await itensDaSessao(id);
    if (!itens) throw new Error("Esse orçamento não existe mais.");
    return { ok: true, itens };
  } catch (erro) {
    return falha(erro);
  }
}

/** Primeiro uso: salva o perfil e devolve o id do primeiro orçamento. */
export async function acaoDefinirPerfil(
  perfil: Pick<Config, "linhasPadrao" | "contaCommits" | "autor">,
): Promise<Resultado<{ id: string }>> {
  try {
    return { ok: true, id: await definirPerfil(perfil) };
  } catch (erro) {
    return falha(erro);
  }
}
