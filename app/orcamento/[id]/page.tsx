import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Topbar } from "@/components/topbar";
import { carregarContexto } from "@/lib/orcamento/gerar";
import { OrcamentoForm } from "./orcamento-form";

export const metadata: Metadata = { title: "Orçamento" };

// Uma página por orçamento (sessão). O id vem da URL, então só existe na hora
// da visita: por isso tudo fica dentro do <Suspense> (regra do Cache Components).
export default function OrcamentoPage({ params }: PageProps<"/orcamento/[id]">) {
  return (
    <Suspense fallback={<Esqueleto />}>
      <Carregador params={params} />
    </Suspense>
  );
}

async function Carregador({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const contexto = await carregarContexto(decodeURIComponent(id));
  if (!contexto) {
    return (
      <>
        <Topbar trilha="Início / Orçamento de credenciamento" titulo="Orçamento não encontrado" />
        <div className="flex flex-col items-start gap-3 px-5 py-7 lg:px-8">
          <p className="text-sm text-ink-2">Esse orçamento não existe mais neste computador.</p>
          <Link href="/orcamento" className="rounded-md bg-blue px-3.5 py-2 text-[13px] font-semibold text-on-primary">
            Ver todos os orçamentos
          </Link>
        </div>
      </>
    );
  }
  // key: ao trocar de orçamento, o formulário recomeça com os dados do novo.
  return <OrcamentoForm key={contexto.sessao.id} contexto={contexto} />;
}

function Esqueleto() {
  const barra = "animate-pulse rounded-md bg-surface-2";
  return (
    <>
      <Topbar trilha="Início / Orçamento de credenciamento" titulo="Carregando…" />
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row" aria-hidden>
        <div className="flex flex-1 flex-col gap-4 border-border p-8 lg:border-r">
          <div className={`${barra} h-5 w-40`} />
          <div className={`${barra} h-10`} />
          <div className={`${barra} h-5 w-40`} />
          <div className={`${barra} h-10`} />
          <div className={`${barra} h-64`} />
        </div>
        <div className="flex flex-1 flex-col gap-4 p-8">
          <div className={`${barra} h-5 w-40`} />
          <div className={`${barra} h-16`} />
          <div className={`${barra} h-48`} />
        </div>
      </div>
    </>
  );
}
