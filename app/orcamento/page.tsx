import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Topbar } from "@/components/topbar";
import { carregarContextoConfig, carregarSessoes } from "@/lib/orcamento/gerar";
import { BotaoNovo, ListaSessoes } from "./lista-sessoes";
import { PrimeiroUso } from "./primeiro-uso";

export const metadata: Metadata = { title: "Orçamentos" };

// Lista de orçamentos: cada um é uma "sessão" (normalmente um por mês) com o
// que foi preenchido e as planilhas geradas a partir dele.
export default function OrcamentosPage() {
  return (
    <>
      <Topbar
        trilha="Início / Ferramentas"
        titulo="Orçamento de credenciamento"
        direita={<BotaoNovo />}
      />
      <div className="flex-1 overflow-y-auto px-5 py-7 lg:px-8">
        <Suspense fallback={<div className="h-64 max-w-[860px] animate-pulse rounded-md bg-surface-2" />}>
          <Carregador />
        </Suspense>
      </div>
    </>
  );
}

async function Carregador() {
  await connection();
  const { sessoes, perfilPendente } = await carregarSessoes();
  // Primeiro uso: antes de criar qualquer orçamento, a pessoa confirma o perfil.
  if (perfilPendente) return <PrimeiroUso inicial={await carregarContextoConfig()} />;
  return <ListaSessoes sessoes={sessoes} />;
}
