"use client";

import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleAlert,
  ClipboardCheck,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  GitBranch,
  ListChecks,
  RefreshCw,
  Info,
  Mail,
  Search,
  Sparkle,
  Star,
  Table2,
  Trash2,
  TriangleAlert,
  User,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Assistente } from "@/components/assistente";
import { BuscaCatalogo } from "@/components/busca-catalogo";
import { useMinimizada } from "@/components/recolhidos";
import { Pilula, Topbar } from "@/components/topbar";
import type {
  Contexto,
  EntradaOrcamento,
  Geracao,
  Gerado,
  ItemCatalogo,
  ItemOrcamento,
  LinhaOrcamento,
  PerguntaVV,
  Previa,
  ProjetoDisponivel,
  RespostaVV,
  ResultadoFetch,
  Tipo,
  VV,
} from "@/lib/orcamento/types";
import {
  limitesDoMes,
  mesValido,
  nomeDoMes,
  ustibbDaLinha,
  ustibbTotal,
} from "@/lib/orcamento/parse";
import { NOME_RESPOSTA_VV, RESPOSTAS_VV, TIPOS, VV_PADRAO } from "@/lib/orcamento/types";
import { ROTULO_MOSTRAR } from "@/lib/plataforma-tipos";
import {
  acaoAbrir,
  acaoAdicionarItem,
  acaoAlterarItem,
  acaoAtualizar,
  acaoBuscarAtualizacoes,
  acaoExcluirGeracao,
  acaoFavoritar,
  acaoGerar,
  acaoItens,
  acaoRemoverItem,
} from "../actions";

const soDigitos = (v: string) => /^\d{1,12}$/.test(v);
const NOME_TIPO: Record<Tipo, string> = { java: "Java", javascript: "JavaScript" };
const BRANCHES_VISIVEIS = 5;

function erroDeNumero(valor: string, nome: string): string | null {
  const v = valor.trim();
  if (!v) return `Obrigatório: informe o número da ${nome}, só dígitos`;
  if (!soDigitos(v)) return "Só dígitos: remova letras e símbolos";
  return null;
}

export function OrcamentoForm({ contexto }: { contexto: Contexto }) {
  const porNome = useMemo(
    () => new Map(contexto.projetos.map((p) => [p.nome, p])),
    [contexto.projetos],
  );

  // Tudo começa com o que está salvo na sessão (o rascunho deste orçamento).
  const { sessao } = contexto;
  const [mes, setMes] = useState(sessao.mes);
  const [of, setOf] = useState(sessao.of);
  const [tarefa, setTarefa] = useState(sessao.tarefa);
  const [desde, setDesde] = useState(sessao.desde);
  const [ate, setAte] = useState(sessao.ate);
  const [autor, setAutor] = useState(sessao.autor);
  const [vv, setVv] = useState<VV>(sessao.vv ?? VV_PADRAO);
  const [geracoes, setGeracoes] = useState(sessao.geracoes);
  // Itens do catálogo escolhidos à mão. Não fazem parte do rascunho automático:
  // cada mudança é salva na hora, e o chat (MCP) também pode mexer neles.
  const [itens, setItens] = useState<ItemOrcamento[]>(sessao.itens);
  const [erroItens, setErroItens] = useState<string | null>(null);
  const [comoPlanilha, setComoPlanilha] = useState(false);
  const contaCommits = contexto.config.contaCommits;
  const [busca, setBusca] = useState("");

  // Seleção: quais projetos estão marcados, o tipo de cada um e as branches.
  // Tipo e branches ficam guardados mesmo com o projeto desmarcado.
  const [marcados, setMarcados] = useState<string[]>(() =>
    sessao.projetos.filter((e) => porNome.get(e.nome)?.ehGit).map((e) => e.nome),
  );
  const [tipos, setTipos] = useState<Record<string, Tipo>>(() =>
    Object.fromEntries(sessao.projetos.map((e) => [e.nome, e.tipo])),
  );
  const [branches, setBranches] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(
      sessao.projetos.map((e) => {
        const validas = e.branches.filter((b) => porNome.get(e.nome)?.branches.includes(b));
        return [e.nome, validas];
      }),
    ),
  );
  const [abertos, setAbertos] = useState<string[]>(() => marcados.slice(0, 1));
  const [favoritos, setFavoritos] = useState<string[]>(contexto.favoritos);
  const [soFavoritos, setSoFavoritos] = useState(false);
  const [verTodas, setVerTodas] = useState<string[]>([]);

  const [previa, setPrevia] = useState<Previa | null>(null);
  const [erroPrevia, setErroPrevia] = useState<string | null>(null);
  const [atualizando, setAtualizando] = useState(true);
  const [versao, setVersao] = useState(0);

  const [gerando, setGerando] = useState(false);
  const [gerado, setGerado] = useState<Gerado | null>(null);
  const [modal, setModal] = useState(false);
  const [erroGerar, setErroGerar] = useState<string | null>(null);

  const [buscando, setBuscando] = useState(false);
  const [fetchFeito, setFetchFeito] = useState<ResultadoFetch[] | null>(null);
  const [erroFetch, setErroFetch] = useState<string | null>(null);

  const tipoDe = (p: ProjetoDisponivel): Tipo => tipos[p.nome] ?? p.tipoSugerido ?? "java";
  const branchesDe = (p: ProjetoDisponivel): string[] => branches[p.nome] ?? [p.atual];

  const entrada: EntradaOrcamento = useMemo(
    () => ({
      mes,
      of: of.trim(),
      tarefa: tarefa.trim(),
      desde,
      ate,
      autor: autor.trim(),
      vv,
      projetos: (contaCommits ? marcados : []).flatMap((nome) => {
        const p = porNome.get(nome);
        if (!p) return [];
        return [
          {
            nome,
            tipo: tipos[nome] ?? p.tipoSugerido ?? "java",
            branches: branches[nome] ?? [p.atual],
          },
        ];
      }),
    }),
    [mes, of, tarefa, desde, ate, autor, vv, marcados, tipos, branches, porNome, contaCommits],
  );

  // Prévia automática: 350 ms depois da última mudança, o servidor salva o
  // rascunho desta sessão e devolve as linhas que a planilha teria. O contador
  // descarta respostas atrasadas.
  const pedido = useRef(0);
  useEffect(() => {
    const id = ++pedido.current;
    const timer = setTimeout(async () => {
      setAtualizando(true);
      const r = await acaoAtualizar(sessao.id, entrada);
      if (id !== pedido.current) return;
      if (r.ok) {
        setPrevia(r.previa);
        setItens(r.previa.itensSalvos);
        setErroPrevia(null);
      } else {
        setErroPrevia(r.erro);
      }
      setAtualizando(false);
    }, 350);
    return () => clearTimeout(timer);
  }, [entrada, versao, sessao.id]);

  // A cada 5 s confere se os itens mudaram por fora desta tela (o chat, via
  // MCP, adiciona itens no mesmo orçamento). Mudou: mostra e refaz a prévia.
  const itensRef = useRef(itens);
  useEffect(() => {
    itensRef.current = itens;
  }, [itens]);
  useEffect(() => {
    const timer = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const r = await acaoItens(sessao.id);
      if (r.ok && JSON.stringify(r.itens) !== JSON.stringify(itensRef.current)) {
        setItens(r.itens);
        setVersao((v) => v + 1);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [sessao.id]);

  // Toda mudança de item é salva na hora e a prévia é refeita.
  async function mudarItens(acao: Promise<{ ok: true; itens: ItemOrcamento[] } | { ok: false; erro: string }>) {
    setErroItens(null);
    const r = await acao;
    if (r.ok) {
      setItens(r.itens);
      setVersao((v) => v + 1);
    } else {
      setErroItens(r.erro);
    }
  }

  async function excluirGeracao(geracaoId: string) {
    setErroGerar(null);
    const r = await acaoExcluirGeracao(sessao.id, geracaoId);
    if (r.ok) {
      setGeracoes(r.geracoes);
      if (gerado?.id === geracaoId) setGerado(null);
    } else {
      setErroGerar(r.erro);
    }
  }

  const alternar = (lista: string[], nome: string) =>
    lista.includes(nome) ? lista.filter((n) => n !== nome) : [...lista, nome];

  function alternarProjeto(p: ProjetoDisponivel) {
    const vaiMarcar = !marcados.includes(p.nome);
    setMarcados((m) => alternar(m, p.nome));
    if (vaiMarcar && !abertos.includes(p.nome)) setAbertos((a) => [...a, p.nome]);
  }

  function alternarBranch(p: ProjetoDisponivel, branch: string) {
    setBranches((b) => ({ ...b, [p.nome]: alternar(b[p.nome] ?? [p.atual], branch) }));
  }

  // Favorito muda na tela na hora e é salvo em segundo plano; se o
  // salvamento falhar, volta ao que estava.
  async function alternarFavorito(nome: string) {
    const antes = favoritos;
    const vaiFavoritar = !antes.includes(nome);
    setFavoritos(alternar(antes, nome));
    const r = await acaoFavoritar(nome, vaiFavoritar);
    if (r.ok) setFavoritos(r.favoritos);
    else setFavoritos(antes);
  }

  async function gerar() {
    setGerando(true);
    setErroGerar(null);
    const r = await acaoGerar(sessao.id, entrada);
    setGerando(false);
    if (r.ok) {
      setGerado(r.gerado);
      setGeracoes((g) => [r.gerado, ...g]);
      setModal(true);
      setVersao((v) => v + 1);
    } else {
      setErroGerar(r.erro);
    }
  }

  async function abrir(modo: "abrir" | "finder") {
    if (!gerado) return;
    const r = await acaoAbrir(gerado.id, "saida", modo);
    if (!r.ok) setErroGerar(r.erro);
  }

  async function abrirCopia(geracaoId: string, modo: "abrir" | "finder") {
    setErroGerar(null);
    const r = await acaoAbrir(geracaoId, "copia", modo);
    if (!r.ok) setErroGerar(r.erro);
  }

  // Trocar o mês de referência reposiciona o período no mês inteiro.
  function mudarMes(novo: string) {
    setMes(novo);
    if (!mesValido(novo)) return;
    const limites = limitesDoMes(novo);
    setDesde(limites.desde);
    setAte(limites.ate);
  }

  function marcarAnterior() {
    const anterior = contexto.selecaoAnterior;
    setMarcados(anterior.map((e) => e.nome));
    setTipos((t) => ({ ...t, ...Object.fromEntries(anterior.map((e) => [e.nome, e.tipo])) }));
    setBranches((b) => ({
      ...b,
      ...Object.fromEntries(
        anterior.map((e) => [
          e.nome,
          e.branches.filter((br) => porNome.get(e.nome)?.branches.includes(br)),
        ]),
      ),
    }));
  }

  // git fetch em todos os repositórios. Quando termina, o servidor relê as
  // branches e a lista desta tela se atualiza sozinha (refresh() na action).
  async function buscarAtualizacoes() {
    setBuscando(true);
    setErroFetch(null);
    setFetchFeito(null);
    const r = await acaoBuscarAtualizacoes();
    setBuscando(false);
    if (r.ok) {
      setFetchFeito(r.resultados);
      setVersao((v) => v + 1);
    } else {
      setErroFetch(r.erro);
    }
  }

  const erroOf = erroDeNumero(of, "OF");
  const erroTarefa = erroDeNumero(tarefa, "tarefa");
  const semAutor = marcados.length > 0 && !entrada.autor;

  const pendencias: { texto: string; config?: boolean; instalar?: boolean }[] = [
    ...contexto.verificacao.itens
      .filter((i) => !i.ok && !i.opcional)
      // Programa que falta leva à página de instalação; pasta ou modelo, a Configurações.
      .map((i) => ({
        texto: `${i.rotulo}: ${i.detalhe}`,
        config: true,
        instalar: ["git", "python", "openpyxl"].includes(i.chave),
      })),
    ...(erroOf ? [{ texto: of.trim() ? "Número da OF aceita só dígitos." : "Número da OF está vazio." }] : []),
    ...(erroTarefa
      ? [{ texto: tarefa.trim() ? "Número da tarefa aceita só dígitos." : "Número da tarefa está vazio." }]
      : []),
    ...(semAutor ? [{ texto: "Autor no git está vazio." }] : []),
    ...(previa && previa.linhas.length === 0
      ? [{ texto: "O orçamento está sem nenhuma linha: adicione itens do catálogo." }]
      : []),
    ...(erroPrevia ? [{ texto: erroPrevia }] : []),
  ];
  const podeGerar = pendencias.length === 0 && !gerando && !atualizando;

  const filtro = busca.trim().toLowerCase();
  // Favoritos primeiro; dentro de cada grupo, a ordem alfabética que veio do servidor.
  const favoritosExistentes = contexto.projetos.filter((p) => favoritos.includes(p.nome));
  const mostrarSoFavoritos = soFavoritos && favoritosExistentes.length > 0;
  const visiveis = [
    ...favoritosExistentes,
    ...(mostrarSoFavoritos ? [] : contexto.projetos.filter((p) => !favoritos.includes(p.nome))),
  ].filter((p) => p.nome.toLowerCase().includes(filtro));
  const temSelecaoAnterior = contexto.selecaoAnterior.length > 0;
  const falhasFetch = fetchFeito?.filter((f) => !f.ok) ?? [];
  const modeloOk = Boolean(contexto.modeloNome);
  // No topo vai só o nome da pasta onde está o modelo ("Downloads"), não o caminho inteiro.
  const pastaDoModelo =
    contexto.exibir.modelo
      .replace(/\/[^/]*\.xlsx$/i, "")
      .split("/")
      .filter(Boolean)
      .pop() ?? contexto.exibir.modelo;

  return (
    <>
      <Topbar
        trilha="Início / Orçamento de credenciamento"
        titulo={nomeDoMes(mes)}
        direita={
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/orcamento" className="flex items-center gap-1.5 text-[13px] font-medium text-link">
              <ListChecks size={14} aria-hidden />
              Todos os orçamentos
            </Link>
            <span className="text-[13px] text-ink-2" title={contexto.exibir.modelo}>
              Modelo FFSW-006 · {pastaDoModelo}
            </span>
            <Pilula tom={modeloOk ? "green" : "red"}>
              {modeloOk ? <Check size={12} aria-hidden /> : <X size={12} aria-hidden />}
              {modeloOk ? "encontrado" : "não encontrado"}
            </Pilula>
          </div>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* ---------- formulário ---------- */}
        <div className="flex flex-col gap-7 border-border px-5 py-7 lg:w-1/2 lg:overflow-y-auto lg:border-r lg:px-8">
          <Secao titulo="Identificação" dica="salvo automaticamente neste orçamento">
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo rotulo="Número da OF" valor={of} aoMudar={setOf} mono erro={erroOf} ajuda="Só dígitos" />
              <Campo
                rotulo="Número da tarefa"
                valor={tarefa}
                aoMudar={setTarefa}
                mono
                erro={erroTarefa}
                ajuda="Só dígitos"
              />
            </div>
          </Secao>

          <Secao titulo="Período e autor">
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo
                rotulo="Mês de referência"
                valor={mes}
                aoMudar={mudarMes}
                tipo="month"
                erro={mesValido(mes) ? null : "Escolha o mês"}
                ajuda="Trocar o mês ajusta as duas datas abaixo"
              />
              <Campo
                rotulo="Autor no git"
                valor={autor}
                aoMudar={setAutor}
                icone={<User size={15} className="text-ink-3" aria-hidden />}
                erro={semAutor ? "Obrigatório para contar commits" : null}
                ajuda="Chave, nome ou email dos seus commits"
              />
              <Campo
                rotulo="Commits a partir de"
                valor={desde}
                aoMudar={setDesde}
                tipo="date"
                ajuda="Padrão: dia 1 do mês"
              />
              <Campo
                rotulo="Até"
                valor={ate}
                aoMudar={setAte}
                tipo="date"
                erro={ate && ate < desde ? "Anterior à data inicial" : null}
                ajuda="Padrão: último dia do mês. Vazio = sem limite"
              />
            </div>
          </Secao>

          <SecaoVV vv={vv} aoMudar={setVv} perguntas={contexto.perguntasVV} />

          <Secao
            titulo="Itens do orçamento"
            dica={`${itens.length} ${itens.length === 1 ? "item" : "itens"} escolhidos do catálogo`}
            acao={
              <Link href="/configuracoes" className="text-xs font-medium whitespace-nowrap text-link">
                Mudar o padrão do meu perfil
              </Link>
            }
          >
            {erroItens && <p className="rounded-md bg-red-soft px-3 py-2 text-xs text-red">{erroItens}</p>}
            {itens.length === 0 ? (
              <p className="rounded-md border border-border bg-surface px-3.5 py-3 text-[13px] text-ink-2">
                Nenhum item. Busque abaixo no catálogo da planilha o que você fez neste mês
                {contaCommits ? ", além do que é contado pelos commits." : "."}
              </p>
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-surface">
                {itens.map((item) => {
                  const linha = previa?.linhas.find((l) => l.itemId === item.id);
                  return (
                    // A chave inclui os valores: se o chat mudar o item, os campos são recriados.
                    <li key={`${item.id}|${item.qtd}|${item.artefato}`} className="flex flex-col gap-2 px-3.5 py-3">
                      <div className="flex items-start gap-3">
                        <span className="w-[60px] shrink-0 pt-px font-mono text-xs text-ink-2">{item.codigo}</span>
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="text-[13px]">{linha?.titulo ?? "item do catálogo"}</span>
                          {linha?.atividade && (
                            <span className="text-xs text-ink-3">
                              {linha.atividade}
                              {linha.unidade ? ` · ${linha.unidade}` : ""}
                              {linha.ustibb ? ` · ${linha.ustibb} USTIBB cada` : ""}
                            </span>
                          )}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remover o item ${item.codigo}`}
                          onClick={() => mudarItens(acaoRemoverItem(sessao.id, item.id))}
                          className="grid size-8 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-red-soft hover:text-red"
                        >
                          <Trash2 size={14} aria-hidden />
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pl-[72px]">
                        <label className="flex items-center gap-1.5 text-xs text-ink-3">
                          Qtd
                          <input
                            type="number"
                            min={1}
                            max={9999}
                            defaultValue={item.qtd}
                            onBlur={(e) => {
                              const qtd = Math.round(Number(e.target.value));
                              if (qtd !== item.qtd) mudarItens(acaoAlterarItem(sessao.id, item.id, { qtd }));
                            }}
                            className="h-8 w-16 rounded-md border border-border bg-surface px-2 font-mono text-[13px] text-ink"
                          />
                        </label>
                        <label className="flex min-w-0 flex-1 basis-48 items-center gap-1.5 text-xs text-ink-3">
                          Artefato
                          <input
                            defaultValue={item.artefato}
                            maxLength={500}
                            placeholder={tarefa.trim() ? `vazio = tarefa ${tarefa.trim()}` : "vazio = número da tarefa"}
                            onBlur={(e) => {
                              if (e.target.value.trim() !== item.artefato) {
                                mudarItens(acaoAlterarItem(sessao.id, item.id, { artefato: e.target.value }));
                              }
                            }}
                            className="h-8 min-w-0 flex-1 rounded-md border border-border bg-surface px-2 text-[13px] text-ink placeholder:text-ink-3"
                          />
                        </label>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {contexto.temCatalogo ? (
              <BuscaCatalogo
                aoEscolher={(item: ItemCatalogo) =>
                  mudarItens(acaoAdicionarItem(sessao.id, item.codigo, 1, ""))
                }
              />
            ) : (
              <p className="text-xs text-ink-3">
                A busca no catálogo aparece quando o modelo da planilha e o Python estão configurados.
              </p>
            )}
          </Secao>

          {contaCommits && (
          <Secao
            titulo="Projetos"
            dica={`${marcados.length} de ${contexto.projetos.length} marcados`}
            acao={
              <span className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1">
                {favoritosExistentes.length > 0 && (
                  <>
                    <button
                      type="button"
                      aria-pressed={mostrarSoFavoritos}
                      onClick={() => setSoFavoritos((v) => !v)}
                      className="flex items-center gap-1 text-xs font-medium whitespace-nowrap text-link"
                    >
                      <Star size={12} className={mostrarSoFavoritos ? "fill-current" : ""} aria-hidden />
                      {mostrarSoFavoritos ? "Ver todos" : "Só favoritos"}
                    </button>
                    <BotaoLink
                      aoClicar={() =>
                        setMarcados((m) => [
                          ...new Set([...m, ...favoritosExistentes.filter((p) => p.ehGit).map((p) => p.nome)]),
                        ])
                      }
                    >
                      Marcar favoritos
                    </BotaoLink>
                  </>
                )}
                {marcados.length > 0 ? (
                  <BotaoLink aoClicar={() => setMarcados([])}>Desmarcar todos</BotaoLink>
                ) : temSelecaoAnterior ? (
                  <BotaoLink aoClicar={marcarAnterior}>Marcar a seleção anterior</BotaoLink>
                ) : null}
              </span>
            }
          >
            {contexto.projetos.length === 0 ? (
              <div className="flex flex-col items-start gap-3 rounded-md border border-border bg-surface p-5">
                <p className="text-sm font-medium">Nenhum projeto para listar</p>
                <p className="text-[13px] text-ink-2">
                  Não achei repositórios em{" "}
                  <span className="font-mono">{contexto.exibir.pastaProjetos}</span>. Escolha a pasta
                  onde ficam seus projetos.
                </p>
                <Link
                  href="/configuracoes"
                  className="rounded-md bg-blue px-3.5 py-2 text-[13px] font-semibold text-on-primary"
                >
                  Abrir Configurações
                </Link>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <button
                    type="button"
                    onClick={buscarAtualizacoes}
                    disabled={buscando}
                    className="flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-1.5 text-[13px] font-medium hover:border-ink-3 disabled:opacity-60"
                  >
                    <RefreshCw size={14} className={buscando ? "animate-spin" : ""} aria-hidden />
                    {buscando ? "Buscando no remoto…" : "Atualizar branches (git fetch)"}
                  </button>
                  <span className="text-xs text-ink-3" aria-live="polite">
                    {buscando
                      ? "Pode levar um minuto. Precisa de rede/VPN."
                      : fetchFeito
                        ? `${fetchFeito.length - falhasFetch.length} de ${fetchFeito.length} repositórios atualizados`
                        : "Traz do remoto as branches novas de todos os repositórios"}
                  </span>
                </div>
                {erroFetch && <p className="rounded-md bg-red-soft px-3 py-2 text-xs text-red">{erroFetch}</p>}
                {falhasFetch.length > 0 && (
                  <details className="rounded-md bg-amber-soft px-3 py-2 text-xs text-amber">
                    <summary className="cursor-pointer font-medium">
                      {falhasFetch.length}{" "}
                      {falhasFetch.length === 1 ? "repositório não atualizou" : "repositórios não atualizaram"}
                    </summary>
                    <ul className="mt-1.5 flex flex-col gap-1">
                      {falhasFetch.map((f) => (
                        <li key={f.nome} className="break-words">
                          <span className="font-mono font-medium">{f.nome}</span>: {f.erro}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                <label className="flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-3">
                  <Search size={14} className="text-ink-3" aria-hidden />
                  <input
                    type="search"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder={`Filtrar repositórios em ${contexto.exibir.pastaProjetos}`}
                    aria-label="Filtrar repositórios"
                    className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-ink-3"
                  />
                </label>
                <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-surface">
                  {visiveis.map((p) => (
                    <Projeto
                      key={p.nome}
                      projeto={p}
                      marcado={marcados.includes(p.nome)}
                      aberto={abertos.includes(p.nome)}
                      todas={verTodas.includes(p.nome)}
                      tipo={tipoDe(p)}
                      escolhidas={branchesDe(p)}
                      favorito={favoritos.includes(p.nome)}
                      aoFavoritar={() => alternarFavorito(p.nome)}
                      aoMarcar={() => alternarProjeto(p)}
                      aoAbrir={() => setAbertos((a) => alternar(a, p.nome))}
                      aoVerTodas={() => setVerTodas((v) => alternar(v, p.nome))}
                      aoMudarTipo={(t) => setTipos((ts) => ({ ...ts, [p.nome]: t }))}
                      aoAlternarBranch={(b) => alternarBranch(p, b)}
                    />
                  ))}
                  {visiveis.length === 0 && (
                    <li className="px-3.5 py-3 text-center text-xs text-ink-3">
                      Nenhuma pasta com “{busca}”.
                    </li>
                  )}
                </ul>
              </>
            )}
          </Secao>
          )}
        </div>

        {/* ---------- prévia ---------- */}
        <div className="flex min-h-0 flex-col border-t border-border lg:w-1/2 lg:border-t-0">
          <div className="flex flex-1 flex-col gap-4 px-5 pt-7 pb-4 lg:overflow-y-auto lg:px-8">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">Prévia da planilha</h2>
              <Pilula tom="neutro">
                <span
                  className={`size-1.5 rounded-full ${atualizando ? "animate-pulse bg-amber" : "bg-green"}`}
                />
                <span aria-live="polite">{atualizando ? "Atualizando…" : "Atualizada agora"}</span>
              </Pilula>
            </div>

            <div className="rounded-md border border-border bg-surface">
              <div className="flex items-center gap-3 px-3.5 py-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-md bg-green-soft text-green">
                  <FileSpreadsheet size={18} aria-hidden />
                </span>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span
                    className={`font-mono text-[13px] font-medium break-words ${
                      previa?.arquivoSaida ? "" : "text-ink-3"
                    }`}
                  >
                    {previa?.arquivoSaida ??
                      (modeloOk ? "informe a OF para ver o nome do arquivo" : "modelo não encontrado")}
                  </span>
                  <span className="text-xs text-ink-3">será criado em {contexto.exibir.pastaSaida}</span>
                </div>
              </div>
              {previa?.saidaJaExiste && (
                <p className="flex items-center gap-2 rounded-b-md bg-amber-soft px-3.5 py-2 text-xs font-medium text-amber">
                  <TriangleAlert size={14} className="shrink-0" aria-hidden />
                  Já existe um arquivo com esse nome nessa pasta. Ele será substituído.
                </p>
              )}
            </div>

            {previa && (
              <div className={atualizando ? "opacity-60 transition-opacity" : "transition-opacity"}>
                <Tabela
                  previa={previa}
                  projetosMarcados={contaCommits ? marcados.length : null}
                  aoVerPlanilha={() => setComoPlanilha(true)}
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 rounded-md bg-blue-soft px-3.5 py-2.5 text-[13px] text-blue-deep">
              <ClipboardCheck size={16} aria-hidden />
              Checklist de V&amp;V vai preenchido como
              {vv.respostas.map((r) => NOME_RESPOSTA_VV[r]).map((v, i) => (
                <span
                  key={i}
                  className="rounded-lg border border-vv-border bg-surface px-2 py-0.5 font-mono text-[11px] font-semibold"
                >
                  {v}
                </span>
              ))}
            </div>

            {geracoes.length > 0 && (
              <Geracoes
                geracoes={geracoes}
                aoAbrir={abrirCopia}
                aoExcluir={excluirGeracao}
                pasta={contexto.exibir.pastaPlanilhas}
                rotuloMostrar={ROTULO_MOSTRAR[contexto.plataforma]}
                naLixeira={contexto.plataforma === "mac"}
              />
            )}

            {pendencias.length > 0 ? (
              <Lista titulo="O QUE FALTA PARA GERAR">
                {pendencias.map((p) => (
                  <li
                    key={p.texto}
                    className="flex items-start gap-2 rounded-md bg-red-soft px-3 py-2 text-[12.5px] leading-[18px] text-red"
                  >
                    <CircleAlert size={14} className="mt-0.5 shrink-0" aria-hidden />
                    <span className="flex-1">{p.texto}</span>
                    {p.config && (
                      <Link
                        href={p.instalar ? "/instalacao" : "/configuracoes"}
                        className="shrink-0 font-medium underline"
                      >
                        {p.instalar ? "Como instalar" : "Configurar"}
                      </Link>
                    )}
                  </li>
                ))}
              </Lista>
            ) : (
              ((contaCommits && marcados.length === 0) || (previa?.avisos.length ?? 0) > 0) && (
                <Lista titulo="AVISOS">
                  {contaCommits && marcados.length === 0 && (
                    <li className="flex items-start gap-2 rounded-md bg-blue-soft px-3 py-2 text-[12.5px] leading-[18px] text-blue-deep">
                      <Info size={14} className="mt-0.5 shrink-0" aria-hidden />
                      Nenhum projeto marcado: só os itens do orçamento entram na planilha. Dá para
                      gerar mesmo assim.
                    </li>
                  )}
                  {previa?.avisos.map((a) => (
                    <li
                      key={a}
                      className="flex items-start gap-2 rounded-md bg-amber-soft px-3 py-2 text-[12.5px] leading-[18px] text-amber"
                    >
                      <Info size={14} className="mt-0.5 shrink-0" aria-hidden />
                      {a}
                    </li>
                  ))}
                </Lista>
              )
            )}
          </div>

          <div className="flex shrink-0 flex-col gap-2.5 border-t border-border bg-bg px-5 py-4 lg:px-8">
            {erroGerar && (
              <p role="alert" className="flex items-start gap-2 rounded-md bg-red-soft px-3 py-2 text-[12.5px] text-red">
                <CircleAlert size={14} className="mt-0.5 shrink-0" aria-hidden />
                <span>
                  <strong className="font-semibold">Não foi possível gerar.</strong> {erroGerar}
                </span>
              </p>
            )}
            <p
              className={`text-xs font-medium ${pendencias.length > 0 ? "text-red" : "text-green"}`}
              aria-live="polite"
            >
              {pendencias.length > 0
                ? `${pendencias.length} ${pendencias.length === 1 ? "pendência impede" : "pendências impedem"} a geração`
                : gerado
                  ? `Gerada às ${new Date(gerado.data).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
                  : geracoes.length > 0
                    ? `Pronto para gerar de novo (será a ${geracoes.length + 1}ª vez)`
                    : contaCommits && marcados.length === 0
                      ? "Gera só os itens do orçamento"
                      : "Tudo pronto para gerar"}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={gerar}
                disabled={!podeGerar}
                className="flex items-center gap-2 rounded-md bg-blue px-[18px] py-[11px] text-sm font-semibold text-on-primary disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Sparkle size={15} aria-hidden />
                {gerando ? "Gerando…" : geracoes.length > 0 ? "Gerar de novo" : "Gerar planilha"}
              </button>
              <span className="flex items-center gap-2 rounded-md border border-border px-3.5 py-2.5 text-sm font-medium text-ink-3">
                <Mail size={15} aria-hidden />
                Enviar por email
                <span className="rounded-md bg-surface-2 px-1.5 py-px text-[10.5px]">em breve</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {modal && gerado && (
        <Sucesso
          gerado={gerado}
          aoFechar={() => setModal(false)}
          aoAbrir={abrir}
          rotuloMostrar={ROTULO_MOSTRAR[contexto.plataforma]}
        />
      )}
      <Assistente
        sessaoId={sessao.id}
        mes={mes}
        aoMudarItens={async () => {
          // O assistente mexeu nos itens: relê do servidor e refaz a prévia já,
          // sem esperar a conferência de 5 s.
          const r = await acaoItens(sessao.id);
          if (r.ok) setItens(r.itens);
          setVersao((v) => v + 1);
        }}
      />
      {comoPlanilha && previa && (
        <ComoPlanilha previa={previa} tarefa={tarefa.trim()} aoFechar={() => setComoPlanilha(false)} />
      )}
    </>
  );
}

function Projeto({
  projeto: p,
  marcado,
  aberto,
  todas,
  tipo,
  escolhidas,
  favorito,
  aoFavoritar,
  aoMarcar,
  aoAbrir,
  aoVerTodas,
  aoMudarTipo,
  aoAlternarBranch,
}: {
  projeto: ProjetoDisponivel;
  marcado: boolean;
  aberto: boolean;
  todas: boolean;
  tipo: Tipo;
  escolhidas: string[];
  favorito: boolean;
  aoFavoritar: () => void;
  aoMarcar: () => void;
  aoAbrir: () => void;
  aoVerTodas: () => void;
  aoMudarTipo: (t: Tipo) => void;
  aoAlternarBranch: (b: string) => void;
}) {
  if (!p.ehGit) {
    return (
      <li className="flex items-center gap-3 px-3.5 py-[11px]">
        <span className="size-[18px] shrink-0 rounded-lg border-[1.5px] border-border bg-surface-2" />
        <span className="flex flex-col gap-0.5">
          <span className="font-mono text-[13px] font-medium text-ink-3">{p.nome}</span>
          <span className="text-xs text-ink-3">não é repositório git</span>
        </span>
      </li>
    );
  }

  // Sempre mostra as marcadas e a atual; o resto só em "Ver todas".
  const prioritarias = [
    ...(p.branches.includes(p.atual) ? [p.atual] : []),
    ...escolhidas.filter((b) => b !== p.atual && p.branches.includes(b)),
  ];
  const outras = p.branches.filter((b) => !prioritarias.includes(b));
  const mostradas = todas
    ? [...prioritarias, ...outras]
    : [...prioritarias, ...outras.slice(0, Math.max(0, BRANCHES_VISIVEIS - prioritarias.length))];
  const ocultas = p.branches.length - mostradas.length;
  const nEscolhidas = escolhidas.filter((b) => p.branches.includes(b)).length;

  return (
    <li>
      <div className={`flex items-center gap-3 px-3.5 py-[11px] ${marcado ? "bg-blue-soft" : ""}`}>
        <Caixa marcada={marcado} aoMudar={aoMarcar} rotulo={`Incluir ${p.nome}`} grande />
        <button
          type="button"
          onClick={aoFavoritar}
          aria-pressed={favorito}
          aria-label={favorito ? `Tirar ${p.nome} dos favoritos` : `Favoritar ${p.nome}`}
          title={favorito ? "Tirar dos favoritos" : "Favoritar: aparece primeiro na lista"}
          className={`-mx-1 grid size-6 shrink-0 place-items-center rounded-md ${
            favorito ? "text-amber" : "text-ink-3 hover:text-ink-2"
          }`}
        >
          <Star size={14} className={favorito ? "fill-current" : ""} aria-hidden />
        </button>
        <button type="button" onClick={aoAbrir} aria-expanded={aberto} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate font-mono text-[13px] font-medium">{p.nome}</span>
            <span className="truncate text-xs text-ink-3">
              {p.branches.length} {p.branches.length === 1 ? "branch" : "branches"} · atual: {p.atual}
            </span>
          </span>
          <span
            className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
              tipo === "java"
                ? "border-java-border bg-java-bg text-java-text"
                : "border-js-border bg-js-bg text-js-text"
            }`}
          >
            {tipo}
          </span>
          {aberto ? (
            <ChevronUp size={16} className="shrink-0 text-ink-3" aria-hidden />
          ) : (
            <ChevronDown size={16} className="shrink-0 text-ink-3" aria-hidden />
          )}
        </button>
      </div>

      {aberto && (
        <div className="flex flex-col gap-3.5 py-3.5 pr-3.5 pb-4 pl-11">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-ink-2">Tipo</span>
            <div className="flex gap-0.5 rounded-md bg-surface-2 p-[3px]" role="group" aria-label="Tipo">
              {TIPOS.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={tipo === t}
                  onClick={() => aoMudarTipo(t)}
                  className={`rounded-md px-3 py-[5px] text-xs ${
                    tipo === t ? "bg-surface font-semibold text-ink shadow-[0_1px_2px_var(--shadow)]" : "text-ink-2"
                  }`}
                >
                  {NOME_TIPO[t]}
                </button>
              ))}
            </div>
            {p.sugestao && p.tipoSugerido === tipo && (
              <span className="text-xs text-ink-3">sugerido pelo {p.sugestao}</span>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-ink-2">Branches a conferir</span>
              <span className="text-xs text-ink-3">
                {nEscolhidas} de {p.branches.length}
              </span>
              <span className="flex-1" />
              {p.branches.length > BRANCHES_VISIVEIS && (
                <BotaoLink aoClicar={aoVerTodas}>{todas ? "Ver menos" : "Ver todas"}</BotaoLink>
              )}
            </div>
            <ul className={`flex flex-col gap-1 ${todas ? "max-h-64 overflow-y-auto pr-1" : ""}`}>
              {mostradas.map((b) => {
                const on = escolhidas.includes(b);
                return (
                  <li key={b}>
                    <label className="flex cursor-pointer items-center gap-2.5 py-1">
                      <Caixa marcada={on} aoMudar={() => aoAlternarBranch(b)} />
                      <GitBranch size={13} className="shrink-0 text-ink-3" aria-hidden />
                      <span className={`min-w-0 font-mono text-xs break-all ${on ? "text-ink" : "text-ink-2"}`}>
                        {b}
                      </span>
                      {p.remotas.includes(b) && (
                        <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-ink-2">
                          remota
                        </span>
                      )}
                      {b === p.atual && (
                        <span className="shrink-0 rounded-full bg-blue-soft px-2 py-0.5 text-[11px] font-medium text-blue-deep">
                          atual
                        </span>
                      )}
                    </label>
                  </li>
                );
              })}
            </ul>
            {ocultas > 0 && (
              <span className="text-xs text-ink-3">
                + {ocultas} {ocultas === 1 ? "branch oculta" : "branches ocultas"}
              </span>
            )}
            {nEscolhidas === 0 && (
              <span className="text-xs text-amber">
                Nenhuma branch marcada: será conferida a atual ({p.atual}).
              </span>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

function Tabela({
  previa,
  projetosMarcados,
  aoVerPlanilha,
}: {
  previa: Previa;
  /** null = o perfil não conta commits. */
  projetosMarcados: number | null;
  aoVerPlanilha: () => void;
}) {
  const pontos = ustibbTotal(previa.linhas);
  const [abertas, setAbertas] = useState<string[]>([]);
  const cab = "text-[11px] font-semibold tracking-[0.8px] text-ink-3";
  return (
    <div className="overflow-hidden rounded-md border border-border bg-surface">
      <div className="flex items-center gap-3 bg-surface-2 px-3.5 py-2">
        <span className={`${cab} w-[68px]`}>CÓDIGO</span>
        <span className={`${cab} flex-1`}>TÍTULO</span>
        <span className={`${cab} w-11 text-right`}>QTD</span>
      </div>
      {previa.linhas.map((l, n) => {
        const aberta = abertas.includes(l.codigo);
        return (
          <div key={`${n}-${l.codigo}`} className="border-t border-border">
            <div className="flex items-start gap-3 px-3.5 py-2">
              <span className={`w-[68px] shrink-0 pt-px font-mono text-xs ${l.fixa ? "text-ink-2" : "text-ink"}`}>
                {l.codigo}
              </span>
              <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[13px]">
                <span title={l.atividade ?? undefined}>{l.titulo}</span>
                {l.fixa ? (
                  <span className="text-[11px] break-words text-ink-3">{l.itens[0] ?? "sem artefato"}</span>
                ) : (
                  <button
                    type="button"
                    aria-expanded={aberta}
                    onClick={() =>
                      setAbertas((a) => (aberta ? a.filter((c) => c !== l.codigo) : [...a, l.codigo]))
                    }
                    className="flex items-center gap-[3px] text-xs font-medium whitespace-nowrap text-link"
                  >
                    {aberta ? "ocultar arquivos" : "ver arquivos"}
                    {aberta ? <ChevronUp size={13} aria-hidden /> : <ChevronDown size={13} aria-hidden />}
                  </button>
                )}
              </span>
              <span className="w-11 shrink-0 text-right font-mono text-[13px] font-medium">{l.qtd}</span>
            </div>
            {aberta && <Arquivos linha={l} />}
          </div>
        );
      })}
      <div className="flex items-center gap-3 border-t border-border bg-surface-2 px-3.5 py-[9px]">
        <span className="w-[68px] text-xs font-semibold text-ink-2">Totais</span>
        <span className="flex-1 text-[13px] font-medium">
          {previa.linhas.length} {previa.linhas.length === 1 ? "linha" : "linhas"}
          {projetosMarcados !== null &&
            ` · ${previa.arquivos} ${previa.arquivos === 1 ? "arquivo" : "arquivos"} · ${previa.projetosComArquivos} de ${projetosMarcados} ${projetosMarcados === 1 ? "projeto" : "projetos"}`}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-border bg-surface-2 px-3.5 py-[9px]">
        <span className="w-[68px] text-xs font-semibold text-ink-2">USTIBB</span>
        <span className="flex-1 font-mono text-[13px] font-semibold">{pontos.toLocaleString("pt-BR")}</span>
        <button
          type="button"
          onClick={aoVerPlanilha}
          className="flex items-center gap-1.5 text-xs font-medium whitespace-nowrap text-link"
        >
          <Table2 size={13} aria-hidden />
          Ver como planilha
        </button>
      </div>
    </div>
  );
}

function Arquivos({ linha }: { linha: LinhaOrcamento }) {
  return (
    <>
      <ul className="max-h-[156px] overflow-y-auto bg-bg px-3.5 pt-1.5 pb-2">
        {linha.itens.map((item) => {
          const i = item.lastIndexOf("#");
          return (
            <li key={item} className="flex items-start gap-2 py-1">
              <span className="min-w-0 flex-1 font-mono text-[11.5px] break-all text-ink-2">
                {i < 0 ? item : item.slice(0, i)}
              </span>
              {i >= 0 && (
                <span className="shrink-0 rounded-md border border-border bg-surface px-1.5 py-px font-mono text-[10.5px] text-ink-3">
                  {item.slice(i + 1)}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <p className="border-t border-border bg-bg px-3.5 py-1.5 text-[11px] text-ink-3">
        Lista rolável · {linha.qtd} {linha.qtd === 1 ? "arquivo" : "arquivos"}
      </p>
    </>
  );
}

function Sucesso({
  gerado,
  aoFechar,
  aoAbrir,
  rotuloMostrar,
}: {
  gerado: Gerado;
  aoFechar: () => void;
  aoAbrir: (modo: "abrir" | "finder") => void;
  rotuloMostrar: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onClose={aoFechar}
      aria-labelledby="sucesso-titulo"
      className="m-auto w-[min(460px,calc(100vw-32px))] rounded-lg border border-border bg-surface p-7 text-ink shadow-[0_20px_60px_var(--shadow)] backdrop:bg-black/40"
    >
      <span className="grid size-12 place-items-center rounded-md bg-green-soft text-green">
        <Check size={24} aria-hidden />
      </span>
      <h2 id="sucesso-titulo" className="mt-6 text-xl font-semibold tracking-[-0.3px]">
        Planilha gerada
      </h2>
      <p className="mt-1.5 text-sm text-ink-2">
        {gerado.linhas} linhas, {gerado.arquivos} {gerado.arquivos === 1 ? "arquivo" : "arquivos"}. Já está em{" "}
        {gerado.pastaSaida}.
      </p>
      <p className="mt-5 flex items-start gap-2.5 rounded-md border border-border bg-bg px-3.5 py-2.5">
        <FileSpreadsheet size={15} className="mt-0.5 shrink-0 text-green" aria-hidden />
        <span className="font-mono text-[13px] font-medium break-words">{gerado.nome}</span>
      </p>
      <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => aoAbrir("abrir")}
          className="flex items-center justify-center gap-2 rounded-md bg-blue px-4 py-2.5 text-sm font-semibold text-on-primary"
        >
          <ExternalLink size={15} aria-hidden />
          Abrir no Excel
        </button>
        <button
          type="button"
          onClick={() => aoAbrir("finder")}
          className="flex items-center justify-center gap-2 rounded-md border border-border px-4 py-2.5 text-sm font-medium"
        >
          <FolderOpen size={15} aria-hidden />
          {rotuloMostrar}
        </button>
      </div>
      <p className="mt-5 flex items-center gap-2.5 rounded-md border border-border px-3.5 py-2.5 text-[13px] text-ink-3">
        <Mail size={15} aria-hidden />
        <span className="flex-1">Enviar por email</span>
        <span className="rounded-md bg-surface-2 px-1.5 py-px text-[10.5px] font-medium">em breve</span>
      </p>
      <button
        type="button"
        onClick={() => ref.current?.close()}
        className="mt-4 w-full py-1.5 text-center text-sm font-medium text-ink-2"
      >
        Fechar
      </button>
    </dialog>
  );
}

/** Só os arquivos contados pelos commits, de todas as linhas de uma geração. */
const arquivosDe = (g: Geracao) => new Set(g.detalhe.filter((l) => !l.fixa).flatMap((l) => l.itens));

/**
 * Histórico do orçamento: cada vez que a planilha foi gerada (ex.: dia 14 e
 * dia 29 do mesmo mês), com o que mudou em relação à vez anterior.
 */
function Geracoes({
  geracoes,
  aoAbrir,
  aoExcluir,
  pasta,
  rotuloMostrar,
  naLixeira,
}: {
  geracoes: Geracao[];
  aoAbrir: (id: string, modo: "abrir" | "finder") => void;
  aoExcluir: (id: string) => void;
  pasta: string;
  rotuloMostrar: string;
  /** true = a cópia excluída vai para a Lixeira (só no macOS); senão é apagada. */
  naLixeira: boolean;
}) {
  const [confirmar, setConfirmar] = useState<string | null>(null);
  return (
    <Lista
      titulo={`HISTÓRICO: GERADA ${geracoes.length} ${geracoes.length === 1 ? "VEZ" : "VEZES"}`}
    >
      {geracoes.map((g, i) => {
        const numero = geracoes.length - i; // a lista vem da mais recente para a mais antiga
        const anterior = geracoes[i + 1];
        let mudou = "";
        if (anterior) {
          const antes = arquivosDe(anterior);
          const agora = arquivosDe(g);
          const novos = [...agora].filter((a) => !antes.has(a)).length;
          const sairam = [...antes].filter((a) => !agora.has(a)).length;
          const partes = [
            novos > 0 ? `+${novos} ${novos === 1 ? "arquivo" : "arquivos"}` : "",
            sairam > 0 ? `−${sairam} ${sairam === 1 ? "arquivo" : "arquivos"}` : "",
            g.linhas !== anterior.linhas
              ? `${g.linhas > anterior.linhas ? "+" : "−"}${Math.abs(g.linhas - anterior.linhas)} ${Math.abs(g.linhas - anterior.linhas) === 1 ? "linha" : "linhas"}`
              : "",
          ].filter(Boolean);
          mudou = partes.length > 0 ? `${partes.join(", ")} em relação à ${numero - 1}ª` : `igual à ${numero - 1}ª`;
        }
        return (
          <li key={g.id} className="flex flex-col gap-1.5 rounded-md border border-border bg-surface px-3 py-2.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <FileSpreadsheet size={15} className="shrink-0 text-green" aria-hidden />
              <span className="min-w-0 flex-1 basis-40 text-[12.5px]">
                <span className="font-semibold">{numero}ª geração</span> ·{" "}
                {new Date(g.data).toLocaleString("pt-BR", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                {i === 0 && geracoes.length > 1 && <span className="text-ink-3"> · a mais recente</span>}
              </span>
              {confirmar === g.id ? (
                <span className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmar(null);
                      aoExcluir(g.id);
                    }}
                    className="rounded-md bg-red px-2.5 py-1 font-semibold text-bg"
                  >
                    Excluir do histórico
                  </button>
                  <button type="button" onClick={() => setConfirmar(null)} className="font-medium text-ink-2">
                    Cancelar
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmar(g.id)}
                  aria-label={`Excluir a ${numero}ª geração do histórico`}
                  title="Excluir do histórico"
                  className="grid size-7 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-red-soft hover:text-red"
                >
                  <Trash2 size={13} aria-hidden />
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-[27px] text-xs text-ink-3">
              <span>
                {g.linhas} {g.linhas === 1 ? "linha" : "linhas"} · {g.arquivos}{" "}
                {g.arquivos === 1 ? "arquivo" : "arquivos"}
                {/* Gerações antigas não guardaram os pontos: aí não mostra. */}
                {g.detalhe.some((l) => l.ustibb) && ` · ${ustibbTotal(g.detalhe).toLocaleString("pt-BR")} USTIBB`}
                {mudou && ` · ${mudou}`}
              </span>
              {g.copia ? (
                <span className="flex gap-3">
                  <BotaoLink aoClicar={() => aoAbrir(g.id, "abrir")}>Abrir cópia</BotaoLink>
                  <BotaoLink aoClicar={() => aoAbrir(g.id, "finder")}>{rotuloMostrar}</BotaoLink>
                </span>
              ) : (
                <span>sem cópia guardada</span>
              )}
            </div>
            {confirmar === g.id && (
              <p className="pl-[27px] text-xs text-ink-2">
                Tira do histórico e {naLixeira ? "manda" : "apaga"} a cópia de {pasta}
                {naLixeira ? " para a Lixeira" : ""}. A planilha da pasta de
                saída não é apagada.
              </p>
            )}
          </li>
        );
      })}
    </Lista>
  );
}

/**
 * A aba "Orçamento" como ela vai ficar, com as mesmas colunas da planilha e os
 * pontos (USTIBB) calculados como a fórmula de lá: Qtd x USTIBB unitário.
 */
function ComoPlanilha({
  previa,
  tarefa,
  aoFechar,
}: {
  previa: Previa;
  tarefa: string;
  aoFechar: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const colunas = [
    "Item", "ID", "Disciplina", "Atividade", "Descrição/Artefato", "Plataforma", "Unidade de medida",
    "Qtd", "Nome do Artefato/Objeto", "USTIBB Unitário", "USTIBB Total", "Tarefa",
  ];
  const cel = "border border-border px-2 py-1.5 align-top";
  return (
    <dialog
      ref={ref}
      onClose={aoFechar}
      aria-labelledby="planilha-titulo"
      className="m-auto flex max-h-[calc(100vh-48px)] w-[min(1500px,calc(100vw-32px))] flex-col rounded-lg border border-border bg-surface p-0 text-ink shadow-[0_20px_60px_var(--shadow)] backdrop:bg-black/40 open:flex"
    >
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border px-5 py-4">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 id="planilha-titulo" className="text-[15px] font-semibold">
            Aba “Orçamento” como vai ficar
          </h2>
          <p className="truncate font-mono text-xs text-ink-3">
            {previa.arquivoSaida ?? "informe a OF para ver o nome do arquivo"}
          </p>
        </div>
        <div className="flex flex-col items-end">
          <span className="text-[11px] font-semibold tracking-[0.8px] text-ink-3">
            TOTAL GERAL DE SERVIÇOS (USTIBB)
          </span>
          <span className="font-mono text-xl font-semibold">
            {ustibbTotal(previa.linhas).toLocaleString("pt-BR")}
          </span>
        </div>
        <button
          type="button"
          onClick={() => ref.current?.close()}
          className="rounded-md border border-border px-3 py-1.5 text-[13px] font-medium"
        >
          Fechar
        </button>
      </header>
      <div className="overflow-auto p-5">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-surface-2 text-left">
              {colunas.map((c) => (
                <th key={c} className={`${cel} font-semibold whitespace-nowrap`}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {previa.linhas.map((l, n) => {
              const total = ustibbDaLinha(l);
              return (
                <tr key={`${n}-${l.codigo}`}>
                  <td className={`${cel} font-mono text-ink-3`}>{n + 1}</td>
                  <td className={`${cel} font-mono`}>{l.codigo}</td>
                  <td className={cel}>{l.disciplina ?? ""}</td>
                  <td className={cel}>{l.atividade ?? ""}</td>
                  <td className={cel}>{l.titulo}</td>
                  <td className={cel}>{l.plataforma ?? ""}</td>
                  <td className={cel}>{l.unidade ?? ""}</td>
                  <td className={`${cel} text-right font-mono`}>{l.qtd}</td>
                  <td className={`${cel} min-w-64 font-mono text-[11px]`}>
                    <div className="max-h-24 overflow-y-auto break-all whitespace-pre-line">
                      {l.itens.join("\n")}
                    </div>
                  </td>
                  <td className={`${cel} text-right font-mono`}>{l.ustibb ?? ""}</td>
                  <td className={`${cel} text-right font-mono font-semibold`}>
                    {total === null ? "" : total.toLocaleString("pt-BR")}
                  </td>
                  <td className={`${cel} font-mono`}>{tarefa}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-3 text-xs leading-[18px] text-ink-3">
          Prévia montada a partir do catálogo do modelo. Na planilha, ID, plataforma, unidade e
          USTIBB são fórmulas que o Excel calcula ao abrir; USTIBB Total = Qtd × USTIBB Unitário.
          Se algum valor divergir, vale o que o Excel mostrar.
        </p>
      </div>
    </dialog>
  );
}

const TEXTO_PADRAO_VV = VV_PADRAO.respostas.join();

/**
 * Checklist de V&V: mostra o que está escrito na aba VV do modelo e deixa
 * trocar cada resposta. Fechado, mostra só o resumo.
 */
function SecaoVV({
  vv,
  aoMudar,
  perguntas,
}: {
  vv: VV;
  aoMudar: (vv: VV) => void;
  perguntas: PerguntaVV[] | null;
}) {
  const [aberto, setAberto] = useState(false);
  const padrao = vv.respostas.join() === TEXTO_PADRAO_VV && vv.cites.every((c) => !c);

  function responder(i: number, r: RespostaVV) {
    const respostas = vv.respostas.map((atual, j) => (j === i ? r : atual));
    // O texto de "cite a tarefa" só vale para a resposta que o pede.
    const cites = vv.cites.map((c, j) => (j === i && !pedeCite(j, r) ? "" : c));
    aoMudar({ respostas, cites });
  }

  return (
    <Secao
      titulo="Checklist de V&V"
      dica={padrao ? "padrão" : "alterado"}
      acao={
        <span className="flex items-center gap-4">
          {!padrao && <BotaoLink aoClicar={() => aoMudar(VV_PADRAO)}>Voltar ao padrão</BotaoLink>}
          <BotaoLink aoClicar={() => setAberto((a) => !a)}>
            {aberto ? "Fechar" : "Ver perguntas e alterar"}
          </BotaoLink>
        </span>
      }
    >
      {!aberto ? (
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-2">
          {vv.respostas.map((r, i) => (
            <span key={i} className="flex items-center gap-1.5">
              <span className="text-xs text-ink-3">{i + 1})</span>
              <span className="rounded-lg border border-vv-border bg-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-blue-deep">
                {NOME_RESPOSTA_VV[r]}
              </span>
            </span>
          ))}
        </div>
      ) : (
        <ol className="divide-y divide-border overflow-hidden rounded-md border border-border bg-surface">
          {vv.respostas.map((resposta, i) => {
            const p = perguntas?.[i];
            const problema = i < 3 && resposta === "NAO";
            return (
              <li key={i} className="flex flex-col gap-2.5 px-3.5 py-3.5">
                {p?.aplicavel && (
                  <span className="text-[11px] font-semibold tracking-[0.6px] text-ink-3 uppercase">
                    {p.aplicavel}
                  </span>
                )}
                <p className="text-[13px] leading-5">
                  <span className="font-semibold">{i + 1})</span>{" "}
                  {p?.pergunta ?? "Não consegui ler o texto desta pergunta no modelo."}
                </p>
                {p?.nota && <p className="text-xs leading-[18px] text-ink-3">{p.nota}</p>}
                <div className="flex flex-wrap items-center gap-3">
                  <div
                    className="flex gap-0.5 rounded-md bg-surface-2 p-[3px]"
                    role="group"
                    aria-label={`Resposta da pergunta ${i + 1}`}
                  >
                    {RESPOSTAS_VV.map((r) => (
                      <button
                        key={r}
                        type="button"
                        aria-pressed={resposta === r}
                        onClick={() => responder(i, r)}
                        className={`rounded-md px-3 py-[5px] font-mono text-xs ${
                          resposta === r
                            ? "bg-surface font-semibold text-ink shadow-[0_1px_2px_var(--shadow)]"
                            : "text-ink-2"
                        }`}
                      >
                        {NOME_RESPOSTA_VV[r]}
                      </button>
                    ))}
                  </div>
                  {resposta !== VV_PADRAO.respostas[i] && (
                    <span className="text-xs text-ink-3">padrão: {NOME_RESPOSTA_VV[VV_PADRAO.respostas[i]]}</span>
                  )}
                </div>
                {pedeCite(i, resposta) && (
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-ink-2">
                      {p?.rotuloCite || "Cite a tarefa"}
                    </span>
                    <input
                      value={vv.cites[i]}
                      maxLength={300}
                      onChange={(e) =>
                        aoMudar({
                          ...vv,
                          cites: vv.cites.map((c, j) => (j === i ? e.target.value : c)),
                        })
                      }
                      className="h-9 rounded-md border border-border bg-surface px-3 text-[13px] outline-none focus:border-ink-3"
                    />
                  </label>
                )}
                {problema && (
                  <p className="flex items-start gap-2 rounded-md bg-amber-soft px-3 py-2 text-xs text-amber">
                    <TriangleAlert size={14} className="mt-px shrink-0" aria-hidden />
                    A própria planilha diz que esta pergunta “não pode ter Não” e avisa o gestor de
                    problema na aba VV.
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </Secao>
  );
}

/** A planilha pede "cite a tarefa" quando 1 a 3 são NÃO, e quando a 4 é SIM. */
function pedeCite(indice: number, resposta: RespostaVV): boolean {
  return indice < 3 ? resposta === "NAO" : resposta === "SIM";
}

/**
 * Seção do formulário. Clicar no título minimiza ou abre; a preferência fica
 * salva no navegador (localStorage) e vale para todos os orçamentos.
 */
function Secao({
  titulo,
  dica,
  acao,
  children,
}: {
  titulo: string;
  dica?: string;
  acao?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [minimizada, alternar] = useMinimizada(titulo);
  return (
    <section className="flex flex-col gap-3.5">
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <button
          type="button"
          onClick={alternar}
          aria-expanded={!minimizada}
          title={minimizada ? "Abrir seção" : "Minimizar seção"}
          className="-ml-1 flex items-center gap-1.5 rounded-md px-1 py-0.5 text-left hover:bg-surface-2"
        >
          {minimizada ? (
            <ChevronRight size={15} className="shrink-0 text-ink-3" aria-hidden />
          ) : (
            <ChevronDown size={15} className="shrink-0 text-ink-3" aria-hidden />
          )}
          <h2 className="text-[15px] font-semibold">{titulo}</h2>
        </button>
        {dica && <span className="text-xs text-ink-3">{dica}</span>}
        <span className="flex-1" />
        {!minimizada && acao}
      </header>
      {!minimizada && children}
    </section>
  );
}

function Lista({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-[11px] font-semibold tracking-[1px] text-ink-3">{titulo}</h3>
      <ul className="flex flex-col gap-1.5">{children}</ul>
    </section>
  );
}

function Campo({
  rotulo,
  valor,
  aoMudar,
  tipo = "text",
  mono,
  icone,
  erro,
  ajuda,
}: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  tipo?: "text" | "date" | "month";
  mono?: boolean;
  icone?: React.ReactNode;
  erro?: string | null;
  ajuda?: string;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="text-[13px] font-medium text-ink-2">{rotulo}</span>
      <span
        className={`flex h-10 items-center gap-2 rounded-md border bg-surface px-3 focus-within:border-ink-3 ${
          erro ? "border-red" : "border-border"
        }`}
      >
        {icone}
        <input
          type={tipo}
          value={valor}
          onChange={(e) => aoMudar(e.target.value)}
          inputMode={mono ? "numeric" : undefined}
          aria-invalid={erro ? true : undefined}
          autoComplete="off"
          className={`min-w-0 flex-1 bg-transparent text-sm outline-none ${mono ? "font-mono" : ""}`}
        />
      </span>
      <span className={`text-xs ${erro ? "text-red" : "text-ink-3"}`}>{erro ?? ajuda}</span>
    </label>
  );
}

function Caixa({
  marcada,
  aoMudar,
  rotulo,
  grande,
}: {
  marcada: boolean;
  aoMudar: () => void;
  rotulo?: string;
  grande?: boolean;
}) {
  return (
    <span className="relative grid shrink-0 place-items-center">
      <input
        type="checkbox"
        checked={marcada}
        onChange={aoMudar}
        aria-label={rotulo}
        className={`peer cursor-pointer appearance-none border-[1.5px] border-border bg-surface checked:border-ink checked:bg-ink ${
          grande ? "size-[18px] rounded-lg" : "size-4 rounded-md"
        }`}
      />
      <Check
        size={grande ? 12 : 11}
        className="pointer-events-none absolute hidden text-bg peer-checked:block"
        aria-hidden
      />
    </span>
  );
}

function BotaoLink({ aoClicar, children }: { aoClicar: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={aoClicar} className="text-xs font-medium whitespace-nowrap text-link">
      {children}
    </button>
  );
}
