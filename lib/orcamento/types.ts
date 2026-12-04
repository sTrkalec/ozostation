// Tipos compartilhados entre o servidor (lib/orcamento) e as telas.
// Este arquivo não importa nada de Node: pode ser usado em Client Component.

import type { Plataforma } from "../plataforma-tipos.ts";

export type Tipo = "java" | "javascript";

export const TIPOS: Tipo[] = ["java", "javascript"];

/** O que a pessoa define em Configurações (salvo em .dados/config.json). */
export type Config = {
  /** Pasta que contém os repositórios (um por subpasta). */
  pastaProjetos: string;
  /** O arquivo modelo .xlsx, OU uma pasta: aí vale o "FFSW-006 ... OF XXXXXX.xlsx" mais recente. */
  modelo: string;
  /** Pasta onde a planilha gerada é gravada. */
  pastaSaida: string;
  /** Texto usado em `git log --author=`: chave, nome ou email dos commits. */
  autor: string;
  /**
   * Perfil: os itens do catálogo que todo orçamento novo já traz. Um dev usa
   * as 3 linhas de time ágil; quem é de UX escolhe outros (ou nenhum).
   */
  linhasPadrao: LinhaPadrao[];
  /** true = o orçamento conta arquivos criados/alterados nos commits (perfil dev). */
  contaCommits: boolean;
};

export type LinhaPadrao = { codigo: string; qtd: number };

/** As linhas que o script original sempre gerava: o padrão do perfil desenvolvedor. */
export const LINHAS_DEV: LinhaPadrao[] = [
  { codigo: "5.32.1", qtd: 2 },
  { codigo: "5.32.2", qtd: 2 },
  { codigo: "5.32.3", qtd: 2 },
];

/** Um item do catálogo de serviços (uma linha da aba "Dados" do modelo). */
export type ItemCatalogo = {
  codigo: string;
  disciplina: string;
  atividade: string;
  plataforma: string;
  descricao: string;
  unidade: string;
  ustibb: string;
  /** "Descrição - Repositório": o que a atividade inclui e o entregável. */
  detalhe: string;
};

/** Um item escolhido à mão (ou pelo perfil, ou pelo chat) num orçamento. */
export type ItemOrcamento = {
  id: string;
  codigo: string;
  qtd: number;
  /** Nome do artefato. Vazio = usa o número da tarefa, como as linhas fixas sempre fizeram. */
  artefato: string;
};

export type ItemVerificado = {
  chave: "pastaProjetos" | "modelo" | "pastaSaida" | "git" | "python" | "openpyxl" | "claude";
  rotulo: string;
  ok: boolean;
  detalhe: string;
  /** true = só habilita um recurso extra (o assistente); não impede gerar a planilha. */
  opcional?: boolean;
};

export type Verificacao = {
  itens: ItemVerificado[];
  /** true = dá para gerar planilha (autor é conferido à parte, só com projeto marcado). */
  pronto: boolean;
};

/** Um projeto escolhido para entrar no orçamento. */
export type EscolhaProjeto = {
  nome: string;
  tipo: Tipo;
  branches: string[];
};

export type ProjetoDisponivel = {
  nome: string;
  /** false = pasta sem .git: aparece na lista, mas não pode ser escolhida. */
  ehGit: boolean;
  tipoSugerido: Tipo | null;
  /** Arquivo que motivou a sugestão (pom.xml, build.gradle, package.json). */
  sugestao: string | null;
  /** Branches locais + as que só existem no remoto (ex.: "origin/feature/x"). */
  branches: string[];
  /** Subconjunto de `branches` que só existe no remoto. */
  remotas: string[];
  atual: string;
};

// --- checklist de V&V (aba VV da planilha) ---

export type RespostaVV = "SIM" | "NAO" | "NA";

export const RESPOSTAS_VV: RespostaVV[] = ["SIM", "NAO", "NA"];
export const NOME_RESPOSTA_VV: Record<RespostaVV, string> = { SIM: "SIM", NAO: "NÃO", NA: "NA" };

/** As 4 respostas e os 4 textos de "Cite a tarefa" (vazio = não preenche). */
export type VV = { respostas: RespostaVV[]; cites: string[] };

/** O padrão de sempre: perguntas 1 a 3 = SIM, pergunta 4 = NÃO. */
export const VV_PADRAO: VV = { respostas: ["SIM", "SIM", "SIM", "NAO"], cites: ["", "", "", ""] };

/** Textos de uma pergunta, lidos do próprio modelo. */
export type PerguntaVV = {
  numero: number;
  pergunta: string;
  /** "Aplicável em OF/Demanda de Construção" etc. */
  aplicavel: string;
  nota: string;
  /** Ex.: Cite a tarefa caso "Não". */
  rotuloCite: string;
};

/** Uma linha que vai ser escrita na aba "Orçamento" da planilha. */
export type LinhaOrcamento = {
  codigo: string;
  /** Descrição real do catálogo do modelo (aba Dados), ou um resumo se o modelo faltar. */
  titulo: string;
  /** Atividade real do catálogo, quando o modelo foi lido. */
  atividade: string | null;
  qtd: number;
  /** Arquivos ("projeto/arquivo#hash") ou, nos itens manuais, o nome do artefato. */
  itens: string[];
  /** true = item escolhido à mão/pelo perfil; false = contado pelos commits. */
  fixa: boolean;
  /** Para itens manuais: o id do ItemOrcamento que gerou a linha. */
  itemId?: string;
  disciplina?: string;
  plataforma?: string;
  unidade?: string;
  /** USTIBB unitário do catálogo, como texto ("20", "0.5"). */
  ustibb?: string;
};

export type Previa = {
  linhas: LinhaOrcamento[];
  arquivos: number;
  /** Projetos marcados que tiveram pelo menos um arquivo contado. */
  projetosComArquivos: number;
  /** Nome do arquivo que será gravado, ou null se falta OF/modelo. */
  arquivoSaida: string | null;
  saidaJaExiste: boolean;
  avisos: string[];
  /** Os itens manuais como estão salvos agora (podem ter sido mudados pelo chat/MCP). */
  itensSalvos: ItemOrcamento[];
};

/** Tudo que a tela do orçamento informa. É também o que fica salvo na sessão. */
export type EntradaOrcamento = {
  /** Mês de referência, "AAAA-MM". */
  mes: string;
  of: string;
  tarefa: string;
  /** Conta commits desta data (AAAA-MM-DD)... */
  desde: string;
  /** ...até esta, inclusive. Vazio = sem limite. */
  ate: string;
  autor: string;
  projetos: EscolhaProjeto[];
  vv: VV;
};

/** Registro de uma planilha gerada. */
export type Geracao = {
  /** Identificador único, derivado do horário: "20261204-153012". */
  id: string;
  nome: string;
  /** ISO 8601. */
  data: string;
  linhas: number;
  arquivos: number;
  /** As linhas escritas, com a lista de arquivos de cada uma. */
  detalhe: LinhaOrcamento[];
  /** Nome da cópia guardada em .dados/planilhas, ou null se a cópia falhou. */
  copia: string | null;
};

/**
 * Uma sessão = um orçamento (normalmente um por mês). Guarda o que foi
 * preenchido e todas as planilhas geradas a partir dela.
 */
export type Sessao = EntradaOrcamento & {
  id: string;
  criadaEm: string;
  atualizadaEm: string;
  /** A mais recente primeiro. */
  geracoes: Geracao[];
  /**
   * Itens do catálogo escolhidos à mão. Ficam fora de EntradaOrcamento porque
   * são salvos por ações próprias (a tela e o chat/MCP podem mexer neles).
   */
  itens: ItemOrcamento[];
};

/** O que a lista de orçamentos mostra de cada sessão. */
export type ResumoSessao = Pick<Sessao, "id" | "mes" | "of" | "tarefa" | "atualizadaEm"> & {
  projetos: number;
  geracoes: number;
  ultimaGeracao: Geracao | null;
};

export type Contexto = {
  sessao: Sessao;
  /** Sistema em que o servidor roda: muda rótulos (Finder x pasta) e o que dá para abrir. */
  plataforma: Plataforma;
  config: Config;
  verificacao: Verificacao;
  /** Caminhos com a pasta pessoal abreviada para "~", só para mostrar. */
  exibir: { pastaProjetos: string; pastaSaida: string; modelo: string; pastaPlanilhas: string };
  /** Nome do arquivo modelo resolvido, ou null. */
  modeloNome: string | null;
  /** Perguntas da aba VV lidas do modelo, ou null se não deu para ler. */
  perguntasVV: PerguntaVV[] | null;
  projetos: ProjetoDisponivel[];
  /** Seleção de projetos do orçamento anterior, para o atalho "marcar a seleção anterior". */
  selecaoAnterior: EscolhaProjeto[];
  /** Projetos marcados com estrela: aparecem primeiro na lista. */
  favoritos: string[];
  /** true = dá para buscar no catálogo (o modelo foi lido). */
  temCatalogo: boolean;
};

/** Palpites para campos vazios; só aparecem como sugestão clicável. */
export type Sugestoes = Partial<Pick<Config, "pastaProjetos" | "modelo" | "pastaSaida" | "autor">>;

export type ContextoConfig = {
  config: Config;
  /** false = nada foi salvo ainda: os campos estão em branco. */
  salva: boolean;
  verificacao: Verificacao;
  /** true = dá para abrir o seletor nativo de pasta/arquivo (só macOS). */
  temSeletor: boolean;
  /** Texto de cada linha padrão, lido do catálogo ("5.32.1" -> descrição). */
  descricoes: Record<string, string>;
  sugestoes: Sugestoes;
};

export type ResultadoFetch = { nome: string; ok: boolean; erro?: string };

export type Resultado<T> = ({ ok: true } & T) | { ok: false; erro: string };

export type Gerado = Geracao & { pastaSaida: string };
