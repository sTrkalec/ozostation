"use client";

import { Check, FileSpreadsheet, FolderOpen, Info, User, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PerfilEditor } from "@/components/perfil-editor";
import { Pilula } from "@/components/topbar";
import type { Config, ContextoConfig, ItemVerificado } from "@/lib/orcamento/types";
import { acaoEscolher, acaoSalvarConfig } from "./actions";

type ChaveCaminho = "pastaProjetos" | "modelo" | "pastaSaida";

const CAMPOS: {
  chave: ChaveCaminho;
  rotulo: string;
  ajuda: string;
  botoes: { tipo: "pasta" | "arquivo"; texto: string }[];
}[] = [
  {
    chave: "pastaProjetos",
    rotulo: "Pasta dos projetos",
    ajuda: "A pasta que contém seus repositórios git, um por subpasta.",
    botoes: [{ tipo: "pasta", texto: "Escolher pasta" }],
  },
  {
    chave: "modelo",
    rotulo: "Modelo da planilha",
    ajuda:
      "O arquivo .xlsx de referência (FFSW-006). Pode ser também uma pasta: aí vale o “FFSW-006 … OF XXXXXX.xlsx” mais recente dela.",
    botoes: [
      { tipo: "arquivo", texto: "Escolher arquivo" },
      { tipo: "pasta", texto: "Escolher pasta" },
    ],
  },
  {
    chave: "pastaSaida",
    rotulo: "Pasta de saída",
    ajuda: "Onde a planilha gerada é gravada.",
    botoes: [{ tipo: "pasta", texto: "Escolher pasta" }],
  },
];

export function ConfigForm({ inicial }: { inicial: ContextoConfig }) {
  const [contexto, setContexto] = useState(inicial);
  const [config, setConfig] = useState<Config>(inicial.config);
  const [salvando, setSalvando] = useState(false);
  const [escolhendo, setEscolhendo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvoAgora, setSalvoAgora] = useState(false);

  // Descrições das linhas do perfil: as que vieram do servidor + as recém-adicionadas.
  const [descricoes, setDescricoes] = useState(inicial.descricoes);
  const alterado = JSON.stringify(config) !== JSON.stringify(contexto.config);
  const item = (chave: ItemVerificado["chave"]) =>
    contexto.verificacao.itens.find((i) => i.chave === chave);

  function mudar<K extends keyof Config>(chave: K, valor: Config[K]) {
    setConfig((c) => ({ ...c, [chave]: valor }));
    setSalvoAgora(false);
  }

  async function escolher(chave: ChaveCaminho, tipo: "pasta" | "arquivo") {
    setErro(null);
    setEscolhendo(true);
    const r = await acaoEscolher(tipo);
    setEscolhendo(false);
    if (!r.ok) setErro(r.erro);
    else if (r.caminho) mudar(chave, r.caminho);
  }

  async function salvar() {
    setSalvando(true);
    setErro(null);
    const r = await acaoSalvarConfig(config);
    setSalvando(false);
    if (r.ok) {
      setContexto(r.contexto);
      setConfig(r.contexto.config);
      setDescricoes((d) => ({ ...d, ...r.contexto.descricoes }));
      setSalvoAgora(true);
    } else {
      setErro(r.erro);
    }
  }

  const ambiente = contexto.verificacao.itens.filter((i) =>
    ["git", "python", "openpyxl", "claude"].includes(i.chave),
  );

  return (
    <div className="flex max-w-[720px] flex-col gap-7">
      {!contexto.salva && (
        <p className="flex items-start gap-2 rounded-md bg-blue-soft px-3.5 py-2.5 text-[13px] leading-5 text-blue-deep">
          <Info size={15} className="mt-0.5 shrink-0" aria-hidden />
          Primeira vez por aqui: nada está configurado ainda. Escolha as pastas e o modelo, confira
          o perfil e salve. Onde houver uma sugestão, é só clicar em “Usar”.
        </p>
      )}

      <section className="flex flex-col gap-5">
        <h2 className="text-[15px] font-semibold">Orçamento de credenciamento</h2>

        {CAMPOS.map((campo) => {
          const v = alterado ? undefined : item(campo.chave);
          return (
            <div key={campo.chave} className="flex flex-col gap-1.5">
              <label htmlFor={campo.chave} className="text-[13px] font-medium text-ink-2">
                {campo.rotulo}
              </label>
              <div className="flex flex-wrap gap-2">
                <span className="flex h-10 min-w-0 flex-1 basis-64 items-center gap-2 rounded-md border border-border bg-surface px-3 focus-within:border-ink-3">
                  {campo.chave === "modelo" ? (
                    <FileSpreadsheet size={15} className="shrink-0 text-ink-3" aria-hidden />
                  ) : (
                    <FolderOpen size={15} className="shrink-0 text-ink-3" aria-hidden />
                  )}
                  <input
                    id={campo.chave}
                    value={config[campo.chave]}
                    onChange={(e) => mudar(campo.chave, e.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="ainda não escolhido"
                    className="min-w-0 flex-1 bg-transparent font-mono text-[13px] outline-none"
                  />
                </span>
                {contexto.temSeletor &&
                  campo.botoes.map((b) => (
                    <button
                      key={b.tipo}
                      type="button"
                      disabled={escolhendo}
                      onClick={() => escolher(campo.chave, b.tipo)}
                      className="h-10 rounded-md border border-border bg-surface px-3.5 text-[13px] font-medium whitespace-nowrap hover:border-ink-3 disabled:opacity-50"
                    >
                      {b.texto}
                    </button>
                  ))}
              </div>
              <p className="text-xs text-ink-3">{campo.ajuda}</p>
              <Sugestao
                valor={config[campo.chave] ? undefined : contexto.sugestoes[campo.chave]}
                aoUsar={(v) => mudar(campo.chave, v)}
              />
              {v && <Estado item={v} />}
            </div>
          );
        })}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="autor" className="text-[13px] font-medium text-ink-2">
            Autor no git
          </label>
          <span className="flex h-10 max-w-sm items-center gap-2 rounded-md border border-border bg-surface px-3 focus-within:border-ink-3">
            <User size={15} className="shrink-0 text-ink-3" aria-hidden />
            <input
              id="autor"
              value={config.autor}
              onChange={(e) => mudar("autor", e.target.value)}
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
          </span>
          <p className="text-xs text-ink-3">
            Como você aparece nos commits: chave, nome ou email. Só os commits desse autor são
            contados.
          </p>
          <Sugestao
            valor={config.autor ? undefined : contexto.sugestoes.autor}
            aoUsar={(v) => mudar("autor", v)}
          />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-[15px] font-semibold">Seu perfil</h2>
          <p className="text-[13px] leading-5 text-ink-2">
            Define o que todo orçamento novo já traz. As 3 linhas de time ágil são o padrão de todo
            mundo; cada área acrescenta os itens da planilha que sempre usa. Mudar aqui não altera
            orçamentos que já existem.
          </p>
        </div>
        <PerfilEditor
          perfil={{ linhasPadrao: config.linhasPadrao, contaCommits: config.contaCommits }}
          descricoes={descricoes}
          aoMudar={(perfil) => {
            setConfig((c) => ({ ...c, ...perfil }));
            setSalvoAgora(false);
          }}
          aoDescrever={(codigo, descricao) => setDescricoes((d) => ({ ...d, [codigo]: descricao }))}
        />
      </section>

      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
        <button
          type="button"
          onClick={salvar}
          disabled={salvando || (!alterado && contexto.salva)}
          className="rounded-md bg-blue px-[18px] py-[11px] text-sm font-semibold text-on-primary disabled:cursor-not-allowed disabled:opacity-35"
        >
          {salvando ? "Salvando…" : "Salvar configurações"}
        </button>
        {salvoAgora && contexto.verificacao.pronto && (
          <Link href="/orcamento" className="text-sm font-medium text-link">
            Tudo certo. Ir para o Orçamento →
          </Link>
        )}
        {salvoAgora && !contexto.verificacao.pronto && (
          <span className="text-[13px] text-amber">Salvo, mas ainda há itens pendentes.</span>
        )}
        {alterado && <span className="text-xs text-ink-3">Alterações ainda não salvas.</span>}
      </div>
      {erro && (
        <p role="alert" className="rounded-md bg-red-soft px-3.5 py-2.5 text-[13px] text-red">
          {erro}
        </p>
      )}

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[15px] font-semibold">Neste computador</h2>
          <Link href="/instalacao" className="text-[13px] font-medium text-link">
            Como instalar o que falta →
          </Link>
        </div>
        <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-surface">
          {ambiente.map((i) => (
            <li key={i.chave} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-3">
              <span className="w-24 text-[13px] font-medium">{i.rotulo}</span>
              <span className="min-w-0 flex-1 font-mono text-xs break-words text-ink-2">{i.detalhe}</span>
              <Pilula tom={i.ok ? "green" : i.opcional ? "neutro" : "red"}>
                {i.ok ? <Check size={12} aria-hidden /> : <X size={12} aria-hidden />}
                {i.ok ? "ok" : i.opcional ? "opcional" : "falta"}
              </Pilula>
            </li>
          ))}
        </ul>
        <p className="text-xs leading-[18px] text-ink-3">
          Isto não é configuração salva: é conferido agora, toda vez que esta tela abre, rodando
          cada programa neste computador (<span className="font-mono">git --version</span>,{" "}
          <span className="font-mono">python3 --version</span>,{" "}
          <span className="font-mono">python3 -c &quot;import openpyxl&quot;</span> e{" "}
          <span className="font-mono">claude --version</span>). “ok” quer dizer que o programa
          respondeu. O ozoStation usa o git para ler seus commits (só leitura), o Python para
          preencher a planilha e o Claude Code para o assistente.
        </p>
      </section>
    </div>
  );
}

function Estado({ item }: { item: ItemVerificado }) {
  return (
    <p
      className={`flex items-start gap-1.5 text-xs font-medium ${item.ok ? "text-green" : "text-red"}`}
    >
      {item.ok ? (
        <Check size={13} className="mt-px shrink-0" aria-hidden />
      ) : (
        <X size={13} className="mt-px shrink-0" aria-hidden />
      )}
      {item.detalhe}
    </p>
  );
}

/** "Achei isto neste computador": só entra no campo se a pessoa clicar em Usar. */
export function Sugestao({ valor, aoUsar }: { valor?: string; aoUsar: (valor: string) => void }) {
  if (!valor) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-2">
      <span>
        Sugestão: <span className="font-mono break-all">{valor}</span>
      </span>
      <button
        type="button"
        onClick={() => aoUsar(valor)}
        className="rounded-md border border-border bg-surface px-2 py-0.5 font-medium text-ink hover:border-ink-3"
      >
        Usar
      </button>
    </p>
  );
}
