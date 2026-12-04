import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { plataforma } from "../plataforma";
import { LINHAS_DEV } from "./types";
import type { Config, ItemVerificado, LinhaPadrao, Sugestoes, Verificacao } from "./types";

const exec = promisify(execFile);
const home = os.homedir();

/** Pasta do estado local (fora do git). Trocável para teste com OZOSTATION_DADOS. */
export const pastaDados = process.env.OZOSTATION_DADOS ?? path.join(process.cwd(), ".dados");
const arquivoConfig = path.join(pastaDados, "config.json");

/** O gerador de planilha mora dentro do projeto (ADR 0002). */
export const scriptPython = path.join(process.cwd(), "python", "gerar_orcamento.py");
/**
 * Qual Python usar: o do ambiente isolado do projeto (.venv, criado no guia de
 * instalação) quando existe; senão o `python3` do sistema.
 */
// No Windows o ambiente isolado guarda o executável em .venv\Scripts e o
// comando do sistema se chama "python"; no macOS/Linux é .venv/bin e "python3".
const pythonDoVenv =
  plataforma === "windows"
    ? path.join(process.cwd(), ".venv", "Scripts", "python.exe")
    : path.join(process.cwd(), ".venv", "bin", "python3");
export const python =
  process.env.OZOSTATION_PYTHON ??
  (existsSync(pythonDoVenv) ? pythonDoVenv : plataforma === "windows" ? "python" : "python3");

/** O Claude Code instalado na máquina: é ele que responde no assistente do orçamento. */
export const comandoClaude = process.env.OZOSTATION_CLAUDE ?? "claude";


export const TEMPLATE_REGEX = /^FFSW-006.*OF XXXXXX\.xlsx$/;

export const existe = (caminho: string) =>
  stat(caminho)
    .then(() => true)
    .catch(() => false);

const ehPasta = (caminho: string) =>
  stat(caminho)
    .then((s) => s.isDirectory())
    .catch(() => false);

/** "/Users/fulano/Projects" -> "~/Projects", só para mostrar na tela. */
export function abreviar(caminho: string): string {
  return caminho === home || caminho.startsWith(home + path.sep)
    ? "~" + caminho.slice(home.length)
    : caminho;
}

/** Aceita "~/..." digitado na tela e devolve caminho absoluto normalizado. */
export function expandir(caminho: string): string {
  const limpo = caminho.trim();
  if (limpo === "~") return home;
  if (limpo.startsWith("~/") || limpo.startsWith("~\\")) return path.join(home, limpo.slice(2));
  return limpo ? path.resolve(limpo) : "";
}

async function lerTexto(caminho: string): Promise<string> {
  try {
    return await readFile(caminho, "utf8");
  } catch {
    return "";
  }
}

async function gitConfigGlobal(chave: string): Promise<string> {
  try {
    const { stdout } = await exec("git", ["config", "--global", chave]);
    return stdout.trim();
  } catch {
    return "";
  }
}

/** Palpites para quem ainda não salvou nada: as pastas mais comuns e o autor do git. */
/**
 * Sem nada salvo, tudo começa em branco: pastas, modelo e autor ficam vazios até
 * a pessoa escolher. Nada é preenchido "por baixo dos panos". Só o perfil tem
 * ponto de partida (as 3 linhas de time ágil, contando commits).
 */
function configPadrao(): Config {
  return {
    pastaProjetos: "",
    modelo: "",
    pastaSaida: "",
    autor: "",
    linhasPadrao: LINHAS_DEV,
    contaCommits: true,
  };
}

/**
 * Sugestões para os campos vazios: só o que de fato existe neste computador
 * (as pastas comuns do macOS e o email do git). A tela mostra como sugestão e a
 * pessoa aceita com um clique; nada entra na configuração sozinho.
 */
export async function sugerirConfig(): Promise<Sugestoes> {
  const projetos = path.join(home, "Projects");
  const downloads = path.join(home, "Downloads");
  const [temProjetos, modelo, temDownloads, email] = await Promise.all([
    readdir(projetos, { withFileTypes: true })
      .then((e) => e.some((x) => x.isDirectory() && !x.name.startsWith(".")))
      .catch(() => false),
    resolverModelo(downloads),
    ehPasta(downloads),
    gitConfigGlobal("user.email"),
  ]);
  return {
    ...(temProjetos ? { pastaProjetos: projetos } : {}),
    ...(modelo ? { modelo } : {}),
    ...(temDownloads ? { pastaSaida: downloads } : {}),
    ...(email ? { autor: email } : {}),
  };
}

const CODIGO_REGEX = /^\d+(\.\d+){1,3}$/;

/** Mantém só linhas com código no formato do catálogo ("5.32.1") e quantidade válida. */
export function limparLinhas(linhas: unknown): LinhaPadrao[] {
  if (!Array.isArray(linhas)) return [];
  return linhas
    .filter(
      (l): l is LinhaPadrao =>
        typeof l?.codigo === "string" && CODIGO_REGEX.test(l.codigo) && Number.isFinite(l?.qtd),
    )
    .map((l) => ({ codigo: l.codigo, qtd: Math.min(9999, Math.max(1, Math.round(l.qtd))) }))
    .slice(0, 50);
}

export async function lerConfig(): Promise<{ config: Config; salva: boolean }> {
  const padrao = configPadrao();
  const bruto = await lerTexto(arquivoConfig);
  if (!bruto) return { config: padrao, salva: false };
  try {
    const salvo = JSON.parse(bruto) as Partial<Config>;
    const texto = (v: unknown, reserva: string) => (typeof v === "string" && v ? v : reserva);
    return {
      config: {
        pastaProjetos: texto(salvo.pastaProjetos, ""),
        modelo: texto(salvo.modelo, ""),
        pastaSaida: texto(salvo.pastaSaida, ""),
        autor: typeof salvo.autor === "string" ? salvo.autor : padrao.autor,
        linhasPadrao: Array.isArray(salvo.linhasPadrao)
          ? limparLinhas(salvo.linhasPadrao)
          : padrao.linhasPadrao,
        contaCommits: typeof salvo.contaCommits === "boolean" ? salvo.contaCommits : true,
      },
      salva: true,
    };
  } catch {
    return { config: padrao, salva: false };
  }
}

export async function salvarConfig(config: Config): Promise<Config> {
  const limpa: Config = {
    pastaProjetos: expandir(config.pastaProjetos),
    modelo: expandir(config.modelo),
    pastaSaida: expandir(config.pastaSaida),
    autor: config.autor.trim(),
    linhasPadrao: limparLinhas(config.linhasPadrao),
    contaCommits: config.contaCommits !== false,
  };
  await mkdir(pastaDados, { recursive: true });
  await writeFile(arquivoConfig, JSON.stringify(limpa, null, 2) + "\n", "utf8");
  return limpa;
}

/**
 * O modelo configurado pode ser o arquivo .xlsx em si ou uma pasta. Sendo
 * pasta, vale o "FFSW-006 ... OF XXXXXX.xlsx" modificado por último (a mesma
 * regra do script original).
 */
export async function resolverModelo(modelo: string): Promise<string | null> {
  if (!modelo) return null;
  if (!(await ehPasta(modelo))) {
    return modelo.toLowerCase().endsWith(".xlsx") && (await existe(modelo)) ? modelo : null;
  }
  const nomes = await readdir(modelo).catch(() => [] as string[]);
  const candidatos = await Promise.all(
    nomes
      .filter((n) => TEMPLATE_REGEX.test(n))
      .map(async (nome) => {
        const caminho = path.join(modelo, nome);
        return { caminho, mtime: (await stat(caminho)).mtimeMs };
      }),
  );
  return candidatos.sort((a, b) => b.mtime - a.mtime)[0]?.caminho ?? null;
}

async function roda(comando: string, args: string[]): Promise<string | null> {
  try {
    const { stdout, stderr } = await exec(comando, args);
    return (stdout || stderr).trim();
  } catch {
    return null;
  }
}

/** Confere cada coisa de que o orçamento precisa e diz, em português, o que falta. */
export async function verificar(config: Config): Promise<Verificacao> {
  const [pastas, modelo, saidaOk, git, py, openpyxl, claude] = await Promise.all([
    readdir(config.pastaProjetos, { withFileTypes: true }).catch(() => null),
    resolverModelo(config.modelo),
    ehPasta(config.pastaSaida),
    roda("git", ["--version"]),
    roda(python, ["--version"]),
    roda(python, ["-c", "import openpyxl; print(openpyxl.__version__)"]),
    roda(comandoClaude, ["--version"]),
  ]);

  const nPastas = pastas?.filter((e) => e.isDirectory() && !e.name.startsWith(".")).length ?? 0;
  const itens: ItemVerificado[] = [
    {
      chave: "pastaProjetos",
      rotulo: "Pasta dos projetos",
      ok: nPastas > 0,
      detalhe: !config.pastaProjetos
        ? "Ainda não escolhida."
        : !pastas
        ? `A pasta ${abreviar(config.pastaProjetos)} não existe.`
        : nPastas === 0
          ? `Nenhuma subpasta em ${abreviar(config.pastaProjetos)}.`
          : `${nPastas} pasta${nPastas > 1 ? "s" : ""} em ${abreviar(config.pastaProjetos)}`,
    },
    {
      chave: "modelo",
      rotulo: "Modelo da planilha",
      ok: Boolean(modelo),
      detalhe: modelo
        ? path.basename(modelo)
        : !config.modelo
        ? "Ainda não escolhido."
        : (await ehPasta(config.modelo))
          ? `Nenhum "FFSW-006 ... OF XXXXXX.xlsx" em ${abreviar(config.modelo)}.`
          : `Não achei um arquivo .xlsx em ${abreviar(config.modelo)}.`,
    },
    {
      chave: "pastaSaida",
      rotulo: "Pasta de saída",
      ok: saidaOk,
      detalhe: saidaOk
        ? abreviar(config.pastaSaida)
        : !config.pastaSaida
          ? "Ainda não escolhida."
          : `A pasta ${abreviar(config.pastaSaida)} não existe.`,
    },
    {
      chave: "git",
      rotulo: "git",
      ok: Boolean(git),
      detalhe: git ?? "git não encontrado. A página Instalação mostra como instalar.",
    },
    {
      chave: "python",
      rotulo: "Python 3",
      ok: Boolean(py),
      detalhe: py ?? "Python 3 não encontrado. A página Instalação mostra como instalar.",
    },
    {
      chave: "openpyxl",
      rotulo: "openpyxl",
      ok: Boolean(openpyxl),
      detalhe: openpyxl
        ? `openpyxl ${openpyxl}`
        : "Falta a biblioteca openpyxl. A página Instalação mostra os comandos.",
    },
    {
      chave: "claude",
      rotulo: "Claude Code",
      ok: Boolean(claude),
      opcional: true,
      detalhe: claude
        ? `${claude}: instalado. Se o login está feito, só dá para saber na primeira pergunta ao assistente.`
        : "Não encontrado. Opcional: só o assistente (chat) do orçamento precisa dele.",
    },
  ];
  return { itens, pronto: itens.every((i) => i.ok || i.opcional) };
}

/** true = este sistema tem um seletor nativo de pasta/arquivo que sabemos abrir. */
export const temSeletorNativo = plataforma !== "linux";

/**
 * No WSL dá para chamar programas do Windows (powershell.exe, explorer.exe),
 * mas os caminhos são diferentes dos dois lados: "C:\\Users\\x" no Windows é
 * "/mnt/c/Users/x" no WSL. O comando `wslpath` faz a conversão.
 */
export async function caminhoWsl(caminho: string, para: "linux" | "windows"): Promise<string> {
  const { stdout } = await exec("wslpath", [para === "linux" ? "-u" : "-w", caminho]);
  return stdout.trim();
}

// Janela de escolha do Windows, via PowerShell (Windows Forms). O formulário
// "TopMost" serve só para a janela abrir na frente do navegador.
const SELETOR_WINDOWS = {
  pasta: `
Add-Type -AssemblyName System.Windows.Forms
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$dono = New-Object System.Windows.Forms.Form -Property @{ TopMost = $true }
$janela = New-Object System.Windows.Forms.FolderBrowserDialog
$janela.Description = "ozoStation: escolha a pasta"
if ($janela.ShowDialog($dono) -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $janela.SelectedPath }`,
  arquivo: `
Add-Type -AssemblyName System.Windows.Forms
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$dono = New-Object System.Windows.Forms.Form -Property @{ TopMost = $true }
$janela = New-Object System.Windows.Forms.OpenFileDialog
$janela.Title = "ozoStation: escolha o modelo da planilha (.xlsx)"
$janela.Filter = "Planilha do Excel (*.xlsx)|*.xlsx"
if ($janela.ShowDialog($dono) -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $janela.FileName }`,
};

/**
 * Abre o seletor nativo do sistema e devolve o caminho escolhido (null =
 * cancelou). O navegador não entrega o caminho real de uma pasta; quem pode
 * perguntar ao sistema é este servidor local: `osascript` no macOS, PowerShell
 * no Windows e também no WSL (que chama o PowerShell do Windows e converte o
 * caminho). Em Linux puro não há seletor: a pessoa digita o caminho.
 */
export async function escolherNoSistema(tipo: "pasta" | "arquivo"): Promise<string | null> {
  let caminho: string;
  if (plataforma === "windows" || plataforma === "wsl") {
    try {
      const { stdout } = await exec(
        "powershell.exe",
        ["-NoProfile", "-STA", "-Command", SELETOR_WINDOWS[tipo]],
        // No WSL o PowerShell é iniciado a partir de uma pasta do Windows:
        // ele reclama quando a pasta atual é um caminho do Linux.
        { windowsHide: true, ...(plataforma === "wsl" && existsSync("/mnt/c") ? { cwd: "/mnt/c" } : {}) },
      );
      caminho = stdout.trim();
      // A janela devolve um caminho do Windows; o ozoStation, no WSL, usa o do Linux.
      if (caminho && plataforma === "wsl") caminho = await caminhoWsl(caminho, "linux");
    } catch {
      throw new Error("Não consegui abrir o seletor. Digite ou cole o caminho no campo.");
    }
    if (!caminho) return null; // fechou a janela sem escolher
  } else if (plataforma === "mac") {
    const pergunta =
      tipo === "pasta"
        ? 'choose folder with prompt "ozoStation: escolha a pasta"'
        : // Sem "of type": o filtro por extensão deixava todos os arquivos
          // desabilitados no seletor. A extensão é conferida depois, aqui.
          'choose file with prompt "ozoStation: escolha o modelo da planilha (.xlsx)"';
    try {
      const { stdout } = await exec("osascript", ["-e", "activate", "-e", `POSIX path of (${pergunta})`]);
      caminho = stdout.trim();
    } catch (erro) {
      if (String((erro as { stderr?: string }).stderr).includes("-128")) return null; // cancelou
      throw new Error("Não consegui abrir o seletor. Digite ou cole o caminho no campo.");
    }
  } else {
    throw new Error("Neste sistema não há seletor: digite ou cole o caminho no campo.");
  }
  if (tipo === "arquivo" && !caminho.toLowerCase().endsWith(".xlsx")) {
    throw new Error(`"${path.basename(caminho)}" não é um arquivo .xlsx. Escolha o modelo da planilha.`);
  }
  return caminho.length > 3 ? caminho.replace(/[\\/]$/, "") : caminho || null;
}
