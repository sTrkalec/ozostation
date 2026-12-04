"use client";

import { Plus, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { acaoBuscarCatalogo } from "@/app/orcamento/actions";
import type { ItemCatalogo } from "@/lib/orcamento/types";

/**
 * Caixa de busca no catálogo de serviços do modelo (aba Dados). Usada no
 * orçamento (adicionar item) e em Configurações (linhas padrão do perfil).
 */
export function BuscaCatalogo({
  aoEscolher,
  rotuloBotao = "Adicionar",
  dica = "Buscar no catálogo: palavra, atividade ou código (ex.: protótipo, teste, 5.10.5)",
}: {
  aoEscolher: (item: ItemCatalogo) => void;
  rotuloBotao?: string;
  dica?: string;
}) {
  const [consulta, setConsulta] = useState("");
  const [itens, setItens] = useState<ItemCatalogo[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aberto, setAberto] = useState<string | null>(null);

  // Busca 300 ms depois da última tecla; o contador descarta respostas atrasadas.
  const pedido = useRef(0);
  useEffect(() => {
    const id = ++pedido.current;
    const timer = setTimeout(async () => {
      if (consulta.trim().length < 2) {
        setItens(null);
        return;
      }
      const r = await acaoBuscarCatalogo(consulta);
      if (id !== pedido.current) return;
      if (r.ok) {
        setItens(r.itens);
        setErro(null);
      } else {
        setErro(r.erro);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [consulta]);

  return (
    <div className="flex flex-col gap-2">
      <label className="flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-3">
        <Search size={14} className="shrink-0 text-ink-3" aria-hidden />
        <input
          type="search"
          value={consulta}
          onChange={(e) => setConsulta(e.target.value)}
          placeholder={dica}
          aria-label="Buscar no catálogo"
          className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-ink-3"
        />
      </label>
      {erro && <p className="rounded-md bg-red-soft px-3 py-2 text-xs text-red">{erro}</p>}
      {itens && itens.length === 0 && (
        <p className="text-xs text-ink-3">Nada no catálogo com “{consulta}”. Tente outra palavra.</p>
      )}
      {itens && itens.length > 0 && (
        <ul className="max-h-80 divide-y divide-border overflow-y-auto rounded-md border border-border bg-surface">
          {itens.map((item) => {
            const chave = `${item.codigo}|${item.descricao}`;
            return (
              <li key={chave} className="flex flex-col gap-1.5 px-3 py-2.5">
                <div className="flex items-start gap-3">
                  <span className="w-[60px] shrink-0 pt-px font-mono text-xs text-ink-2">{item.codigo}</span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-[13px]">{item.descricao}</span>
                    <span className="text-xs text-ink-3">
                      {item.atividade} · {item.unidade || "sem unidade"} · {item.ustibb || "?"} USTIBB
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => aoEscolher(item)}
                    className="flex shrink-0 items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs font-medium hover:border-ink-3"
                  >
                    <Plus size={12} aria-hidden />
                    {rotuloBotao}
                  </button>
                </div>
                {item.detalhe && (
                  <div className="pl-[72px]">
                    <button
                      type="button"
                      aria-expanded={aberto === chave}
                      onClick={() => setAberto(aberto === chave ? null : chave)}
                      className="text-xs font-medium text-link"
                    >
                      {aberto === chave ? "ocultar detalhe" : "o que inclui"}
                    </button>
                    {aberto === chave && (
                      <p className="mt-1 text-xs leading-[18px] whitespace-pre-line text-ink-2">
                        {item.detalhe}
                      </p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
