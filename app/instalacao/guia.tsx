"use client";

import { Check, ClipboardCopy, RefreshCw, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Pilula } from "@/components/topbar";
import { NOME_PLATAFORMA, type Plataforma } from "@/lib/plataforma-tipos";
import type { ItemVerificado } from "@/lib/orcamento/types";
import { acaoVerificarAmbiente, type Ambiente } from "./actions";

/** Um comando para colar no Terminal, com botão de copiar. */
function Comando({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1500);
    } catch {
      // sem permissão de área de transferência: a pessoa seleciona e copia à mão
    }
  }
  return (
    <div className="flex items-start gap-2 rounded-md border border-border bg-bg px-3 py-2">
      <code className="min-w-0 flex-1 font-mono text-[12.5px] leading-5 break-all">{texto}</code>
      <button
        type="button"
        onClick={copiar}
        className="flex shrink-0 items-center gap-1 rounded-md border border-border bg-surface px-2 py-0.5 text-xs font-medium hover:border-ink-3"
      >
        {copiado ? <Check size={12} aria-hidden /> : <ClipboardCopy size={12} aria-hidden />}
        {copiado ? "Copiado" : "Copiar"}
      </button>
    </div>
  );
}

function Passo({
  numero,
  titulo,
  item,
  paraQue,
  children,
}: {
  numero: number;
  titulo: string;
  item?: ItemVerificado;
  paraQue: string;
  children: React.ReactNode;
}) {
  const ok = item?.ok ?? false;
  // Passo já resolvido fica fechado; o que falta abre sozinho.
  const [aberto, setAberto] = useState(!ok);
  return (
    <li className="overflow-hidden rounded-md border border-border bg-surface">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto((a) => !a)}
        className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3.5 text-left"
      >
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface-2 font-mono text-xs">
          {numero}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-sm font-semibold">{titulo}</span>
          <span className="text-xs text-ink-3">{paraQue}</span>
        </span>
        <Pilula tom={ok ? "green" : item?.opcional ? "neutro" : "red"}>
          {ok ? <Check size={12} aria-hidden /> : <X size={12} aria-hidden />}
          {ok ? "instalado" : item?.opcional ? "opcional, não instalado" : "falta instalar"}
        </Pilula>
      </button>
      {aberto && (
        <div className="flex flex-col gap-3 border-t border-border px-4 py-4 text-[13px] leading-5">
          {item && (
            <p className={`font-mono text-xs break-words ${ok ? "text-ink-3" : "text-red"}`}>
              Resultado da conferência: {item.detalhe}
            </p>
          )}
          {children}
        </div>
      )}
    </li>
  );
}

type Receita = {
  terminal: string;
  comoAbrir: string;
  /** Limitação conhecida deste sistema, mostrada em destaque. */
  aviso?: string;
  git: { texto: string; comandos: string[]; depois: string };
  python: { texto: string; comandos: string[]; depois: string };
  /** Comandos do ambiente isolado, depois do "cd" para a pasta do projeto. */
  openpyxl: string[];
  /** Algo que precisa existir antes do ambiente isolado (no Ubuntu, o python3-venv). */
  antesDoVenv?: { texto: string; comando: string };
  claude: { texto: string; comandos: string[] };
};

const REABRA = "Depois feche e abra de novo o Terminal e o ozoStation, para ele enxergar o programa.";
const APT = "sudo apt update && sudo apt install -y git python3 python3-venv";
// No Debian/Ubuntu o Python vem sem o módulo que cria ambientes isolados. Sem
// ele, "python3 -m venv" falha dizendo que o ensurepip não está disponível.
const ANTES_DO_VENV = {
  texto:
    "No Ubuntu/Debian o Python vem sem o suporte a ambiente isolado, mesmo já instalado. Se o comando “python3 -m venv” reclamar que o ensurepip ou o venv não está disponível, instale antes:",
  comando: "sudo apt update && sudo apt install -y python3-venv python3-pip",
};

// O que instalar em cada sistema. Só o macOS foi testado de ponta a ponta; os
// outros seguem a documentação de cada ferramenta.
const RECEITAS: Record<Plataforma, Receita> = {
  mac: {
    terminal: "Terminal",
    comoAbrir: "abra pelo Spotlight: ⌘ + espaço, digite “Terminal”",
    git: {
      texto: "No macOS, o git vem nas Ferramentas de Linha de Comando da Apple:",
      comandos: ["xcode-select --install"],
      depois:
        "Abre uma janela pedindo para instalar. Aceite e espere terminar (alguns minutos). Se responder que já está instalado, este passo está pronto.",
    },
    python: {
      texto:
        "Vem junto com o git no comando do passo 1. Se o passo 1 está instalado e este não, baixe o instalador em",
      comandos: [],
      depois: REABRA,
    },
    openpyxl: ["python3 -m venv .venv", ".venv/bin/python3 -m pip install openpyxl"],
    claude: {
      texto: "Com o Node.js que já está neste computador (o pacote pede a versão 22 ou mais nova):",
      comandos: ["npm install -g @anthropic-ai/claude-code@latest --registry=https://registry.npmjs.org/"],
    },
  },
  windows: {
    terminal: "PowerShell",
    comoAbrir: "tecla Windows, digite “PowerShell” e abra",
    aviso:
      "O ozoStation foi desenvolvido e testado no macOS. No Windows ele deve funcionar, mas ainda não foi testado: se algo falhar, anote a mensagem.",
    git: {
      texto: "Instale o Git para Windows pelo winget, que já vem no Windows 10 e 11:",
      comandos: ["winget install --id Git.Git -e"],
      depois: `Se o winget não existir, baixe o instalador em git-scm.com. ${REABRA}`,
    },
    python: {
      texto:
        "Baixe o instalador do Python 3 e, na primeira tela, marque “Add python.exe to PATH” antes de instalar:",
      comandos: [],
      depois: `Sem essa opção marcada, o Windows não acha o comando python. ${REABRA}`,
    },
    openpyxl: ["python -m venv .venv", ".venv\\Scripts\\python.exe -m pip install openpyxl"],
    claude: {
      texto:
        "No Windows instale pelo winget (e não pelo npm: o ozo precisa do programa claude.exe, que o npm não cria):",
      comandos: ["winget install Anthropic.ClaudeCode"],
    },
  },
  linux: {
    terminal: "terminal",
    comoAbrir: "o aplicativo de terminal da sua distribuição",
    aviso:
      "O ozoStation foi desenvolvido e testado no macOS. No Linux ele deve funcionar, mas ainda não foi testado. Não há botão de escolher pasta: você digita os caminhos em Configurações.",
    git: {
      texto: "Em Debian/Ubuntu, um comando instala o git, o Python e o suporte a ambiente isolado:",
      comandos: [APT],
      depois: "Em outras distribuições, use o gerenciador de pacotes dela (dnf, pacman…).",
    },
    python: {
      texto: "Já vem no comando do passo 1. Outra opção é o instalador em",
      comandos: [],
      depois: REABRA,
    },
    openpyxl: ["python3 -m venv .venv", ".venv/bin/python3 -m pip install openpyxl"],
    antesDoVenv: ANTES_DO_VENV,
    claude: {
      texto: "Com o Node.js que já está neste computador (o pacote pede a versão 22 ou mais nova):",
      comandos: ["npm install -g @anthropic-ai/claude-code@latest --registry=https://registry.npmjs.org/"],
    },
  },
  wsl: {
    terminal: "terminal do WSL",
    comoAbrir: "o mesmo em que você iniciou o ozoStation",
    aviso:
      "Você está no WSL (Linux dentro do Windows). O ozoStation foi desenvolvido no macOS e aqui ainda está em teste. Os botões de escolher pasta e de abrir a planilha chamam o Windows e convertem o caminho (pastas do Windows ficam em /mnt/c/…); se algum não abrir, cole o caminho no campo.",
    git: {
      texto: "Um comando instala o git, o Python e o suporte a ambiente isolado dentro do WSL:",
      comandos: [APT],
      depois: "O git e o Python do Windows não valem aqui: o WSL usa os dele.",
    },
    python: {
      texto: "Já vem no comando do passo 1. Outra opção é o instalador em",
      comandos: [],
      depois: REABRA,
    },
    openpyxl: ["python3 -m venv .venv", ".venv/bin/python3 -m pip install openpyxl"],
    antesDoVenv: ANTES_DO_VENV,
    claude: {
      texto: "Dentro do WSL, com o Node.js que já está nele (o pacote pede a versão 22 ou mais nova):",
      comandos: ["npm install -g @anthropic-ai/claude-code@latest --registry=https://registry.npmjs.org/"],
    },
  },
};

export function GuiaInstalacao({ inicial }: { inicial: Ambiente }) {
  const [ambiente, setAmbiente] = useState(inicial);
  const [verificando, setVerificando] = useState(false);
  // Mudar a chave recria os passos: o que foi resolvido fecha, o que falta abre.
  const [rodada, setRodada] = useState(0);

  async function verificar() {
    setVerificando(true);
    setAmbiente(await acaoVerificarAmbiente());
    setRodada((r) => r + 1);
    setVerificando(false);
  }

  const item = (chave: ItemVerificado["chave"]) => ambiente.itens.find((i) => i.chave === chave);
  const faltam = ambiente.itens.filter((i) => !i.ok && !i.opcional);
  const hora = new Date(ambiente.quando).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const pasta = ambiente.pastaDoProjeto;
  const so = ambiente.plataforma;
  const r = RECEITAS[so];

  return (
    <div className="flex max-w-[760px] flex-col gap-6">
      <div
        className={`flex flex-wrap items-center gap-x-4 gap-y-3 rounded-md px-4 py-3.5 ${
          faltam.length === 0 ? "bg-green-soft" : "bg-amber-soft"
        }`}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className={`text-sm font-semibold ${faltam.length === 0 ? "text-green" : "text-amber"}`}>
            {faltam.length === 0
              ? "Tudo que é obrigatório está instalado."
              : `${faltam.length === 1 ? "Falta 1 coisa" : `Faltam ${faltam.length} coisas`} para gerar planilhas: ${faltam.map((i) => i.rotulo).join(", ")}.`}
          </p>
          <p className="text-xs text-ink-2" aria-live="polite">
            Conferido às {hora}, rodando cada programa neste computador. Instalou algo? Clique em
            verificar.
          </p>
        </div>
        <button
          type="button"
          onClick={verificar}
          disabled={verificando}
          className="flex items-center gap-2 rounded-md bg-blue px-3.5 py-2 text-[13px] font-semibold text-on-primary disabled:opacity-60"
        >
          <RefreshCw size={14} className={verificando ? "animate-spin" : ""} aria-hidden />
          {verificando ? "Verificando…" : "Verificar de novo"}
        </button>
      </div>

      <p className="text-[13px] leading-5 text-ink-2">
        Sistema detectado: <strong className="font-semibold text-ink">{NOME_PLATAFORMA[so]}</strong>.
        Os comandos abaixo são os deste sistema, para colar no{" "}
        <strong className="font-semibold text-ink">{r.terminal}</strong> ({r.comoAbrir}). O
        ozoStation não instala nada sozinho: quem roda os comandos é você.
      </p>
      {r.aviso && (
        <p className="rounded-md bg-amber-soft px-3.5 py-2.5 text-[13px] leading-5 text-amber">{r.aviso}</p>
      )}

      <ol key={rodada} className="flex flex-col gap-3">
        <Passo
          numero={1}
          titulo="git"
          item={item("git")}
          paraQue="Lê os seus commits para contar os arquivos (só leitura)."
        >
          <p>{r.git.texto}</p>
          {r.git.comandos.map((c) => (
            <Comando key={c} texto={c} />
          ))}
          <p className="text-ink-2">{r.git.depois}</p>
        </Passo>

        <Passo
          numero={2}
          titulo="Python 3"
          item={item("python")}
          paraQue="É quem preenche a planilha .xlsx."
        >
          <p>
            {r.python.texto}{" "}
            <a href="https://www.python.org/downloads/" target="_blank" rel="noreferrer" className="font-medium text-link">
              python.org/downloads
            </a>
            .
          </p>
          {r.python.comandos.map((c) => (
            <Comando key={c} texto={c} />
          ))}
          <p className="text-ink-2">{r.python.depois}</p>
        </Passo>

        <Passo
          numero={3}
          titulo="openpyxl"
          item={item("openpyxl")}
          paraQue="Biblioteca que o Python usa para ler o modelo da planilha."
        >
          <p>
            Instale num ambiente isolado dentro da pasta do ozoStation (a pasta{" "}
            <span className="font-mono">.venv</span>), que o site usa sozinho quando existe. São três
            comandos, um de cada vez:
          </p>
          {r.antesDoVenv && (
            <>
              <p className="rounded-md bg-amber-soft px-3 py-2 text-amber">{r.antesDoVenv.texto}</p>
              <Comando texto={r.antesDoVenv.comando} />
              <p>Depois, os três comandos:</p>
            </>
          )}
          <Comando texto={`cd "${pasta}"`} />
          {r.openpyxl.map((c) => (
            <Comando key={c} texto={c} />
          ))}
          <p className="text-ink-2">
            Precisa do Python (passo 2) e de internet. Se a sua rede usa um repositório interno de
            pacotes, o último comando pode precisar das configurações da empresa. Depois de
            instalar, feche e abra de novo o ozoStation: ele só procura o{" "}
            <span className="font-mono">.venv</span> ao iniciar.
          </p>
        </Passo>

        <Passo
          numero={4}
          titulo="Claude Code"
          item={item("claude")}
          paraQue="Opcional. Só o assistente (ozo) precisa dele; o resto funciona sem."
        >
          <p>
            Você precisa de uma conta do Claude com acesso ao Claude Code. {r.claude.texto}
          </p>
          {r.claude.comandos.map((c) => (
            <Comando key={c} texto={c} />
          ))}
          <p>Depois faça o login, uma vez:</p>
          <Comando texto="claude" />
          <p className="text-ink-2">
            Dentro dele, digite <span className="font-mono">/login</span> e siga as instruções. Há
            outras formas de instalar na{" "}
            <a
              href="https://code.claude.com/docs/en/setup"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-link"
            >
              página oficial
            </a>
            . Aqui “instalado” só quer dizer que o programa existe: o login é conferido na primeira
            pergunta ao ozo.
          </p>
        </Passo>
      </ol>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-5 text-[13px]">
        <span className="text-ink-2">Com tudo instalado, o próximo passo é escolher suas pastas e o modelo:</span>
        <Link href="/configuracoes" className="font-medium text-link">
          Ir para Configurações →
        </Link>
      </div>
    </div>
  );
}
