import { execFile } from "node:child_process";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { arquivosVazios, parseGitLog, unicosOrdenados, type ArquivosPorLinguagem } from "./parse";
import type { EscolhaProjeto, ProjetoDisponivel, ResultadoFetch, Tipo } from "./types";

const exec = promisify(execFile);

// execFile (e não exec): os argumentos vão direto para o git, sem passar por
// um shell. Nada do que vem da tela é interpretado como comando.
async function git(pasta: string, projeto: string, args: string[]): Promise<string> {
  const { stdout } = await exec("git", ["-C", path.join(pasta, projeto), ...args], {
    maxBuffer: 64 * 1024 * 1024,
  });
  return stdout;
}

const SUGESTOES: [string, Tipo][] = [
  ["pom.xml", "java"],
  ["build.gradle", "java"],
  ["package.json", "javascript"],
];

/** Lista as subpastas da pasta de projetos, com branches e palpite de linguagem. */
export async function listarProjetos(pasta: string): Promise<ProjetoDisponivel[]> {
  const entradas = await readdir(pasta, { withFileTypes: true }).catch(() => []);
  const pastas = entradas.filter((e) => e.isDirectory() && !e.name.startsWith("."));

  const projetos = await Promise.all(
    pastas.map(async (e): Promise<ProjetoDisponivel> => {
      const tem = (arquivo: string) =>
        stat(path.join(pasta, e.name, arquivo))
          .then(() => true)
          .catch(() => false);
      const [ehGit, ...marcas] = await Promise.all([tem(".git"), ...SUGESTOES.map(([a]) => tem(a))]);
      const achada = SUGESTOES.find((_, i) => marcas[i]);
      const base = {
        nome: e.name,
        tipoSugerido: achada?.[1] ?? null,
        sugestao: achada?.[0] ?? null,
      };
      const vazio = { ...base, ehGit: false, branches: [], remotas: [], atual: "" };
      if (!ehGit) return vazio;
      try {
        const linhas = (ref: string) =>
          git(pasta, e.name, ["for-each-ref", "--format=%(refname:short)", ref]).then((s) =>
            s.split("\n").map((b) => b.trim()).filter(Boolean),
          );
        const [locais, todasRemotas, atual] = await Promise.all([
          linhas("refs/heads"),
          linhas("refs/remotes"),
          git(pasta, e.name, ["rev-parse", "--abbrev-ref", "HEAD"]),
        ]);
        // Do remoto entram só as branches que NÃO existem localmente
        // ("origin/feature/x" sem um "feature/x" local): é o que o botão de
        // atualizar traz de novo. "origin/HEAD" e o nome solto do remoto são atalhos.
        const remotas = todasRemotas.filter((r) => {
          const semRemoto = r.slice(r.indexOf("/") + 1);
          return r.includes("/") && semRemoto !== "HEAD" && !locais.includes(semRemoto);
        });
        return { ...base, ehGit: true, branches: [...locais, ...remotas], remotas, atual: atual.trim() };
      } catch {
        // Repositório recém-criado, sem nenhum commit: não tem o que contar.
        return vazio;
      }
    }),
  );
  return projetos.sort((a, b) => a.nome.localeCompare(b.nome));
}

/**
 * Para cada projeto/branch escolhido, lê o histórico (git log só LÊ: não faz
 * checkout nem muda nada no repositório) e separa arquivos criados (A) de
 * alterados (M) do autor, desde a data, somando por linguagem.
 *
 * `disponiveis` é a listagem real da pasta: nome de projeto ou de branch que
 * não estiver nela é recusado, então nada digitado na tela chega ao git.
 */
export async function coletarArquivos(
  pasta: string,
  disponiveis: ProjetoDisponivel[],
  escolhas: EscolhaProjeto[],
  desde: string,
  ate: string,
  autor: string,
): Promise<{
  total: ArquivosPorLinguagem;
  projetosComArquivos: string[];
  /** Projeto -> branches realmente conferidas (as marcadas que existem, ou a atual). */
  branchesConferidas: Record<string, string[]>;
}> {
  const total = arquivosVazios();
  const projetosComArquivos: string[] = [];
  const branchesConferidas: Record<string, string[]> = {};

  await Promise.all(
    escolhas.map(async (escolha) => {
      const projeto = disponiveis.find((p) => p.nome === escolha.nome && p.ehGit);
      if (!projeto) throw new Error(`"${escolha.nome}" não é um repositório git na pasta de projetos.`);
      // Branch que sumiu desde a última vez é ignorada; sem nenhuma, usa a atual.
      const validas = escolha.branches.filter((b) => projeto.branches.includes(b));
      const branches = validas.length > 0 ? validas : [projeto.atual];
      branchesConferidas[escolha.nome] = branches;

      let achou = false;
      for (const branch of branches) {
        const saida = await git(pasta, escolha.nome, [
          "log",
          branch,
          `--author=${autor}`,
          // Com hora: "--since=2026-12-01" sozinho o git lê como "dia 1 na hora
          // em que o comando rodou" e perde commits do começo do dia 1.
          `--since=${desde} 00:00:00`,
          // Fim do período: sem isso, o orçamento de um mês passado contaria
          // também os commits feitos depois dele.
          ...(ate ? [`--until=${ate} 23:59:59`] : []),
          "--diff-filter=AM",
          "--pretty=format:commit: #%H",
          "--name-status",
          "--",
        ]);
        const { criacao, alteracao } = parseGitLog(saida, escolha.nome);
        total[escolha.tipo].criacao.push(...criacao);
        total[escolha.tipo].alteracao.push(...alteracao);
        if (criacao.length + alteracao.length > 0) achou = true;
      }
      if (achou) projetosComArquivos.push(escolha.nome);
    }),
  );

  for (const tipo of ["javascript", "java"] as const) {
    total[tipo].criacao = unicosOrdenados(total[tipo].criacao);
    total[tipo].alteracao = unicosOrdenados(total[tipo].alteracao);
  }
  return { total, projetosComArquivos, branchesConferidas };
}

/**
 * `git fetch --all` em cada repositório: baixa do remoto as branches e commits
 * novos. É a ÚNICA operação de git do ozoStation que escreve no repositório, e
 * só mexe nas referências do remoto (refs/remotes): não troca de branch, não
 * altera arquivos nem branches locais. Roda só quando a pessoa clica.
 */
export async function buscarAtualizacoes(pasta: string): Promise<ResultadoFetch[]> {
  const projetos = (await listarProjetos(pasta)).filter((p) => p.ehGit);
  const resultados: ResultadoFetch[] = [];
  const fila = [...projetos];

  async function trabalhador() {
    for (let p = fila.shift(); p; p = fila.shift()) {
      try {
        await exec("git", ["-C", path.join(pasta, p.nome), "fetch", "--all", "--quiet"], {
          timeout: 90_000,
          // Sem terminal para digitar senha: se o remoto pedir credencial, falha
          // na hora em vez de ficar esperando para sempre.
          env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
        });
        resultados.push({ nome: p.nome, ok: true });
      } catch (erro) {
        const e = erro as { stderr?: string; killed?: boolean; message: string };
        const motivo = e.killed
          ? "demorou mais de 90 s (sem rede ou VPN?)"
          : (e.stderr?.trim().split("\n").pop() ?? e.message).slice(0, 200);
        resultados.push({ nome: p.nome, ok: false, erro: motivo });
      }
    }
  }
  // 4 por vez: rápido sem abrir dezenas de conexões ao mesmo tempo.
  await Promise.all(Array.from({ length: 4 }, trabalhador));
  return resultados.sort((a, b) => a.nome.localeCompare(b.nome));
}
