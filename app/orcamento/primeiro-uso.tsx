"use client";

import { Check, User, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PerfilEditor, type Perfil } from "@/components/perfil-editor";
import type { ContextoConfig } from "@/lib/orcamento/types";
import { Sugestao } from "../configuracoes/config-form";
import { acaoDefinirPerfil } from "./actions";

/**
 * Tela do primeiro uso: aparece no lugar da lista de orçamentos enquanto a
 * pessoa não confirmou o perfil. Pergunta o que todo orçamento dela deve
 * trazer, salva e já abre o primeiro orçamento.
 */
export function PrimeiroUso({ inicial }: { inicial: ContextoConfig }) {
  const router = useRouter();
  const [perfil, setPerfil] = useState<Perfil>({
    linhasPadrao: inicial.config.linhasPadrao,
    contaCommits: inicial.config.contaCommits,
  });
  const [autor, setAutor] = useState(inicial.config.autor);
  const [descricoes, setDescricoes] = useState(inicial.descricoes);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function confirmar() {
    setSalvando(true);
    setErro(null);
    const r = await acaoDefinirPerfil({ ...perfil, autor });
    if (r.ok) {
      router.push(`/orcamento/${r.id}`);
    } else {
      setErro(r.erro);
      setSalvando(false);
    }
  }

  const pendentes = inicial.verificacao.itens.filter((i) => !i.ok && !i.opcional);

  return (
    <div className="flex max-w-[720px] flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h2 className="text-lg font-semibold tracking-[-0.2px]">Antes do primeiro orçamento: seu perfil</h2>
        <p className="text-[13px] leading-5 text-ink-2">
          Cada pessoa lança itens diferentes da planilha. Diga uma vez o que você sempre usa e todo
          orçamento novo já começa assim. As 3 linhas de time ágil já vêm marcadas porque valem para
          todo mundo. Dá para mudar depois em Configurações.
        </p>
      </div>

      <PerfilEditor
        perfil={perfil}
        descricoes={descricoes}
        aoMudar={setPerfil}
        aoDescrever={(codigo, descricao) => setDescricoes((d) => ({ ...d, [codigo]: descricao }))}
      />

      {perfil.contaCommits && (
        <label className="flex max-w-md flex-col gap-1.5">
          <span className="text-[13px] font-medium text-ink-2">Como você aparece nos seus commits</span>
          <span className="flex h-10 items-center gap-2 rounded-md border border-border bg-surface px-3 focus-within:border-ink-3">
            <User size={15} className="shrink-0 text-ink-3" aria-hidden />
            <input
              value={autor}
              onChange={(e) => setAutor(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder="sua chave, nome ou email"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-ink-3"
            />
          </span>
          <Sugestao valor={autor ? undefined : inicial.sugestoes.autor} aoUsar={setAutor} />
          <span className="text-xs leading-[18px] text-ink-3">
            Só os commits com esse autor são contados. Pode ser um pedaço do nome ou do email, como a
            sua chave. Para ver como você aparece, rode{" "}
            <span className="font-mono">git log -1 --format=&apos;%an &lt;%ae&gt;&apos;</span> num
            repositório seu.
          </span>
        </label>
      )}

      <section className="flex flex-col gap-2">
        <h3 className="text-[13px] font-medium text-ink-2">Neste computador</h3>
        <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-surface">
          {inicial.verificacao.itens.map((i) => (
            <li key={i.chave} className="flex items-start gap-2.5 px-3.5 py-2.5 text-[13px]">
              {i.ok ? (
                <Check size={14} className="mt-0.5 shrink-0 text-green" aria-hidden />
              ) : (
                <X size={14} className={`mt-0.5 shrink-0 ${i.opcional ? "text-ink-3" : "text-red"}`} aria-hidden />
              )}
              <span className="w-36 shrink-0 font-medium">{i.rotulo}</span>
              <span className={`min-w-0 flex-1 break-words text-xs ${i.ok || i.opcional ? "text-ink-3" : "text-red"}`}>
                {i.detalhe}
              </span>
            </li>
          ))}
        </ul>
        {pendentes.length > 0 && (
          <p className="text-xs text-ink-2">
            {pendentes.length === 1 ? "Há 1 item pendente" : `Há ${pendentes.length} itens pendentes`}:
            escolha as pastas em{" "}
            <Link href="/configuracoes" className="font-medium text-link">
              Configurações
            </Link>{" "}
            e veja como instalar programas em{" "}
            <Link href="/instalacao" className="font-medium text-link">
              Instalação
            </Link>
            . Você pode confirmar o perfil agora e resolver isso depois; só não vai conseguir gerar
            a planilha enquanto faltar.
          </p>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
        <button
          type="button"
          onClick={confirmar}
          disabled={salvando || (perfil.contaCommits && !autor.trim())}
          className="rounded-md bg-blue px-[18px] py-[11px] text-sm font-semibold text-on-primary disabled:opacity-50"
        >
          {salvando ? "Salvando…" : "Salvar perfil e abrir meu primeiro orçamento"}
        </button>
      </div>
      {erro && (
        <p role="alert" className="rounded-md bg-red-soft px-3.5 py-2.5 text-[13px] text-red">
          {erro}
        </p>
      )}
    </div>
  );
}
