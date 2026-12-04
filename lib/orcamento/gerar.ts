import { execFile } from "node:child_process";
import { copyFile, mkdir, mkdtemp, rename, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import {
  abreviar,
  escolherNoSistema,
  existe,
  lerConfig,
  python,
  resolverModelo,
  salvarConfig,
  scriptPython,
  caminhoWsl,
  sugerirConfig,
  temSeletorNativo,
  verificar,
} from "./config";
import { plataforma } from "../plataforma";
import { lerEstado, pastaPlanilhas, salvarEstado, type Estado } from "./estado";
import { buscarNoCatalogo, resumirCatalogo } from "./busca";
import { buscarAtualizacoes, coletarArquivos, listarProjetos } from "./git";
import {
  arquivosVazios,
  autorValido,
  dataValida,
  limitesDoMes,
  mesValido,
  montarLinhas,
  nomeDaSaida,
  soDigitos,
  ustibbDaLinha,
  ustibbTotal,
  type Catalogo,
} from "./parse";
import { RESPOSTAS_VV, TIPOS, VV_PADRAO } from "./types";
import type {
  Config,
  Contexto,
  ContextoConfig,
  EntradaOrcamento,
  EscolhaProjeto,
  Geracao,
  Gerado,
  ItemCatalogo,
  ItemOrcamento,
  PerguntaVV,
  Previa,
  ResultadoFetch,
  ResumoSessao,
  Sessao,
} from "./types";

const exec = promisify(execFile);
// O Python escreve e lê em UTF-8 em qualquer sistema. Sem isso, no Windows a
// saída usa a codificação antiga do console e quebra nos acentos do catálogo.
const AMBIENTE_PYTHON = { ...process.env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" };
const d2 = (n: number) => String(n).padStart(2, "0");

/** Identificador derivado do horário local: "20261204-153012". */
function novoId(agora = new Date()): string {
  return (
    `${agora.getFullYear()}${d2(agora.getMonth() + 1)}${d2(agora.getDate())}-` +
    `${d2(agora.getHours())}${d2(agora.getMinutes())}${d2(agora.getSeconds())}`
  );
}

// ---------------------------------------------------------------- configuração

// Nome das 3 linhas de time ágil para quando o modelo ainda não foi apontado
// (computador novo): sem isso a tela de primeiro uso mostraria só os códigos.
const NOME_SEM_CATALOGO: Record<string, string> = {
  "5.32.1": "Participar em ritos de sala ágil",
  "5.32.2": "Realizar refinamento de requisitos (sprint em andamento)",
  "5.32.3": "Realizar refinamento de história(s) (próxima sprint)",
};

/** Texto de cada linha padrão do perfil, para a tela não mostrar só o código. */
async function descricoesDe(config: Config): Promise<Record<string, string>> {
  const catalogo = await lerCatalogo(await resolverModelo(config.modelo));
  return Object.fromEntries(
    config.linhasPadrao.map((l) => [
      l.codigo,
      catalogo?.codigos[l.codigo]?.descricao ?? NOME_SEM_CATALOGO[l.codigo] ?? "",
    ]),
  );
}

export async function carregarContextoConfig(): Promise<ContextoConfig> {
  const { config, salva } = await lerConfig();
  return {
    config,
    salva,
    verificacao: await verificar(config),
    temSeletor: temSeletorNativo,
    descricoes: await descricoesDe(config),
    sugestoes: await sugerirConfig(),
  };
}

export async function gravarConfig(config: Config): Promise<ContextoConfig> {
  for (const chave of ["pastaProjetos", "modelo", "pastaSaida", "autor"] as const) {
    if (typeof config[chave] !== "string" || config[chave].length > 1000) {
      throw new Error("Configuração inválida.");
    }
  }
  if (config.autor.trim() && !autorValido(config.autor.trim())) {
    throw new Error("O autor aceita letras, números, espaço e . @ + - _");
  }
  const salva = await salvarConfig(config);
  return {
    config: salva,
    salva: true,
    verificacao: await verificar(salva),
    temSeletor: temSeletorNativo,
    descricoes: await descricoesDe(salva),
    sugestoes: await sugerirConfig(),
  };
}

export { escolherNoSistema };

// ---------------------------------------------------------------- catálogo do modelo

type CatalogoDoModelo = { codigos: Catalogo; vv: PerguntaVV[]; itens: ItemCatalogo[] };
const cacheCatalogo = new Map<string, CatalogoDoModelo>();

/**
 * Lê do próprio modelo (pelo Python, com --catalogo) os textos reais das
 * linhas (aba Dados) e as perguntas do checklist (aba VV). Fica em cache
 * enquanto o arquivo do modelo não mudar.
 */
async function lerCatalogo(modelo: string | null): Promise<CatalogoDoModelo | null> {
  if (!modelo) return null;
  try {
    const chave = `${modelo}:${(await stat(modelo)).mtimeMs}`;
    const emCache = cacheCatalogo.get(chave);
    if (emCache) return emCache;
    const { stdout } = await exec(python, [scriptPython, "--catalogo", "--template", modelo], {
      maxBuffer: 16 * 1024 * 1024,
      env: AMBIENTE_PYTHON,
    });
    const bruto = JSON.parse(stdout) as {
      vv: (Omit<PerguntaVV, "rotuloCite"> & { rotulo_cite: string })[];
      itens: ItemCatalogo[];
    };
    const catalogo: CatalogoDoModelo = {
      itens: bruto.itens,
      // Código -> item. Se um código se repetir no catálogo, vale o primeiro.
      codigos: Object.fromEntries([...bruto.itens].reverse().map((i) => [i.codigo, i])),
      vv: bruto.vv
        .filter((p) => p.pergunta)
        .map((p) => ({
          numero: p.numero,
          pergunta: p.pergunta,
          aplicavel: p.aplicavel,
          nota: p.nota,
          rotuloCite: p.rotulo_cite,
        })),
    };
    cacheCatalogo.clear();
    cacheCatalogo.set(chave, catalogo);
    return catalogo;
  } catch {
    // Sem Python/openpyxl ou modelo diferente: a tela cai nos textos resumidos.
    return null;
  }
}

// ---------------------------------------------------------------- sessões

const resumir = (s: Sessao): ResumoSessao => ({
  id: s.id,
  mes: s.mes,
  of: s.of,
  tarefa: s.tarefa,
  atualizadaEm: s.atualizadaEm,
  projetos: s.projetos.length,
  geracoes: s.geracoes.length,
  ultimaGeracao: s.geracoes[0] ?? null,
});

export async function carregarSessoes(): Promise<{
  sessoes: ResumoSessao[];
  pronto: boolean;
  /** true = a pessoa ainda não confirmou o perfil (nada salvo em config.json). */
  perfilPendente: boolean;
}> {
  const { config, salva } = await lerConfig();
  const [estado, verificacao] = await Promise.all([lerEstado(), verificar(config)]);
  return { sessoes: estado.sessoes.map(resumir), pronto: verificacao.pronto, perfilPendente: !salva };
}

/**
 * Primeiro uso: grava o perfil escolhido (junto com os palpites de pasta, que a
 * pessoa confere depois em Configurações) e já abre o primeiro orçamento.
 */
export async function definirPerfil(
  perfil: Pick<Config, "linhasPadrao" | "contaCommits" | "autor">,
): Promise<string> {
  const autor = typeof perfil.autor === "string" ? perfil.autor.trim() : "";
  if (autor && !autorValido(autor)) throw new Error("O autor aceita letras, números, espaço e . @ + - _");
  if (perfil.contaCommits && !autor) {
    throw new Error("Informe o autor do git: é por ele que seus commits são encontrados.");
  }
  const { config } = await lerConfig();
  await salvarConfig({
    ...config,
    autor,
    linhasPadrao: perfil.linhasPadrao,
    contaCommits: perfil.contaCommits,
  });
  const criado = await criarSessao(true);
  if (!("id" in criado)) throw new Error("Não consegui abrir o primeiro orçamento.");
  return criado.id;
}

/**
 * Orçamento novo: só o mês (o atual) e o autor vêm preenchidos. OF, tarefa e
 * projetos começam vazios, como a pessoa pediu.
 */
export async function criarSessao(
  mesmoSeJaExistir = false,
): Promise<{ id: string } | { jaExiste: ResumoSessao } | { perfilPendente: true }> {
  const [{ config, salva }, estado] = await Promise.all([lerConfig(), lerEstado()]);
  // Antes do primeiro orçamento a pessoa confirma o perfil: sem isso, ela
  // receberia o padrão sem saber qual é.
  if (!salva) return { perfilPendente: true };
  const agora = new Date();
  const mes = `${agora.getFullYear()}-${d2(agora.getMonth() + 1)}`;
  // O caso comum é gerar a MESMA planilha mais de uma vez no mês (dia 14 e dia
  // 29, com mais commits): isso se faz dentro do orçamento que já existe. Por
  // isso, antes de criar outro do mesmo mês, a tela pergunta.
  const doMes = estado.sessoes.find((s) => s.mes === mes);
  if (doMes && !mesmoSeJaExistir) return { jaExiste: resumir(doMes) };
  const sessao: Sessao = {
    id: `s-${novoId(agora)}`,
    mes,
    of: "",
    tarefa: "",
    ...limitesDoMes(mes),
    autor: config.autor,
    projetos: [],
    vv: VV_PADRAO,
    criadaEm: agora.toISOString(),
    atualizadaEm: agora.toISOString(),
    geracoes: [],
    // Começa com as linhas do perfil configurado (dev: as 3 de time ágil).
    itens: config.linhasPadrao.map((l, i) => ({ id: `i-${novoId(agora)}-${i}`, ...l, artefato: "" })),
  };
  await salvarEstado({ ...estado, sessoes: [sessao, ...estado.sessoes] });
  return { id: sessao.id };
}

/**
 * Manda uma cópia de planilha para a Lixeira do macOS (dá para recuperar).
 * Fora do macOS, ou se a Lixeira não aceitar, apaga o arquivo.
 */
async function descartarCopia(copia: string | null): Promise<void> {
  if (!copia || path.basename(copia) !== copia) return;
  const origem = path.join(pastaPlanilhas, copia);
  if (!(await existe(origem))) return;
  try {
    if (plataforma !== "mac") throw new Error("sem lixeira");
    await rename(origem, path.join(os.homedir(), ".Trash", `ozostation-${copia}`));
  } catch {
    await rm(origem, { force: true });
  }
}

/** Tira uma geração do histórico do orçamento. A planilha da pasta de saída não é tocada. */
export async function excluirGeracao(id: string, geracaoId: string): Promise<Geracao[]> {
  const estado = await lerEstado();
  const sessao = estado.sessoes.find((s) => s.id === id);
  const geracao = sessao?.geracoes.find((g) => g.id === geracaoId);
  if (!sessao || !geracao) throw new Error("Essa geração não está mais no histórico.");
  await descartarCopia(geracao.copia);
  const geracoes = sessao.geracoes.filter((g) => g.id !== geracaoId);
  await salvarEstado({
    ...estado,
    sessoes: estado.sessoes.map((s) => (s.id === id ? { ...s, geracoes } : s)),
  });
  return geracoes;
}

/**
 * Apaga o orçamento inteiro, com o histórico de gerações. As cópias guardadas
 * vão para a Lixeira; as planilhas da pasta de saída não são tocadas.
 */
export async function excluirSessao(id: string): Promise<void> {
  const estado = await lerEstado();
  const sessao = estado.sessoes.find((s) => s.id === id);
  if (!sessao) return;
  for (const g of sessao.geracoes) await descartarCopia(g.copia);
  await salvarEstado({ ...estado, sessoes: estado.sessoes.filter((s) => s.id !== id) });
}

function selecaoAnterior(estado: Estado, menosEsta: string): EscolhaProjeto[] {
  const outra = estado.sessoes.find((s) => s.id !== menosEsta && s.projetos.length > 0);
  return outra?.projetos ?? estado.selecaoLegada;
}

export async function carregarContexto(id: string): Promise<Contexto | null> {
  const [{ config }, estado] = await Promise.all([lerConfig(), lerEstado()]);
  const sessao = estado.sessoes.find((s) => s.id === id);
  if (!sessao) return null;

  const [verificacao, projetos, modelo] = await Promise.all([
    verificar(config),
    listarProjetos(config.pastaProjetos),
    resolverModelo(config.modelo),
  ]);
  const catalogo = await lerCatalogo(modelo);
  const existem = (lista: EscolhaProjeto[]) =>
    lista.filter((e) => projetos.some((p) => p.nome === e.nome && p.ehGit));

  return {
    sessao,
    plataforma,
    config,
    verificacao,
    exibir: {
      pastaProjetos: abreviar(config.pastaProjetos) || "pasta não escolhida",
      pastaSaida: abreviar(config.pastaSaida) || "pasta não escolhida",
      modelo: abreviar(config.modelo) || "não escolhido",
      pastaPlanilhas: abreviar(pastaPlanilhas),
    },
    modeloNome: modelo ? path.basename(modelo) : null,
    perguntasVV: catalogo && catalogo.vv.length === 4 ? catalogo.vv : null,
    projetos,
    selecaoAnterior: existem(selecaoAnterior(estado, id)),
    favoritos: estado.favoritos,
    temCatalogo: Boolean(catalogo && catalogo.itens.length > 0),
  };
}

/** Confere o formato do que veio da tela antes de salvar ou usar em git/Python. */
function validar(entrada: EntradaOrcamento): EntradaOrcamento {
  if (!mesValido(entrada.mes)) throw new Error("Mês inválido.");
  if (!dataValida(entrada.desde)) throw new Error("Data inicial inválida.");
  if (entrada.ate && !dataValida(entrada.ate)) throw new Error("Data final inválida.");
  if (entrada.ate && entrada.ate < entrada.desde) {
    throw new Error("A data final é anterior à data inicial.");
  }
  if (!Array.isArray(entrada.projetos)) throw new Error("Lista de projetos inválida.");
  for (const p of entrada.projetos) {
    if (typeof p.nome !== "string" || !TIPOS.includes(p.tipo) || !Array.isArray(p.branches)) {
      throw new Error("Projeto inválido na seleção.");
    }
  }
  const { respostas, cites } = entrada.vv ?? VV_PADRAO;
  if (
    !Array.isArray(respostas) ||
    respostas.length !== 4 ||
    respostas.some((r) => !RESPOSTAS_VV.includes(r)) ||
    !Array.isArray(cites) ||
    cites.length !== 4 ||
    cites.some((c) => typeof c !== "string" || c.length > 300)
  ) {
    throw new Error("Respostas do V&V inválidas.");
  }
  if (typeof entrada.of !== "string" || typeof entrada.tarefa !== "string") {
    throw new Error("OF ou tarefa inválida.");
  }
  if (entrada.projetos.length > 0 && !autorValido(entrada.autor)) {
    throw new Error("Informe o autor do git (sua chave, nome ou email dos commits).");
  }
  return entrada;
}

/** Guarda na sessão o que está preenchido na tela (rascunho automático). */
async function salvarRascunho(id: string, entrada: EntradaOrcamento): Promise<void> {
  const estado = await lerEstado();
  const atual = estado.sessoes.find((s) => s.id === id);
  if (!atual) throw new Error("Esse orçamento não existe mais.");
  const campos: (keyof EntradaOrcamento)[] = [
    "mes", "of", "tarefa", "desde", "ate", "autor", "projetos", "vv",
  ];
  // Nada mudou: não regrava (e não mexe na ordem da lista).
  if (campos.every((c) => JSON.stringify(atual[c]) === JSON.stringify(entrada[c]))) return;
  const nova: Sessao = { ...atual, ...entrada, atualizadaEm: new Date().toISOString() };
  await salvarEstado({ ...estado, sessoes: [nova, ...estado.sessoes.filter((s) => s.id !== id)] });
}

async function coletar(config: Config, entrada: EntradaOrcamento) {
  if (entrada.projetos.length === 0) {
    return { total: arquivosVazios(), projetosComArquivos: [], branchesConferidas: {} };
  }
  const disponiveis = await listarProjetos(config.pastaProjetos);
  return coletarArquivos(
    config.pastaProjetos,
    disponiveis,
    entrada.projetos,
    entrada.desde,
    entrada.ate,
    entrada.autor,
  );
}

const contarArquivos = (linhas: { fixa: boolean; qtd: number }[]) =>
  linhas.filter((l) => !l.fixa).reduce((n, l) => n + l.qtd, 0);
const dataBr = (d: string) => d.split("-").reverse().join("/");

/** Salva o rascunho e devolve como a planilha ficaria. */
export async function atualizar(id: string, bruta: EntradaOrcamento): Promise<Previa> {
  const entrada = validar(bruta);
  await salvarRascunho(id, entrada);

  return calcularPrevia(id, entrada);
}

/** Como a planilha ficaria com o que está salvo na sessão + a entrada dada. Não grava nada. */
async function calcularPrevia(id: string, entrada: EntradaOrcamento): Promise<Previa> {
  const [{ config }, estado] = await Promise.all([lerConfig(), lerEstado()]);
  const itensSalvos = estado.sessoes.find((s) => s.id === id)?.itens ?? [];
  const [{ total, projetosComArquivos, branchesConferidas }, modelo] = await Promise.all([
    coletar(config, entrada),
    resolverModelo(config.modelo),
  ]);
  const catalogo = await lerCatalogo(modelo);
  // "main, feature/x" ou, se forem muitas, as 4 primeiras + quantas faltam.
  const listarBranches = (projeto: string) => {
    const branches = branchesConferidas[projeto] ?? [];
    const visiveis = branches.slice(0, 4).join(", ");
    const resto = branches.length - 4;
    const rotulo = branches.length === 1 ? "na branch" : `nas ${branches.length} branches conferidas:`;
    return `${rotulo} ${visiveis}${resto > 0 ? ` e mais ${resto}` : ""}`;
  };
  const linhas = montarLinhas(entrada.tarefa, total, catalogo?.codigos ?? null, itensSalvos);
  const foraDoCatalogo = catalogo
    ? itensSalvos.filter((i) => !catalogo.codigos[i.codigo]).map((i) => i.codigo)
    : [];
  const periodo = entrada.ate
    ? `entre ${dataBr(entrada.desde)} e ${dataBr(entrada.ate)}`
    : `desde ${dataBr(entrada.desde)}`;

  const arquivoSaida =
    modelo && soDigitos(entrada.of) ? nomeDaSaida(path.basename(modelo), entrada.of) : null;
  return {
    linhas,
    arquivos: contarArquivos(linhas),
    projetosComArquivos: projetosComArquivos.length,
    arquivoSaida,
    saidaJaExiste: arquivoSaida ? await existe(path.join(config.pastaSaida, arquivoSaida)) : false,
    avisos: [
      ...foraDoCatalogo.map(
        (c) => `O item ${c} não existe no catálogo deste modelo. Remova-o ou a geração vai falhar.`,
      ),
      ...(linhas.length === 0 ? ["O orçamento está sem nenhuma linha. Adicione itens do catálogo."] : []),
      ...entrada.projetos
        .filter((e) => !projetosComArquivos.includes(e.nome))
        .map(
          (e) =>
            `${e.nome}: nenhum commit de "${entrada.autor}" ${periodo} ${listarBranches(e.nome)}. ` +
            "O projeto não vai somar linhas. Se era para ter, confira o autor ou marque outra branch.",
        ),
    ],
    itensSalvos,
  };
}

export async function gerarPlanilha(id: string, bruta: EntradaOrcamento): Promise<Gerado> {
  const entrada = validar(bruta);
  if (!soDigitos(entrada.of)) throw new Error("O número da OF deve ter só dígitos.");
  if (!soDigitos(entrada.tarefa)) throw new Error("O número da tarefa deve ter só dígitos.");
  await salvarRascunho(id, entrada);

  const { config } = await lerConfig();
  const modelo = await resolverModelo(config.modelo);
  if (!modelo) throw new Error("Não achei o modelo da planilha. Confira em Configurações.");
  if (!(await existe(config.pastaSaida))) {
    throw new Error(
      config.pastaSaida
        ? `A pasta de saída ${abreviar(config.pastaSaida)} não existe.`
        : "Escolha a pasta de saída em Configurações.",
    );
  }
  const nome = nomeDaSaida(path.basename(modelo), entrada.of);
  const caminho = path.join(config.pastaSaida, nome);
  const { total } = await coletar(config, entrada);

  const estadoAntes = await lerEstado();
  const itensSalvos = estadoAntes.sessoes.find((x) => x.id === id)?.itens ?? [];
  const catalogo = await lerCatalogo(modelo);
  // As mesmas linhas da prévia: o que a tela mostrou é o que vai para a planilha.
  const linhas = montarLinhas(entrada.tarefa, total, catalogo?.codigos ?? null, itensSalvos);
  if (linhas.length === 0) throw new Error("O orçamento está sem nenhuma linha.");
  const semArtefato = linhas.find((l) => l.itens.length === 0);
  if (semArtefato) throw new Error(`O item ${semArtefato.codigo} está sem nome de artefato.`);

  // O Python recebe a lista de linhas por um arquivo JSON temporário.
  const tmp = await mkdtemp(path.join(os.tmpdir(), "ozostation-orcamento-"));
  try {
    const arquivoLinhas = path.join(tmp, "linhas.json");
    await writeFile(
      arquivoLinhas,
      JSON.stringify(linhas.map((l) => ({ codigo: l.codigo, qtd: l.qtd, itens: l.itens }))),
      "utf8",
    );
    const args = [scriptPython, entrada.of, entrada.tarefa, "--template", modelo, "--saida", caminho];
    args.push("--linhas", arquivoLinhas);
    args.push("--vv", entrada.vv.respostas.join(","), "--vv-cites", JSON.stringify(entrada.vv.cites));
    try {
      await exec(python, args, { maxBuffer: 16 * 1024 * 1024, env: AMBIENTE_PYTHON });
    } catch (erro) {
      const e = erro as { stderr?: string; message: string };
      throw new Error(e.stderr?.trim().split("\n").pop() || e.message);
    }
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
  if (!(await existe(caminho))) {
    throw new Error("O gerador rodou, mas a planilha não apareceu na pasta de saída.");
  }

  const agora = new Date();
  const geracaoId = novoId(agora);

  // Guarda uma cópia: se a planilha da pasta de saída for apagada ou
  // substituída por outra geração, esta continua no histórico.
  let copia: string | null = `${geracaoId}.xlsx`;
  try {
    await mkdir(pastaPlanilhas, { recursive: true });
    await copyFile(caminho, path.join(/*turbopackIgnore: true*/ pastaPlanilhas, copia));
  } catch {
    copia = null;
  }

  const geracao: Geracao = {
    id: geracaoId,
    nome,
    data: agora.toISOString(),
    linhas: linhas.length,
    arquivos: contarArquivos(linhas),
    detalhe: linhas,
    copia,
  };

  const estado = await lerEstado();
  await salvarEstado({
    ...estado,
    sessoes: estado.sessoes.map((s) =>
      s.id === id
        ? { ...s, geracoes: [geracao, ...s.geracoes], atualizadaEm: agora.toISOString() }
        : s,
    ),
  });
  // O autor usado passa a ser o padrão dos próximos orçamentos.
  if (entrada.autor && entrada.autor !== config.autor) {
    await salvarConfig({ ...config, autor: entrada.autor });
  }

  return { ...geracao, pastaSaida: abreviar(config.pastaSaida) };
}

/**
 * Abre (ou mostra no Finder) uma planilha gerada. `origem` diz qual arquivo:
 * o da pasta de saída ou a cópia do histórico. O caminho sai sempre do
 * registro salvo, nunca de um texto vindo da tela.
 */
export async function abrirGeracao(
  geracaoId: string,
  origem: "saida" | "copia",
  modo: "abrir" | "finder",
): Promise<void> {
  const [{ config }, estado] = await Promise.all([lerConfig(), lerEstado()]);
  const geracao = estado.sessoes.flatMap((s) => s.geracoes).find((g) => g.id === geracaoId);
  if (!geracao) throw new Error("Essa planilha não está no histórico.");

  const nome = origem === "copia" ? geracao.copia : geracao.nome;
  if (!nome || path.basename(nome) !== nome) throw new Error("Essa geração não tem cópia guardada.");
  const pasta = origem === "copia" ? pastaPlanilhas : config.pastaSaida;
  const caminho = path.join(pasta, nome);
  if (!(await existe(caminho))) {
    throw new Error(`O arquivo não está mais em ${abreviar(pasta)}.`);
  }
  await abrirNoSistema(caminho, modo, pasta);
}

/**
 * Abre um arquivo com o programa padrão, ou mostra onde ele está. macOS usa
 * `open`; Windows e WSL, o Explorador de Arquivos; Linux, `xdg-open`.
 */
async function abrirNoSistema(caminho: string, modo: "abrir" | "finder", pasta: string): Promise<void> {
  if (plataforma === "mac") {
    await exec("open", modo === "finder" ? ["-R", caminho] : [caminho]);
  } else if (plataforma === "windows") {
    // O explorer.exe devolve código de saída 1 mesmo quando abre: ignoramos o código.
    await exec("explorer.exe", modo === "finder" ? [`/select,${caminho}`] : [caminho]).catch(() => {});
  } else if (plataforma === "linux") {
    await exec("xdg-open", [modo === "finder" ? pasta : caminho]);
  } else {
    // WSL: o Explorador do Windows abre o arquivo, mas precisa do caminho no formato do Windows.
    try {
      const noWindows = await caminhoWsl(caminho, "windows");
      await exec("explorer.exe", modo === "finder" ? [`/select,${noWindows}`] : [noWindows]).catch(() => {});
    } catch {
      throw new Error(`Não consegui abrir pelo Windows. Abra o arquivo manualmente em ${abreviar(pasta)}.`);
    }
  }
}

// ---------------------------------------------------------------- projetos

export async function definirFavorito(nome: string, favorito: boolean): Promise<string[]> {
  if (typeof nome !== "string" || !nome || nome.length > 200) throw new Error("Projeto inválido.");
  const estado = await lerEstado();
  const favoritos = favorito
    ? [...new Set([...estado.favoritos, nome])]
    : estado.favoritos.filter((n) => n !== nome);
  await salvarEstado({ ...estado, favoritos });
  return favoritos;
}

/** Roda `git fetch --all` em todos os repositórios da pasta de projetos. */
export async function atualizarRepositorios(): Promise<ResultadoFetch[]> {
  const { config } = await lerConfig();
  return buscarAtualizacoes(config.pastaProjetos);
}

// ---------------------------------------------------------------- itens e catálogo

async function catalogoAtual(): Promise<CatalogoDoModelo> {
  const { config } = await lerConfig();
  const catalogo = await lerCatalogo(await resolverModelo(config.modelo));
  if (!catalogo) {
    throw new Error("Não consegui ler o catálogo do modelo. Confira o modelo e o Python em Configurações.");
  }
  return catalogo;
}

/** Busca por palavras no catálogo de serviços do modelo (aba Dados). */
export async function buscarItens(consulta: string, limite = 20): Promise<ItemCatalogo[]> {
  if (typeof consulta !== "string" || consulta.length > 300) throw new Error("Busca inválida.");
  return buscarNoCatalogo((await catalogoAtual()).itens, consulta, Math.min(50, Math.max(1, limite)));
}

export async function indiceDoCatalogo() {
  return resumirCatalogo((await catalogoAtual()).itens);
}

export async function itensDaAtividade(atividade: string): Promise<ItemCatalogo[]> {
  const alvo = atividade.trim().toLowerCase();
  return (await catalogoAtual()).itens.filter((i) => i.atividade.trim().toLowerCase() === alvo);
}

async function mudarItens(
  id: string,
  mudanca: (itens: ItemOrcamento[]) => ItemOrcamento[],
): Promise<ItemOrcamento[]> {
  const estado = await lerEstado();
  const sessao = estado.sessoes.find((s) => s.id === id);
  if (!sessao) throw new Error("Esse orçamento não existe mais.");
  const itens = mudanca(sessao.itens).slice(0, 100);
  await salvarEstado({
    ...estado,
    sessoes: estado.sessoes.map((s) =>
      s.id === id ? { ...s, itens, atualizadaEm: new Date().toISOString() } : s,
    ),
  });
  return itens;
}

const qtdValida = (qtd: unknown): qtd is number =>
  typeof qtd === "number" && Number.isInteger(qtd) && qtd >= 1 && qtd <= 9999;
const artefatoValido = (a: unknown): a is string => typeof a === "string" && a.length <= 500;

/** Acrescenta ao orçamento um item do catálogo. O código precisa existir no modelo. */
export async function adicionarItem(
  id: string,
  codigo: string,
  qtd: number,
  artefato: string,
): Promise<ItemOrcamento[]> {
  if (!qtdValida(qtd)) throw new Error("A quantidade deve ser um número inteiro entre 1 e 9999.");
  if (!artefatoValido(artefato)) throw new Error("Nome de artefato inválido.");
  if (!(await catalogoAtual()).codigos[codigo]) {
    throw new Error(`O código ${codigo} não existe no catálogo do modelo.`);
  }
  const item: ItemOrcamento = { id: `i-${novoId()}-${Math.random().toString(36).slice(2, 6)}`, codigo, qtd, artefato: artefato.trim() };
  return mudarItens(id, (itens) => [...itens, item]);
}

export async function alterarItem(
  id: string,
  itemId: string,
  mudanca: { qtd?: number; artefato?: string },
): Promise<ItemOrcamento[]> {
  if (mudanca.qtd !== undefined && !qtdValida(mudanca.qtd)) {
    throw new Error("A quantidade deve ser um número inteiro entre 1 e 9999.");
  }
  if (mudanca.artefato !== undefined && !artefatoValido(mudanca.artefato)) {
    throw new Error("Nome de artefato inválido.");
  }
  return mudarItens(id, (itens) =>
    itens.map((i) =>
      i.id === itemId
        ? { ...i, qtd: mudanca.qtd ?? i.qtd, artefato: mudanca.artefato?.trim() ?? i.artefato }
        : i,
    ),
  );
}

export async function removerItem(id: string, itemId: string): Promise<ItemOrcamento[]> {
  return mudarItens(id, (itens) => itens.filter((i) => i.id !== itemId));
}

/** Os itens como estão salvos agora (a tela consulta para ver o que o chat mudou). */
export async function itensDaSessao(id: string): Promise<ItemOrcamento[] | null> {
  return (await lerEstado()).sessoes.find((s) => s.id === id)?.itens ?? null;
}

/** Um orçamento por inteiro, com a prévia calculada: é o que o chat/MCP enxerga. */
export async function verOrcamento(id: string) {
  const sessao = (await lerEstado()).sessoes.find((s) => s.id === id);
  if (!sessao) throw new Error("Orçamento não encontrado.");
  const { geracoes, ...entrada } = sessao;
  const previa = await calcularPrevia(id, entrada);
  return {
    id: sessao.id,
    mes: sessao.mes,
    of: sessao.of,
    tarefa: sessao.tarefa,
    periodo: { desde: sessao.desde, ate: sessao.ate },
    projetos: sessao.projetos.map((p) => p.nome),
    planilhasGeradas: geracoes.length,
    linhas: previa.linhas.map((l) => ({
      codigo: l.codigo,
      titulo: l.titulo,
      qtd: l.qtd,
      origem: l.fixa ? "item do orçamento" : "contado pelos commits",
      itemId: l.itemId,
      artefatos: l.fixa ? l.itens : `${l.itens.length} arquivos`,
      unidade: l.unidade ?? null,
      ustibbUnitario: l.ustibb ?? null,
      ustibbTotal: ustibbDaLinha(l),
    })),
    ustibbTotalGeral: ustibbTotal(previa.linhas),
    avisos: previa.avisos,
  };
}
