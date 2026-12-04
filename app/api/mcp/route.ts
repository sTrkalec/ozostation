// Servidor MCP do ozoStation, dentro do próprio app.
//
// MCP (Model Context Protocol) é o padrão pelo qual um assistente como o
// Claude chama "ferramentas" de outro programa. Aqui as ferramentas são
// funções de lib/orcamento: buscar no catálogo da planilha, ver um orçamento e
// acrescentar itens nele. O Claude se conecta em http://127.0.0.1:3000/api/mcp
// (transporte "Streamable HTTP"), então só funciona com o ozoStation aberto.
//
// Atenção: o que as ferramentas devolvem vira parte da conversa com o Claude,
// que roda na nuvem. Nada aqui devolve conteúdo de arquivos dos repositórios;
// devolve itens do catálogo, dados do orçamento e nomes de arquivos contados.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import {
  adicionarItem,
  alterarItem,
  buscarItens,
  carregarSessoes,
  indiceDoCatalogo,
  itensDaAtividade,
  removerItem,
  verOrcamento,
} from "@/lib/orcamento/gerar";
import { chamadaLocal } from "@/lib/local";
import { nomeDoMes } from "@/lib/orcamento/parse";

const texto = (dados: unknown) => ({
  content: [{ type: "text" as const, text: typeof dados === "string" ? dados : JSON.stringify(dados, null, 2) }],
});

/** Erro de ferramenta: o Claude recebe a mensagem e pode corrigir a chamada. */
const falha = (erro: unknown) => ({
  isError: true,
  content: [{ type: "text" as const, text: erro instanceof Error ? erro.message : "Erro inesperado." }],
});

function criarServidor(): McpServer {
  const servidor = new McpServer(
    { name: "ozostation", version: "0.1.0" },
    {
      instructions:
        "ozoStation: orçamento de credenciamento (planilha FFSW-006). Fluxo típico: a pessoa conta o que " +
        "fez no mês; use buscar_catalogo (várias buscas com palavras diferentes) ou listar_atividades + " +
        "itens_da_atividade para achar os itens do catálogo que correspondem; mostre o código, a descrição, a " +
        "unidade e os USTIBB e explique por que o item serve; só então, com o OK da pessoa, use " +
        "adicionar_item. Use listar_orcamentos para achar o orçamento do mês e ver_orcamento para ver o " +
        "que já está nele (não duplique). Nunca invente código: só valem os que o catálogo devolve. " +
        "Gerar a planilha é feito pela pessoa, na tela do ozoStation.",
    },
  );

  servidor.registerTool(
    "buscar_catalogo",
    {
      description:
        "Busca por palavras no catálogo de serviços da planilha (aba Dados, ~500 itens). Aceita palavra, " +
        "atividade ou código (ex.: 'protótipo', 'teste unitário', '5.10.5'). Devolve código, disciplina, " +
        "atividade, descrição, unidade de medida, USTIBB unitário e o detalhe do que o item inclui. A busca é " +
        "por palavras (sem IA): se vier pouco resultado, tente sinônimos ou termos mais curtos.",
      inputSchema: {
        texto: z.string().min(2).max(300).describe("Palavras a procurar"),
        limite: z.number().int().min(1).max(50).optional().describe("Máximo de itens (padrão 15)"),
      },
    },
    async ({ texto: consulta, limite }) => {
      try {
        const itens = await buscarItens(consulta, limite ?? 15);
        return texto(itens.length > 0 ? itens : "Nenhum item do catálogo bate com essas palavras.");
      } catch (erro) {
        return falha(erro);
      }
    },
  );

  servidor.registerTool(
    "listar_atividades",
    {
      description:
        "Índice do catálogo: cada disciplina com suas atividades e quantos itens cada uma tem. Use para " +
        "descobrir onde procurar quando a busca por palavras não acha.",
      inputSchema: {},
    },
    async () => {
      try {
        return texto(await indiceDoCatalogo());
      } catch (erro) {
        return falha(erro);
      }
    },
  );

  servidor.registerTool(
    "itens_da_atividade",
    {
      description: "Todos os itens do catálogo de uma atividade (nome exato, como veio de listar_atividades).",
      inputSchema: { atividade: z.string().min(1).max(300) },
    },
    async ({ atividade }) => {
      try {
        const itens = await itensDaAtividade(atividade);
        return texto(itens.length > 0 ? itens : "Nenhuma atividade com esse nome exato.");
      } catch (erro) {
        return falha(erro);
      }
    },
  );

  servidor.registerTool(
    "listar_orcamentos",
    {
      description:
        "Lista os orçamentos (um por mês, normalmente) do mais recente para o mais antigo, com id, mês, OF, " +
        "tarefa e quantas vezes a planilha já foi gerada.",
      inputSchema: {},
    },
    async () => {
      try {
        const { sessoes } = await carregarSessoes();
        return texto(
          sessoes.map((s) => ({
            id: s.id,
            mes: nomeDoMes(s.mes),
            of: s.of || null,
            tarefa: s.tarefa || null,
            vezesGerada: s.geracoes,
          })),
        );
      } catch (erro) {
        return falha(erro);
      }
    },
  );

  servidor.registerTool(
    "ver_orcamento",
    {
      description:
        "Mostra um orçamento: período, projetos e as linhas que a planilha teria agora (itens escolhidos e " +
        "o que é contado pelos commits), com quantidade, unidade, USTIBB unitário e total de cada linha e o " +
        "total geral de USTIBB. Cada item manual traz o itemId para alterar ou remover.",
      inputSchema: { orcamento_id: z.string().min(1).max(100) },
    },
    async ({ orcamento_id }) => {
      try {
        return texto(await verOrcamento(orcamento_id));
      } catch (erro) {
        return falha(erro);
      }
    },
  );

  servidor.registerTool(
    "adicionar_item",
    {
      description:
        "Acrescenta um item do catálogo a um orçamento. O código precisa existir no catálogo. A pessoa vê o " +
        "item aparecer na tela em alguns segundos. Peça confirmação antes de adicionar.",
      inputSchema: {
        orcamento_id: z.string().min(1).max(100),
        codigo: z.string().min(1).max(20).describe("Código do item no catálogo, ex.: 5.10.5"),
        qtd: z.number().int().min(1).max(9999).describe("Quantidade, na unidade de medida do item"),
        artefato: z
          .string()
          .max(500)
          .describe("Nome do artefato/objeto entregue. Vazio = o número da tarefa do orçamento."),
      },
    },
    async ({ orcamento_id, codigo, qtd, artefato }) => {
      try {
        const itens = await adicionarItem(orcamento_id, codigo, qtd, artefato);
        return texto({ adicionado: itens[itens.length - 1], totalDeItens: itens.length });
      } catch (erro) {
        return falha(erro);
      }
    },
  );

  servidor.registerTool(
    "alterar_item",
    {
      description: "Muda a quantidade e/ou o nome do artefato de um item já escolhido no orçamento.",
      inputSchema: {
        orcamento_id: z.string().min(1).max(100),
        item_id: z.string().min(1).max(100),
        qtd: z.number().int().min(1).max(9999).optional(),
        artefato: z.string().max(500).optional(),
      },
    },
    async ({ orcamento_id, item_id, qtd, artefato }) => {
      try {
        const itens = await alterarItem(orcamento_id, item_id, { qtd, artefato });
        return texto(itens.find((i) => i.id === item_id) ?? "Item não encontrado nesse orçamento.");
      } catch (erro) {
        return falha(erro);
      }
    },
  );

  servidor.registerTool(
    "remover_item",
    {
      description: "Remove um item escolhido do orçamento (não mexe no que é contado pelos commits).",
      inputSchema: { orcamento_id: z.string().min(1).max(100), item_id: z.string().min(1).max(100) },
    },
    async ({ orcamento_id, item_id }) => {
      try {
        const itens = await removerItem(orcamento_id, item_id);
        return texto({ itensRestantes: itens.length });
      } catch (erro) {
        return falha(erro);
      }
    },
  );

  return servidor;
}

export async function POST(request: Request): Promise<Response> {
  if (!chamadaLocal(request)) return new Response("Proibido", { status: 403 });
  // Sem sessão ("stateless"): cada chamada monta o servidor, responde em JSON e termina.
  const transporte = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  const servidor = criarServidor();
  await servidor.connect(transporte);
  return transporte.handleRequest(request);
}
