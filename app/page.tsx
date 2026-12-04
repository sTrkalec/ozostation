import { ArrowRight, FileSpreadsheet, Plus, Table2 } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Pilula } from "@/components/topbar";
import { ferramentas } from "@/lib/ferramentas";
import { carregarSessoes } from "@/lib/orcamento/gerar";
import { nomeDoMes } from "@/lib/orcamento/parse";

const dataCurta = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

export default function Inicio() {
  return (
    <div className="flex-1 overflow-y-auto px-5 py-10 lg:px-14 lg:py-12">
      <div className="max-w-[740px]">
        <Suspense fallback={<p className="h-5 text-[13px] text-ink-3">&nbsp;</p>}>
          <Saudacao />
        </Suspense>
        <h1 className="mt-2 text-[32px] leading-tight font-semibold tracking-[-0.6px]">
          Sua estação de trabalho
        </h1>
        <p className="mt-2 text-[15px] text-ink-2">
          As pequenas ferramentas do dia a dia, sem perguntas no terminal.
        </p>

        <Suspense fallback={<div className="mt-8 h-56 animate-pulse rounded-lg bg-surface-2" />}>
          <Painel />
        </Suspense>
      </div>
    </div>
  );
}

async function Saudacao() {
  await connection();
  const hora = Number(
    new Date().toLocaleString("pt-BR", {
      hour: "numeric",
      hour12: false,
      timeZone: "America/Sao_Paulo",
    }),
  );
  const texto = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
  return <p className="text-[13px] text-ink-3">{texto}</p>;
}

async function Painel() {
  await connection();
  const { sessoes, pronto, perfilPendente } = await carregarSessoes();
  // Últimas planilhas geradas, de qualquer orçamento, a mais recente primeiro.
  const historico = sessoes
    .flatMap((s) => (s.ultimaGeracao ? [{ ...s.ultimaGeracao, sessao: s.id, mes: s.mes }] : []))
    .sort((a, b) => b.data.localeCompare(a.data));
  const orcamento = ferramentas[0];

  return (
    <>
      <ul className="mt-8 grid gap-5 sm:grid-cols-2">
        <li>
          <Link
            href={orcamento.rota}
            className="flex h-full flex-col rounded-lg border border-border bg-surface p-6 hover:border-ink-3"
          >
            <span className="flex items-start justify-between">
              <span className="grid size-11 place-items-center rounded-md bg-blue-soft">
                <Table2 size={20} aria-hidden />
              </span>
              <Pilula tom={perfilPendente ? "amber" : pronto ? "green" : "amber"}>
                <span className="size-1.5 rounded-full bg-current" />
                {perfilPendente ? "Primeiro uso" : pronto ? "Pronta" : "Falta configurar"}
              </Pilula>
            </span>
            <span className="mt-6 text-[17px] font-semibold tracking-[-0.2px]">
              {orcamento.nome}
            </span>
            <span className="mt-1.5 text-sm leading-relaxed text-ink-2">{orcamento.descricao}</span>
            <span className="mt-6 flex items-center justify-between text-xs text-ink-3">
              {historico[0]
                ? `Última planilha: ${dataCurta(historico[0].data)}`
                : perfilPendente
                  ? "Comece definindo seu perfil"
                  : "Nenhuma planilha gerada ainda"}
              <span className="flex items-center gap-1.5 text-sm font-medium text-link">
                {perfilPendente ? "Começar" : "Abrir"} <ArrowRight size={14} aria-hidden />
              </span>
            </span>
          </Link>
        </li>
        <li className="flex flex-col items-center justify-center rounded-lg border border-border bg-surface-2/50 p-6 text-center">
          <span className="grid size-11 place-items-center rounded-md bg-surface-2 text-ink-3">
            <Plus size={20} aria-hidden />
          </span>
          <span className="mt-4 text-[15px] font-medium text-ink-2">Próxima ferramenta</span>
          <span className="mt-1.5 text-[13px] text-ink-3">
            Espaço reservado para o que vier depois.
          </span>
        </li>
      </ul>

      {historico.length > 0 && (
        <section className="mt-10">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[11px] font-semibold tracking-[1px] text-ink-3">ÚLTIMAS GERAÇÕES</h2>
            <Link href="/orcamento" className="text-xs font-medium text-link">
              Ver todos os orçamentos
            </Link>
          </div>
          <ul className="mt-3">
            {historico.slice(0, 5).map((g) => (
              <li key={g.id} className="border-b border-border">
                <Link
                  href={`/orcamento/${g.sessao}`}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 py-4 hover:text-link"
                >
                  <FileSpreadsheet size={15} className="shrink-0 text-ink-3" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
                    {nomeDoMes(g.mes)} <span className="font-mono font-normal text-ink-3">· {g.nome}</span>
                  </span>
                  <span className="text-[13px] text-ink-3">
                    {dataCurta(g.data)} · {g.linhas} linhas · {g.arquivos} arquivos
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
