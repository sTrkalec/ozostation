import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Topbar } from "@/components/topbar";
import { carregarContextoConfig } from "@/lib/orcamento/gerar";
import { ConfigForm } from "./config-form";

export const metadata: Metadata = { title: "Configurações" };

export default function ConfiguracoesPage() {
  return (
    <>
      <Topbar trilha="Início" titulo="Configurações" />
      <div className="flex-1 overflow-y-auto px-5 py-7 lg:px-8">
        <Suspense fallback={<div className="h-96 max-w-[720px] animate-pulse rounded-md bg-surface-2" />}>
          <Carregador />
        </Suspense>
      </div>
    </>
  );
}

async function Carregador() {
  await connection();
  return <ConfigForm inicial={await carregarContextoConfig()} />;
}
