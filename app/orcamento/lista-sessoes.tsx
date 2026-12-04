"use client";

import { ChevronRight, FileSpreadsheet, PencilLine, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Pilula } from "@/components/topbar";
import { nomeDoMes } from "@/lib/orcamento/parse";
import type { ResumoSessao } from "@/lib/orcamento/types";
import { acaoExcluirSessao, acaoNovaSessao } from "./actions";

const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Cria um orçamento em branco (só mês e autor preenchidos) e abre a página dele. */
export function BotaoNovo({ destaque = true }: { destaque?: boolean }) {
  const router = useRouter();
  const [criando, setCriando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [jaExiste, setJaExiste] = useState<ResumoSessao | null>(null);

  async function criar(mesmoSeJaExistir = false) {
    setCriando(true);
    setErro(null);
    const r = await acaoNovaSessao(mesmoSeJaExistir);
    if (!r.ok) {
      setErro(r.erro);
    } else if (r.id) {
      router.push(`/orcamento/${r.id}`);
      return;
    } else if (r.jaExiste) {
      setJaExiste(r.jaExiste);
    } else if (r.perfilPendente) {
      setErro("Antes do primeiro orçamento, confirme seu perfil aqui embaixo.");
    }
    setCriando(false);
  }

  // Já existe orçamento deste mês: o normal é continuar nele (gerar de novo
  // lá dentro), não abrir outro.
  if (jaExiste) {
    return (
      <span className="flex max-w-xl flex-wrap items-center justify-end gap-x-3 gap-y-2 text-[13px]">
        <span className="text-ink-2">
          Já existe um orçamento de {nomeDoMes(jaExiste.mes)}
          {jaExiste.geracoes > 0
            ? `, gerado ${jaExiste.geracoes} ${jaExiste.geracoes === 1 ? "vez" : "vezes"}.`
            : ", ainda em rascunho."}
        </span>
        <Link
          href={`/orcamento/${jaExiste.id}`}
          className="rounded-md bg-blue px-3.5 py-2 font-semibold text-on-primary"
        >
          Continuar nele
        </Link>
        <button
          type="button"
          onClick={() => criar(true)}
          disabled={criando}
          className="rounded-md border border-border bg-surface px-3.5 py-2 font-medium disabled:opacity-50"
        >
          Criar outro
        </button>
        <button type="button" onClick={() => setJaExiste(null)} className="font-medium text-ink-2">
          Cancelar
        </button>
      </span>
    );
  }

  return (
    <span className="flex items-center gap-3">
      {erro && <span className="text-xs text-red">{erro}</span>}
      <button
        type="button"
        onClick={() => criar()}
        disabled={criando}
        className={`flex items-center gap-2 rounded-md px-3.5 py-2 text-[13px] font-semibold disabled:opacity-50 ${
          destaque ? "bg-blue text-on-primary" : "border border-border bg-surface"
        }`}
      >
        <Plus size={15} aria-hidden />
        {criando ? "Abrindo…" : "Novo orçamento"}
      </button>
    </span>
  );
}

export function ListaSessoes({ sessoes }: { sessoes: ResumoSessao[] }) {
  const [erro, setErro] = useState<string | null>(null);
  // Excluir pede um segundo clique: o primeiro só marca qual vai ser apagado.
  const [confirmar, setConfirmar] = useState<string | null>(null);

  async function excluir(id: string) {
    setErro(null);
    setConfirmar(null);
    const r = await acaoExcluirSessao(id);
    if (!r.ok) setErro(r.erro);
  }

  if (sessoes.length === 0) {
    return (
      <div className="flex max-w-[860px] flex-col items-start gap-3 rounded-md border border-border bg-surface p-6">
        <p className="text-sm font-medium">Nenhum orçamento ainda</p>
        <p className="text-[13px] leading-5 text-ink-2">
          Cada orçamento fica salvo aqui: o que você preencheu, os projetos marcados e as planilhas
          geradas. Comece um novo: ele abre só com o mês atual e o seu autor preenchidos.
        </p>
        <BotaoNovo />
      </div>
    );
  }

  return (
    <div className="flex max-w-[860px] flex-col gap-3">
      <p className="text-[13px] text-ink-2">
        {sessoes.length} {sessoes.length === 1 ? "orçamento" : "orçamentos"}, do mais recente para o
        mais antigo. Ficam salvos só neste computador.
      </p>
      {erro && (
        <p role="alert" className="rounded-md bg-red-soft px-3.5 py-2.5 text-[13px] text-red">
          {erro}
        </p>
      )}
      <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-surface">
        {sessoes.map((s) => {
          const gerada = s.ultimaGeracao;
          return (
            <li key={s.id} className="flex items-center gap-2 pr-2">
              <Link
                href={`/orcamento/${s.id}`}
                className="flex min-w-0 flex-1 items-center gap-3 px-3.5 py-3 hover:bg-surface-2/60"
              >
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-md ${
                    gerada ? "bg-green-soft text-green" : "bg-surface-2 text-ink-3"
                  }`}
                >
                  {gerada ? <FileSpreadsheet size={18} aria-hidden /> : <PencilLine size={18} aria-hidden />}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    {nomeDoMes(s.mes)}
                    <Pilula tom={gerada ? "green" : "neutro"}>
                      {gerada
                        ? s.geracoes === 1
                          ? "gerada 1 vez"
                          : `gerada ${s.geracoes} vezes`
                        : "rascunho"}
                    </Pilula>
                  </span>
                  <span className="truncate text-xs text-ink-3">
                    {s.of ? `OF ${s.of}` : "sem OF"} · {s.tarefa ? `tarefa ${s.tarefa}` : "sem tarefa"} ·{" "}
                    {s.projetos} {s.projetos === 1 ? "projeto" : "projetos"}
                    {gerada
                      ? ` · última planilha em ${dataHora(gerada.data)} (${gerada.linhas} linhas, ${gerada.arquivos} arquivos)`
                      : ` · mexido em ${dataHora(s.atualizadaEm)}`}
                  </span>
                </span>
                <ChevronRight size={16} className="shrink-0 text-ink-3" aria-hidden />
              </Link>
              {confirmar === s.id ? (
                <span className="flex shrink-0 items-center gap-2 text-xs">
                  <span className="hidden text-ink-2 sm:inline">
                    {s.geracoes > 0
                      ? `Apaga o orçamento e ${s.geracoes} ${s.geracoes === 1 ? "geração" : "gerações"}.`
                      : "Apaga o rascunho."}
                  </span>
                  <button
                    type="button"
                    onClick={() => excluir(s.id)}
                    className="rounded-md bg-red px-2.5 py-1.5 font-semibold text-bg"
                  >
                    Excluir
                  </button>
                  <button type="button" onClick={() => setConfirmar(null)} className="px-1 font-medium text-ink-2">
                    Cancelar
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmar(s.id)}
                  aria-label={`Excluir o orçamento de ${nomeDoMes(s.mes)}`}
                  title="Excluir orçamento"
                  className="grid size-8 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-red-soft hover:text-red"
                >
                  <Trash2 size={15} aria-hidden />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
