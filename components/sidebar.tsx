"use client";

import { House, PackageCheck, Plus, Settings, Table2, Terminal } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { SeletorDeTema } from "@/components/tema";
import { ferramentas } from "@/lib/ferramentas";

type PropsItem = { rota: string; nome: string; icone: typeof House };

function ItemVisual({ rota, nome, icone: Icone, ativo }: PropsItem & { ativo: boolean }) {
  return (
    <Link
      href={rota}
      aria-current={ativo ? "page" : undefined}
      className={`flex shrink-0 items-center gap-2.5 rounded-md px-2.5 py-[9px] text-sm whitespace-nowrap ${
        ativo ? "bg-nav-active font-medium text-ink" : "text-nav-text hover:bg-nav-active"
      }`}
    >
      <Icone size={16} className={ativo ? "text-ink" : "text-ink-3"} aria-hidden />
      {nome}
    </Link>
  );
}

function ItemComRota(props: PropsItem) {
  const pathname = usePathname();
  const ativo = props.rota === "/" ? pathname === "/" : pathname.startsWith(props.rota);
  return <ItemVisual {...props} ativo={ativo} />;
}

// Em rota com parâmetro (/orcamento/[id]) o endereço só existe na hora da
// visita, então usePathname() precisa estar dentro de <Suspense> (regra do
// Cache Components). Enquanto isso, o link aparece sem o destaque de "ativo".
function Item(props: PropsItem) {
  return (
    <Suspense fallback={<ItemVisual {...props} ativo={false} />}>
      <ItemComRota {...props} />
    </Suspense>
  );
}

export function Sidebar() {
  return (
    <aside className="flex shrink-0 flex-col gap-4 border-b border-border bg-nav-bg px-4 py-4 lg:h-full lg:w-[248px] lg:gap-6 lg:border-r lg:border-b-0 lg:py-5">
      <Link href="/" className="flex items-center gap-2.5 px-2 py-1">
        <span className="grid size-7 place-items-center rounded-lg bg-ink text-bg">
          <Terminal size={16} aria-hidden />
        </span>
        <span className="text-[17px] font-semibold tracking-[-0.2px]">ozoStation</span>
      </Link>

      <nav className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible" aria-label="Navegação">
        <Item rota="/" nome="Início" icone={House} />
        <p className="hidden px-2.5 pt-3.5 pb-1.5 text-[11px] font-semibold tracking-[1px] text-ink-3 lg:block">
          FERRAMENTAS
        </p>
        {ferramentas.map((f) => (
          <Item key={f.rota} rota={f.rota} nome={f.nome} icone={Table2} />
        ))}
        <span className="hidden items-center gap-2.5 rounded-md border border-border px-2.5 py-[9px] text-sm text-ink-3 lg:flex">
          <Plus size={16} aria-hidden />
          Próxima ferramenta
        </span>
        <div className="flex items-center gap-2 lg:hidden">
          <Item rota="/instalacao" nome="Instalação" icone={PackageCheck} />
          <Item rota="/configuracoes" nome="Configurações" icone={Settings} />
          <SeletorDeTema />
        </div>
      </nav>

      <div className="mt-auto hidden flex-col gap-1 lg:flex">
        <Item rota="/instalacao" nome="Instalação" icone={PackageCheck} />
        <Item rota="/configuracoes" nome="Configurações" icone={Settings} />
        <div className="px-2 pt-2">
          <SeletorDeTema />
        </div>
        <div className="flex flex-col gap-1.5 px-2 text-xs text-ink-3">
          <span>Local · sem login</span>
          <span>v0.1</span>
        </div>
      </div>
    </aside>
  );
}
