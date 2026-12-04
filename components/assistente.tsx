"use client";

import { ArrowUp, MessageCircle, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TextoFormatado } from "@/components/texto-formatado";

type Mensagem = {
  de: "voce" | "assistente";
  texto: string;
  /** O que o assistente foi fazendo (buscas, itens adicionados). */
  passos: string[];
  erro?: boolean;
};

type Evento =
  | { tipo: "inicio"; conversaId: string }
  | { tipo: "passo"; texto: string }
  | { tipo: "texto"; texto: string }
  | { tipo: "fim"; conversaId: string | null; erro?: string; mudouItens: boolean };

/**
 * O ozo termina a resposta com uma linha "[[opcoes: A | B]]" quando pede uma
 * decisão. Aqui ela sai do texto e vira a lista de botões.
 */
function separarOpcoes(texto: string): { texto: string; opcoes: string[] } {
  const m = texto.match(/\[\[\s*op[cç][oõ]es\s*:\s*([^\]]+)\]\]\s*$/i);
  if (!m) return { texto, opcoes: [] };
  const opcoes = m[1]
    .split("|")
    .map((o) => o.trim())
    .filter((o) => o && o.length <= 60)
    .slice(0, 3);
  return { texto: texto.slice(0, m.index).trimEnd(), opcoes };
}

const SUGESTOES = [
  "Este mês eu também montei o protótipo de duas telas. O que dá para lançar?",
  "O que já está neste orçamento e quantos pontos dá?",
  "Qual item do catálogo serve para teste unitário?",
];

/**
 * Painel de conversa do orçamento. Você escreve o que fez; por baixo, o
 * servidor roda o Claude Code desta máquina com as ferramentas do ozoStation
 * (buscar no catálogo, ver o orçamento, adicionar item) e devolve a resposta
 * em fluxo, mostrando cada passo.
 */
export function Assistente({
  sessaoId,
  mes,
  aoMudarItens,
}: {
  sessaoId: string;
  mes: string;
  /** Chamado quando o assistente mexeu nos itens: a tela relê e refaz a prévia. */
  aoMudarItens: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [texto, setTexto] = useState("");
  const [respondendo, setRespondendo] = useState(false);
  const conversaId = useRef<string | null>(null);
  const cancelar = useRef<AbortController | null>(null);
  const fim = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fim.current?.scrollIntoView({ block: "end" });
  }, [mensagens, aberto, respondendo]); // "respondendo": os botões aparecem quando a resposta termina

  /** Altera a última mensagem (a resposta que está chegando). */
  const naResposta = (mudar: (m: Mensagem) => Mensagem) =>
    setMensagens((lista) => lista.map((m, i) => (i === lista.length - 1 ? mudar(m) : m)));

  async function enviar(pergunta: string) {
    const limpa = pergunta.trim();
    if (!limpa || respondendo) return;
    setTexto("");
    // Comandos com barra são tratados aqui e nunca chegam ao Claude.
    if (limpa.startsWith("/")) {
      if (/^\/(clear|limpar|nova|novo)\b/i.test(limpa)) {
        setMensagens([]);
        conversaId.current = null;
      } else {
        setMensagens((lista) => [
          ...lista,
          { de: "voce", texto: limpa, passos: [] },
          {
            de: "assistente",
            passos: [],
            texto: "Não conheço esse comando. O único é **/clear** (ou /limpar), que começa uma conversa nova.",
          },
        ]);
      }
      return;
    }
    setRespondendo(true);
    setMensagens((lista) => [
      ...lista,
      { de: "voce", texto: limpa, passos: [] },
      { de: "assistente", texto: "", passos: [] },
    ]);
    cancelar.current = new AbortController();

    try {
      const resposta = await fetch("/api/assistente", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texto: limpa, conversaId: conversaId.current, sessaoId, mes }),
        signal: cancelar.current.signal,
      });
      if (!resposta.ok || !resposta.body) throw new Error("O servidor recusou a pergunta.");

      // A resposta chega aos poucos: uma linha JSON por acontecimento.
      const leitor = resposta.body.getReader();
      const decodificador = new TextDecoder();
      let resto = "";
      for (;;) {
        const { done, value } = await leitor.read();
        if (done) break;
        const linhas = (resto + decodificador.decode(value, { stream: true })).split("\n");
        resto = linhas.pop() ?? "";
        for (const linha of linhas.filter(Boolean)) {
          const e = JSON.parse(linha) as Evento;
          if (e.tipo === "inicio") {
            conversaId.current = e.conversaId;
          } else if (e.tipo === "passo") {
            naResposta((m) => ({ ...m, passos: [...m.passos, e.texto] }));
          } else if (e.tipo === "texto") {
            naResposta((m) => ({ ...m, texto: m.texto ? `${m.texto}\n\n${e.texto}` : e.texto }));
          } else if (e.tipo === "fim") {
            // Deu erro: a próxima pergunta começa uma conversa nova, em vez de
            // tentar continuar uma que não chegou a existir.
            conversaId.current = e.erro ? null : (e.conversaId ?? conversaId.current);
            if (e.erro) naResposta((m) => ({ ...m, erro: true, texto: m.texto || e.erro! }));
            if (e.mudouItens) aoMudarItens();
          }
        }
      }
    } catch (erro) {
      const cancelou = erro instanceof DOMException && erro.name === "AbortError";
      naResposta((m) => ({
        ...m,
        erro: true,
        texto: m.texto || (cancelou ? "Pergunta cancelada." : "Não consegui falar com o assistente."),
      }));
    } finally {
      setRespondendo(false);
      cancelar.current = null;
    }
  }

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="fixed right-5 bottom-5 z-20 flex items-center gap-2 rounded-full bg-blue px-4 py-3 text-sm font-semibold text-on-primary shadow-[0_8px_24px_var(--shadow)]"
      >
        <MessageCircle size={16} aria-hidden />
        Perguntar ao ozo
      </button>
    );
  }

  return (
    <section
      aria-label="Assistente do orçamento"
      className="fixed right-3 bottom-3 z-20 flex h-[min(620px,calc(100vh-24px))] w-[min(420px,calc(100vw-24px))] flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-[0_20px_60px_var(--shadow)]"
    >
      <header className="flex items-center gap-2 border-b border-border px-4 py-3">
        <MessageCircle size={16} aria-hidden />
        <h2 className="flex-1 text-sm font-semibold">
          ozo <span className="font-normal text-ink-3">· assistente do orçamento</span>
        </h2>
        {mensagens.length > 0 && !respondendo && (
          <button
            type="button"
            onClick={() => {
              setMensagens([]);
              conversaId.current = null;
            }}
            className="text-xs font-medium text-link"
          >
            Nova conversa
          </button>
        )}
        <button
          type="button"
          onClick={() => setAberto(false)}
          aria-label="Fechar o assistente"
          className="grid size-7 place-items-center rounded-md text-ink-3 hover:bg-surface-2"
        >
          <X size={15} aria-hidden />
        </button>
      </header>

      <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
        {mensagens.length === 0 && (
          <div className="flex flex-col gap-3 text-[13px] leading-5 text-ink-2">
            <p>
              Eu sou o ozo. Conte o que você fez neste mês ou pergunte o que lançar na OF. Eu procuro
              no catálogo da planilha, mostro o item com código e pontos e, se você concordar,
              adiciono a este orçamento. Só respondo sobre OFs e orçamentos.
            </p>
            <ul className="flex flex-col gap-1.5">
              {SUGESTOES.map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    onClick={() => enviar(s)}
                    className="w-full rounded-md border border-border px-3 py-2 text-left text-[13px] text-ink hover:border-ink-3"
                  >
                    {s}
                  </button>
                </li>
              ))}
            </ul>
            <p className="text-xs leading-[18px] text-ink-3">
              Quem responde é o Claude Code instalado neste computador, com o seu login. A pergunta,
              os itens do catálogo e os dados deste orçamento vão para a nuvem do Claude. O conteúdo
              dos arquivos dos repositórios não é enviado.
            </p>
          </div>
        )}

        {mensagens.map((m, i) => {
          const { texto: corpo, opcoes } = separarOpcoes(m.texto);
          // Os botões valem só para a última resposta, e somem ao responder.
          const mostrarOpcoes =
            opcoes.length > 0 && !m.erro && !respondendo && i === mensagens.length - 1;
          return m.de === "voce" ? (
            <p
              key={i}
              className="max-w-[88%] self-end rounded-lg bg-blue px-3 py-2 text-[13px] leading-5 whitespace-pre-wrap text-on-primary"
            >
              {m.texto}
            </p>
          ) : (
            <div key={i} className="flex w-full flex-col gap-1.5 self-start">
              {m.passos.length > 0 && (
                <ul className="flex flex-col gap-0.5 text-xs text-ink-3">
                  {m.passos.map((p, j) => (
                    <li key={j}>· {p}</li>
                  ))}
                </ul>
              )}
              {m.texto ? (
                <div
                  className={`rounded-lg px-3.5 py-3 ${
                    m.erro ? "bg-red-soft text-red" : "bg-surface-2 text-ink"
                  }`}
                >
                  <TextoFormatado texto={corpo} />
                </div>
              ) : (
                respondendo &&
                i === mensagens.length - 1 && (
                  <p className="animate-pulse text-xs text-ink-3">
                    {m.passos.length > 0 ? "pensando…" : "chamando o Claude…"}
                  </p>
                )
              )}
              {mostrarOpcoes && (
                <div className="flex flex-wrap gap-2 pt-0.5">
                  {opcoes.map((opcao, j) => (
                    <button
                      key={opcao}
                      type="button"
                      onClick={() => enviar(opcao)}
                      className={`rounded-md px-3 py-1.5 text-[13px] font-medium ${
                        j === 0
                          ? "bg-blue text-on-primary"
                          : "border border-border bg-surface hover:border-ink-3"
                      }`}
                    >
                      {opcao}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        <div ref={fim} />
      </div>

      <form
        className="flex items-end gap-2 border-t border-border p-3"
        onSubmit={(e) => {
          e.preventDefault();
          enviar(texto);
        }}
      >
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            // Enter envia; Shift+Enter quebra linha.
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              enviar(texto);
            }
          }}
          rows={2}
          maxLength={4000}
          placeholder="Ex.: hoje eu ajudei a escrever os roteiros de teste…  (/clear recomeça)"
          aria-label="Sua pergunta"
          className="min-h-[52px] flex-1 resize-none rounded-md border border-border bg-bg px-3 py-2 text-[13px] leading-5 outline-none placeholder:text-ink-3 focus:border-ink-3"
        />
        {respondendo ? (
          <button
            type="button"
            onClick={() => cancelar.current?.abort()}
            aria-label="Cancelar a pergunta"
            className="grid size-9 shrink-0 place-items-center rounded-md border border-border"
          >
            <Square size={13} aria-hidden />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!texto.trim()}
            aria-label="Enviar pergunta"
            className="grid size-9 shrink-0 place-items-center rounded-md bg-blue text-on-primary disabled:opacity-35"
          >
            <ArrowUp size={16} aria-hidden />
          </button>
        )}
      </form>
    </section>
  );
}
