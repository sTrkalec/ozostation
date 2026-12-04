import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Topbar } from "@/components/topbar";
import { acaoVerificarAmbiente } from "./actions";
import { GuiaInstalacao } from "./guia";

export const metadata: Metadata = { title: "Instalação" };

// Guia de instalação dentro do próprio site: mostra o que este computador já
// tem, ensina a instalar o que falta e tem um botão para conferir de novo.
export default function InstalacaoPage() {
  return (
    <>
      <Topbar trilha="Início / Configurações" titulo="O que instalar neste computador" />
      <div className="flex-1 overflow-y-auto px-5 py-7 lg:px-8">
        <Suspense fallback={<div className="h-96 max-w-[760px] animate-pulse rounded-md bg-surface-2" />}>
          <Carregador />
        </Suspense>
      </div>
    </>
  );
}

async function Carregador() {
  await connection();
  return <GuiaInstalacao inicial={await acaoVerificarAmbiente()} />;
}
