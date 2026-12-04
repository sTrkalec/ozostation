import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pastaDados } from "./config";
import { limitesDoMes } from "./parse";
import { LINHAS_DEV, VV_PADRAO } from "./types";
import type { EscolhaProjeto, Geracao, LinhaOrcamento, Sessao } from "./types";

export type Estado = {
  /** Orçamentos, o mais recentemente mexido primeiro. */
  sessoes: Sessao[];
  favoritos: string[];
  /** Seleção de projetos vinda do formato antigo do arquivo (antes de existirem sessões). */
  selecaoLegada: EscolhaProjeto[];
};

/** Onde ficam as cópias das planilhas geradas. */
export const pastaPlanilhas = path.join(pastaDados, "planilhas");

const arquivoEstado = path.join(pastaDados, "orcamento.json");

async function lerTexto(caminho: string): Promise<string> {
  try {
    return await readFile(caminho, "utf8");
  } catch {
    return "";
  }
}

const itensDev = () => LINHAS_DEV.map((l) => ({ id: `padrao-${l.codigo}`, ...l, artefato: "" }));

/** Formato das versões anteriores do ozoStation: um histórico solto, sem sessões. */
type GeracaoAntiga = Partial<Geracao> & {
  of?: string;
  tarefa?: string;
  desde?: string;
  autor?: string;
  projetos?: EscolhaProjeto[];
};

type ArquivoAntigo = {
  ultimaEscolha?: EscolhaProjeto[];
  historico?: GeracaoAntiga[];
  favoritos?: string[];
};

/** Converte o histórico antigo em sessões: uma por combinação de mês + OF + tarefa. */
function migrar(antigo: ArquivoAntigo): Estado {
  const sessoes = new Map<string, Sessao>();
  for (const g of antigo.historico ?? []) {
    const data = g.data ?? new Date().toISOString();
    const mes = (g.desde || data).slice(0, 7);
    const chave = `${mes}|${g.of ?? ""}|${g.tarefa ?? ""}`;
    const limites = limitesDoMes(mes);
    const sessao: Sessao = sessoes.get(chave) ?? {
      id: `s-${g.id ?? data}`,
      mes,
      of: g.of ?? "",
      tarefa: g.tarefa ?? "",
      desde: g.desde || limites.desde,
      ate: "",
      autor: g.autor ?? "",
      projetos: Array.isArray(g.projetos) ? g.projetos : [],
      vv: VV_PADRAO,
      criadaEm: data,
      atualizadaEm: data,
      geracoes: [],
      itens: itensDev(),
    };
    sessao.geracoes.push({
      id: g.id ?? data,
      nome: g.nome ?? "",
      data,
      linhas: g.linhas ?? 0,
      arquivos: g.arquivos ?? 0,
      detalhe: (Array.isArray(g.detalhe) ? g.detalhe : []) as LinhaOrcamento[],
      copia: g.copia ?? null,
    });
    sessoes.set(chave, sessao);
  }
  return {
    sessoes: [...sessoes.values()],
    favoritos: Array.isArray(antigo.favoritos) ? antigo.favoritos : [],
    selecaoLegada: Array.isArray(antigo.ultimaEscolha) ? antigo.ultimaEscolha : [],
  };
}

export async function lerEstado(): Promise<Estado> {
  const bruto = await lerTexto(arquivoEstado);
  if (bruto) {
    try {
      const dados = JSON.parse(bruto) as Partial<Estado> & ArquivoAntigo;
      if (!Array.isArray(dados.sessoes)) return migrar(dados);
      return {
        // Sessão gravada antes de existirem itens: recebe as 3 linhas de dev,
        // que era o que ela gerava.
        sessoes: dados.sessoes.map((s) => (Array.isArray(s.itens) ? s : { ...s, itens: itensDev() })),
        favoritos: Array.isArray(dados.favoritos) ? dados.favoritos : [],
        selecaoLegada: Array.isArray(dados.selecaoLegada) ? dados.selecaoLegada : [],
      };
    } catch {
      // arquivo corrompido: começa do zero em vez de quebrar a tela
    }
  }
  // Primeira vez: começa vazio. Nada é lido de fora da pasta de dados do projeto.
  return { sessoes: [], favoritos: [], selecaoLegada: [] };
}

export async function salvarEstado(estado: Estado): Promise<void> {
  await mkdir(pastaDados, { recursive: true });
  await writeFile(arquivoEstado, JSON.stringify(estado, null, 2) + "\n", "utf8");
}
