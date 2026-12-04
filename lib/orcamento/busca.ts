// Busca no catálogo de serviços (aba "Dados" do modelo). Função pura, sem
// IA: compara palavras. É a parte "R" (retrieval) de um RAG: quem chama pode
// ser a caixa de busca da tela ou o Claude, pelo servidor MCP.

import type { ItemCatalogo } from "./types.ts";

/** minúsculas, sem acento, sem pontuação: "Criação" e "criacao" passam a bater. */
export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9.]+/g, " ")
    .trim();
}

// Palavras que aparecem em qualquer frase e só atrapalham a comparação.
const VAZIAS = new Set(
  "a o as os um uma de do da dos das em no na nos nas e ou para por com que eu fiz hoje foi the".split(" "),
);

// Quanto vale achar a palavra em cada campo: no código ou na descrição do
// item pesa mais do que no texto longo de detalhe.
const PESOS: [keyof ItemCatalogo, number][] = [
  ["codigo", 12],
  ["descricao", 6],
  ["atividade", 4],
  ["plataforma", 2],
  ["disciplina", 2],
  ["detalhe", 1],
];

export function buscarNoCatalogo(itens: ItemCatalogo[], consulta: string, limite = 20): ItemCatalogo[] {
  const palavras = [...new Set(normalizar(consulta).split(" "))].filter((p) => p && !VAZIAS.has(p));
  if (palavras.length === 0) return [];

  const pontuados = itens.map((item) => {
    const campos = PESOS.map(([campo, peso]) => [normalizar(item[campo]), peso] as const);
    let achadas = 0;
    let pontos = 0;
    for (const palavra of palavras) {
      // Só o campo de maior peso conta para cada palavra.
      const melhor = campos.find(([texto]) => texto.includes(palavra));
      if (!melhor) continue;
      achadas += 1;
      pontos += melhor[1];
    }
    return { item, achadas, pontos };
  });

  // Com várias palavras (frase vinda de um chat), basta bater metade delas.
  const minimo = Math.ceil(palavras.length / 2);
  return pontuados
    .filter((p) => p.achadas >= minimo)
    .sort((a, b) => b.achadas - a.achadas || b.pontos - a.pontos || a.item.codigo.localeCompare(b.item.codigo))
    .slice(0, limite)
    .map((p) => p.item);
}

/** Índice do catálogo: disciplina -> atividades, com a quantidade de itens. */
export function resumirCatalogo(itens: ItemCatalogo[]) {
  const mapa = new Map<string, Map<string, number>>();
  for (const item of itens) {
    const atividades = mapa.get(item.disciplina) ?? new Map<string, number>();
    atividades.set(item.atividade, (atividades.get(item.atividade) ?? 0) + 1);
    mapa.set(item.disciplina, atividades);
  }
  return [...mapa].map(([disciplina, atividades]) => ({
    disciplina,
    atividades: [...atividades].map(([atividade, itens]) => ({ atividade, itens })),
  }));
}
