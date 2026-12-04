"use client";

import { Trash2 } from "lucide-react";
import { BuscaCatalogo } from "@/components/busca-catalogo";
import { LINHAS_DEV } from "@/lib/orcamento/types";
import type { ItemCatalogo, LinhaPadrao } from "@/lib/orcamento/types";

export type Perfil = { linhasPadrao: LinhaPadrao[]; contaCommits: boolean };

/**
 * Editor do perfil: o que todo orçamento novo já traz. Usado em dois lugares:
 * no primeiro uso (antes do 1º orçamento) e em Configurações.
 *
 * As 3 linhas de time ágil já vêm para todo mundo; a pessoa acrescenta os
 * números da planilha que sempre usa (ou tira o que não usa).
 */
export function PerfilEditor({
  perfil,
  descricoes,
  aoMudar,
  aoDescrever,
}: {
  perfil: Perfil;
  /** Código -> descrição do catálogo, para a lista não mostrar só o número. */
  descricoes: Record<string, string>;
  aoMudar: (perfil: Perfil) => void;
  aoDescrever: (codigo: string, descricao: string) => void;
}) {
  const { linhasPadrao, contaCommits } = perfil;
  const temAsTres = LINHAS_DEV.every((d) => linhasPadrao.some((l) => l.codigo === d.codigo));

  function adicionar(item: ItemCatalogo) {
    if (linhasPadrao.some((l) => l.codigo === item.codigo)) return;
    aoDescrever(item.codigo, item.descricao);
    aoMudar({ ...perfil, linhasPadrao: [...linhasPadrao, { codigo: item.codigo, qtd: 1 }] });
  }

  return (
    <div className="flex flex-col gap-4">
      <label className="flex items-start gap-2.5 text-[13px]">
        <input
          type="checkbox"
          checked={contaCommits}
          onChange={(e) => aoMudar({ ...perfil, contaCommits: e.target.checked })}
          className="mt-0.5 size-4 accent-(--ink)"
        />
        <span>
          Eu entrego código: contar os arquivos criados e alterados nos meus commits
          <span className="block text-xs text-ink-3">
            Desmarque se você é de outra área (UX, análise, testes…).
          </span>
        </span>
      </label>

      {/* Deixa explícito o que o app faz sozinho com a opção ligada (ou desligada). */}
      <div className="rounded-md border border-border bg-surface px-3.5 py-3 text-xs leading-[18px] text-ink-2">
        {contaCommits ? (
          <>
            <p className="font-medium text-ink">Com isso ligado, em cada orçamento o ozoStation:</p>
            <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-4">
              <li>mostra a seção Projetos, para você marcar os repositórios e as branches;</li>
              <li>lê os seus commits do período (pelo autor do git) nesses projetos;</li>
              <li>
                acrescenta sozinho à planilha, quando houver arquivos, as linhas{" "}
                <span className="font-mono">5.10.5</span> Criação JavaScript,{" "}
                <span className="font-mono">5.10.6</span> Alteração JavaScript,{" "}
                <span className="font-mono">5.10.9</span> Criação Java e{" "}
                <span className="font-mono">5.10.10</span> Alteração Java;
              </li>
              <li>
                põe em cada uma a quantidade de arquivos e, como artefato, cada arquivo no formato{" "}
                <span className="font-mono">projeto/arquivo#hash</span>.
              </li>
            </ul>
            <p className="mt-1.5">
              Essas linhas somam com os itens abaixo. Só lê os repositórios: não altera nada neles.
            </p>
          </>
        ) : (
          <p>
            <span className="font-medium text-ink">Com isso desligado,</span> a seção Projetos não
            aparece e nenhuma linha é criada a partir de commits. A planilha leva só os itens abaixo
            e os que você adicionar em cada orçamento.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 className="text-[13px] font-medium text-ink-2">
            Itens que todo orçamento novo já traz ({linhasPadrao.length})
          </h3>
          <span className="flex-1" />
          {!temAsTres && (
            <button
              type="button"
              onClick={() =>
                aoMudar({
                  ...perfil,
                  linhasPadrao: [
                    ...LINHAS_DEV,
                    ...linhasPadrao.filter((l) => !LINHAS_DEV.some((d) => d.codigo === l.codigo)),
                  ],
                })
              }
              className="text-xs font-medium text-link"
            >
              Repor as 3 linhas de time ágil
            </button>
          )}
        </div>
        {linhasPadrao.length === 0 ? (
          <p className="rounded-md border border-border bg-surface px-3.5 py-3 text-[13px] text-ink-2">
            Nenhum. O orçamento novo começa vazio e você adiciona os itens nele.
          </p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-surface">
            {linhasPadrao.map((l) => (
              <li key={l.codigo} className="flex items-center gap-3 px-3.5 py-2.5">
                <span className="w-[60px] shrink-0 font-mono text-xs text-ink-2">{l.codigo}</span>
                <span className="min-w-0 flex-1 text-[13px]">
                  {descricoes[l.codigo] || "item do catálogo"}
                  {LINHAS_DEV.some((d) => d.codigo === l.codigo) && (
                    <span className="ml-2 text-[11px] text-ink-3">padrão de todos</span>
                  )}
                </span>
                <label className="flex items-center gap-1.5 text-xs text-ink-3">
                  qtd
                  <input
                    type="number"
                    min={1}
                    max={9999}
                    value={l.qtd}
                    onChange={(e) =>
                      aoMudar({
                        ...perfil,
                        linhasPadrao: linhasPadrao.map((x) =>
                          x.codigo === l.codigo ? { ...x, qtd: Math.max(1, Number(e.target.value) || 1) } : x,
                        ),
                      })
                    }
                    className="h-8 w-16 rounded-md border border-border bg-surface px-2 font-mono text-[13px] text-ink"
                  />
                </label>
                <button
                  type="button"
                  aria-label={`Remover ${l.codigo} dos itens padrão`}
                  onClick={() =>
                    aoMudar({ ...perfil, linhasPadrao: linhasPadrao.filter((x) => x.codigo !== l.codigo) })
                  }
                  className="grid size-8 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-red-soft hover:text-red"
                >
                  <Trash2 size={14} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-ink-3">
          Usa sempre outros itens? Digite o número do item na planilha (ex.: 5.10.5) ou uma palavra e
          marque “Usar sempre”.
        </p>
        <BuscaCatalogo
          aoEscolher={adicionar}
          rotuloBotao="Usar sempre"
          dica="Número do item (ex.: 5.10.5) ou palavra (ex.: protótipo, teste)"
        />
      </div>
    </div>
  );
}
