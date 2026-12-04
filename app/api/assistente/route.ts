// Assistente do orçamento: recebe uma pergunta da tela e devolve, em fluxo, o
// que o Claude vai fazendo e respondendo (uma linha JSON por acontecimento).
// A lógica está em lib/orcamento/assistente.ts.

import { chamadaLocal, enderecoLocal } from "@/lib/local";
import { perguntar } from "@/lib/orcamento/assistente";
import { mesValido } from "@/lib/orcamento/parse";

export async function POST(request: Request): Promise<Response> {
  if (!chamadaLocal(request)) return new Response("Proibido", { status: 403 });

  let corpo: { texto?: unknown; conversaId?: unknown; sessaoId?: unknown; mes?: unknown };
  try {
    corpo = await request.json();
  } catch {
    return new Response("Pedido inválido", { status: 400 });
  }
  const { texto, conversaId, sessaoId, mes } = corpo;
  if (
    typeof texto !== "string" ||
    !texto.trim() ||
    texto.length > 4000 ||
    typeof sessaoId !== "string" ||
    !/^[\w.:-]{1,100}$/.test(sessaoId) ||
    typeof mes !== "string" ||
    !mesValido(mes) ||
    (conversaId != null && typeof conversaId !== "string")
  ) {
    return new Response("Pedido inválido", { status: 400 });
  }

  const fluxo = perguntar({
    texto: texto.trim(),
    conversaId: (conversaId as string | null | undefined) ?? null,
    sessaoId,
    mes,
    // O Claude chama de volta este mesmo servidor, na rota do MCP.
    urlMcp: enderecoLocal(request, "/api/mcp"),
    sinal: request.signal,
  });
  return new Response(fluxo, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
