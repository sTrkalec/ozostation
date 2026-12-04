// Funções puras (sem disco, sem git): fáceis de testar com `npm test`.
// Reproduzem as regras do gerar-orcamento.sh e do gerar_orcamento.py.

import type { ItemCatalogo, ItemOrcamento, LinhaOrcamento, Tipo } from "./types.ts";

export const CODIGOS_FIXOS = ["5.32.1", "5.32.2", "5.32.3"];

export const CODIGOS_LINGUAGEM: Record<Tipo, { criacao: string; alteracao: string }> = {
  javascript: { criacao: "5.10.5", alteracao: "5.10.6" },
  java: { criacao: "5.10.9", alteracao: "5.10.10" },
};

const NOME_LINGUAGEM: Record<Tipo, string> = {
  javascript: "JavaScript",
  java: "Java",
};

export type ArquivosDaLinguagem = { criacao: string[]; alteracao: string[] };
export type ArquivosPorLinguagem = Record<Tipo, ArquivosDaLinguagem>;

export function arquivosVazios(): ArquivosPorLinguagem {
  return {
    javascript: { criacao: [], alteracao: [] },
    java: { criacao: [], alteracao: [] },
  };
}

/**
 * Lê a saída de
 *   git log <branch> --diff-filter=AM --pretty=format:'commit: #%H' --name-status
 * e devolve "projeto/arquivo#hash10" separado em criados (A) e alterados (M).
 * Qualquer outro status (D, R100, C...) é ignorado, igual ao awk do script.
 */
export function parseGitLog(saida: string, projeto: string): ArquivosDaLinguagem {
  const criacao: string[] = [];
  const alteracao: string[] = [];
  let hash = "";
  for (const linha of saida.split("\n")) {
    if (!linha.trim()) continue;
    if (linha.startsWith("commit: #")) {
      hash = linha.slice("commit: #".length, "commit: #".length + 10);
      continue;
    }
    const [status, arquivo] = linha.split("\t");
    if (!arquivo) continue;
    const item = `${projeto}/${arquivo}#${hash}`;
    if (status === "A") criacao.push(item);
    else if (status === "M") alteracao.push(item);
  }
  return { criacao, alteracao };
}

/** Tira duplicatas (mesmo commit alcançável por duas branches) e ordena. */
export function unicosOrdenados(itens: string[]): string[] {
  return [...new Set(itens)].sort();
}

/**
 * Monta as linhas na MESMA ordem em que o gerar_orcamento.py escreve:
 * 3 fixas, depois cada linguagem (Criação, Alteração). A ordem das linguagens
 * segue a do dict do Python: primeiro quem tem Criação, depois quem só tem
 * Alteração, sempre javascript antes de java.
 */
/** Código do item -> textos do catálogo. Basta ter atividade e descrição. */
export type Catalogo = Record<string, Pick<ItemCatalogo, "atividade" | "descricao"> & Partial<ItemCatalogo>>;

/** Texto da aba Dados em uma linha só (lá vem com quebras de linha). */
const emUmaLinha = (texto: string) => texto.replace(/\s+/g, " ").trim();

export function montarLinhas(
  tarefa: string,
  arquivos: ArquivosPorLinguagem,
  catalogo: Catalogo | null = null,
  itens: ItemOrcamento[] | null = null,
): LinhaOrcamento[] {
  const doCatalogo = (codigo: string, reserva: string) => ({
    titulo: catalogo?.[codigo] ? emUmaLinha(catalogo[codigo].descricao) : reserva,
    atividade: catalogo?.[codigo] ? emUmaLinha(catalogo[codigo].atividade) : null,
    // Colunas que na planilha são fórmulas (VLOOKUP no catálogo): a tela
    // mostra o mesmo valor para a visão "como planilha" e para somar os pontos.
    disciplina: catalogo?.[codigo]?.disciplina,
    plataforma: catalogo?.[codigo]?.plataforma,
    unidade: catalogo?.[codigo]?.unidade,
    ustibb: catalogo?.[codigo]?.ustibb,
  });

  // Itens manuais (os do perfil, os que a pessoa adicionou e os do chat).
  // Sem lista (uso antigo): as 3 linhas fixas do perfil desenvolvedor.
  const manuais: ItemOrcamento[] =
    itens ?? CODIGOS_FIXOS.map((codigo) => ({ id: codigo, codigo, qtd: 2, artefato: "" }));
  const linhas: LinhaOrcamento[] = manuais.map((item) => {
    // Artefato vazio = o número da tarefa, como as linhas fixas sempre fizeram.
    const artefato = item.artefato.trim() || tarefa;
    return {
      codigo: item.codigo,
      ...doCatalogo(
        item.codigo,
        CODIGOS_FIXOS.includes(item.codigo)
          ? "Times Ágeis: facilitação, aceleração e participação"
          : `Item ${item.codigo}`,
      ),
      qtd: item.qtd,
      itens: artefato ? [artefato] : [],
      fixa: true,
      itemId: item.id,
    };
  });

  const ordem: Tipo[] = ["javascript", "java"];
  const comCriacao = ordem.filter((t) => arquivos[t].criacao.length > 0);
  const soAlteracao = ordem.filter(
    (t) => arquivos[t].criacao.length === 0 && arquivos[t].alteracao.length > 0,
  );

  for (const tipo of [...comCriacao, ...soAlteracao]) {
    const { criacao, alteracao } = arquivos[tipo];
    if (criacao.length > 0) {
      linhas.push({
        codigo: CODIGOS_LINGUAGEM[tipo].criacao,
        ...doCatalogo(CODIGOS_LINGUAGEM[tipo].criacao, `Criação ${NOME_LINGUAGEM[tipo]}`),
        qtd: criacao.length,
        itens: criacao,
        fixa: false,
      });
    }
    if (alteracao.length > 0) {
      linhas.push({
        codigo: CODIGOS_LINGUAGEM[tipo].alteracao,
        ...doCatalogo(CODIGOS_LINGUAGEM[tipo].alteracao, `Alteração ${NOME_LINGUAGEM[tipo]}`),
        qtd: alteracao.length,
        itens: alteracao,
        fixa: false,
      });
    }
  }
  return linhas;
}

export const soDigitos = (v: string) => /^\d{1,12}$/.test(v);
export const mesValido = (v: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

/** "2026-11" -> primeiro e último dia do mês: { desde: "2026-11-01", ate: "2026-11-30" }. */
export function limitesDoMes(mes: string): { desde: string; ate: string } {
  const [ano, m] = mes.split("-").map(Number);
  // Dia 0 do mês seguinte = último dia deste mês (o Date resolve 28/29/30/31).
  const ultimo = new Date(Date.UTC(ano, m, 0)).getUTCDate();
  return { desde: `${mes}-01`, ate: `${mes}-${String(ultimo).padStart(2, "0")}` };
}

const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

/** "2026-11" -> "Novembro de 2026". */
export function nomeDoMes(mes: string): string {
  if (!mesValido(mes)) return mes || "Sem mês";
  const [ano, m] = mes.split("-").map(Number);
  return `${MESES[m - 1]} de ${ano}`;
}
export const dataValida = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
// O autor vira --author=<valor> do git: letras, números e pontuação de email.
export const autorValido = (v: string) => /^[\w.@+ -]{1,80}$/.test(v);

/**
 * "FFSW-006 ... OF XXXXXX.xlsx" -> "FFSW-006 ... OF 123.xlsx" (igual ao Python).
 * Modelo renomeado, sem o "OF XXXXXX": acrescenta " OF 123" antes da extensão,
 * para a saída nunca ter o mesmo nome do modelo.
 */
export function nomeDaSaida(template: string, of: string): string {
  if (template.includes("OF XXXXXX")) return template.replace("OF XXXXXX", `OF ${of}`);
  return template.replace(/(\.xlsx)?$/i, ` OF ${of}.xlsx`);
}

/** "projeto/caminho/arquivo#hash" -> partes, para mostrar caminho e hash separados. */
export function separarItem(item: string): { caminho: string; hash: string } {
  const i = item.lastIndexOf("#");
  return i < 0 ? { caminho: item, hash: "" } : { caminho: item.slice(0, i), hash: item.slice(i + 1) };
}

/**
 * Pontos de uma linha, como a planilha calcula: USTIBB Total = Qtd x USTIBB
 * Unitário. null = o catálogo não informou o valor unitário.
 */
export function ustibbDaLinha(linha: Pick<LinhaOrcamento, "qtd" | "ustibb">): number | null {
  const unitario = Number(String(linha.ustibb ?? "").replace(",", "."));
  if (!linha.ustibb || !Number.isFinite(unitario)) return null;
  return Math.round(linha.qtd * unitario * 100) / 100;
}

/** "TOTAL GERAL DE SERVIÇOS (USTIBB)": a soma das linhas. */
export function ustibbTotal(linhas: Pick<LinhaOrcamento, "qtd" | "ustibb">[]): number {
  return Math.round(linhas.reduce((soma, l) => soma + (ustibbDaLinha(l) ?? 0), 0) * 100) / 100;
}
