// Roda com `npm test` (node --test). O Node 24 executa TypeScript direto,
// então não precisa de Jest/Vitest para testar funções puras.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  arquivosVazios,
  limitesDoMes,
  montarLinhas,
  nomeDoMes,
  nomeDaSaida,
  parseGitLog,
  separarItem,
  ustibbDaLinha,
  ustibbTotal,
  unicosOrdenados,
} from "./parse.ts";

const LOG = [
  "commit: #0123456789abcdef0123456789abcdef01234567",
  "",
  "A\tsrc/Novo.java",
  "M\tsrc/Velho.java",
  "commit: #fedcba9876543210fedcba9876543210fedcba98",
  "",
  "M\tpom.xml",
  "D\tsrc/Apagado.java",
  "R100\tsrc/a.java\tsrc/b.java",
].join("\n");

test("parseGitLog separa A de M, ignora o resto e corta o hash em 10", () => {
  const r = parseGitLog(LOG, "proj");
  assert.deepEqual(r.criacao, ["proj/src/Novo.java#0123456789"]);
  assert.deepEqual(r.alteracao, ["proj/src/Velho.java#0123456789", "proj/pom.xml#fedcba9876"]);
});

test("parseGitLog com saída vazia", () => {
  assert.deepEqual(parseGitLog("", "proj"), { criacao: [], alteracao: [] });
});

test("unicosOrdenados remove o commit visto em duas branches", () => {
  assert.deepEqual(unicosOrdenados(["b#1", "a#1", "b#1"]), ["a#1", "b#1"]);
});

test("montarLinhas sem projeto: só as 3 fixas com qtd 2", () => {
  const linhas = montarLinhas("1567544", arquivosVazios());
  assert.deepEqual(
    linhas.map((l) => [l.codigo, l.qtd, l.itens]),
    [
      ["5.32.1", 2, ["1567544"]],
      ["5.32.2", 2, ["1567544"]],
      ["5.32.3", 2, ["1567544"]],
    ],
  );
});

test("montarLinhas segue a ordem do Python (quem tem criação vem primeiro)", () => {
  const arquivos = arquivosVazios();
  arquivos.javascript.alteracao = ["app/a.js#1"];
  arquivos.java.criacao = ["api/A.java#2", "api/B.java#2"];
  arquivos.java.alteracao = ["api/C.java#3"];
  const linhas = montarLinhas("1", arquivos).filter((l) => !l.fixa);
  assert.deepEqual(
    linhas.map((l) => [l.codigo, l.qtd]),
    [
      ["5.10.9", 2],
      ["5.10.10", 1],
      ["5.10.6", 1],
    ],
  );
});

test("montarLinhas usa o texto do catálogo do modelo, em uma linha", () => {
  const catalogo = { "5.32.1": { atividade: "Times\nÁgeis", descricao: "Participar em\n“ritos”" } };
  const [primeira, segunda] = montarLinhas("1", arquivosVazios(), catalogo);
  assert.equal(primeira.titulo, "Participar em “ritos”");
  assert.equal(primeira.atividade, "Times Ágeis");
  assert.equal(segunda.atividade, null);
});

test("nomeDaSaida nunca devolve o nome do próprio modelo", () => {
  assert.equal(nomeDaSaida("meu-modelo.xlsx", "9"), "meu-modelo OF 9.xlsx");
});

test("separarItem divide caminho e hash", () => {
  assert.deepEqual(separarItem("p/a#b.ts#abc123"), { caminho: "p/a#b.ts", hash: "abc123" });
});

test("nomeDaSaida troca o XXXXXX pela OF", () => {
  assert.equal(nomeDaSaida("FFSW-006 BR rev 11.0_OF XXXXXX.xlsx", "123"), "FFSW-006 BR rev 11.0_OF 123.xlsx");
});

test("limitesDoMes acha o último dia, inclusive em fevereiro bissexto", () => {
  assert.deepEqual(limitesDoMes("2026-11"), { desde: "2026-11-01", ate: "2026-11-30" });
  assert.deepEqual(limitesDoMes("2028-02"), { desde: "2028-02-01", ate: "2028-02-29" });
  assert.deepEqual(limitesDoMes("2026-12"), { desde: "2026-12-01", ate: "2026-12-31" });
});

test("nomeDoMes escreve o mês por extenso", () => {
  assert.equal(nomeDoMes("2026-11"), "Novembro de 2026");
  assert.equal(nomeDoMes(""), "Sem mês");
});

test("montarLinhas com itens do perfil: usa o artefato, ou a tarefa quando vazio", () => {
  const itens = [
    { id: "a", codigo: "1.1.5", qtd: 3, artefato: "Protótipo do extrato" },
    { id: "b", codigo: "5.32.1", qtd: 2, artefato: "" },
  ];
  const catalogo = { "1.1.5": { atividade: "UX", descricao: "Produzir protótipo", unidade: "Por tela", ustibb: "20" } };
  const linhas = montarLinhas("777", arquivosVazios(), catalogo, itens);
  assert.deepEqual(
    linhas.map((l) => [l.codigo, l.titulo, l.qtd, l.itens, l.itemId, l.ustibb]),
    [
      ["1.1.5", "Produzir protótipo", 3, ["Protótipo do extrato"], "a", "20"],
      ["5.32.1", "Times Ágeis: facilitação, aceleração e participação", 2, ["777"], "b", undefined],
    ],
  );
});

test("montarLinhas com lista vazia de itens: nenhuma linha manual (perfil sem padrão)", () => {
  assert.deepEqual(montarLinhas("777", arquivosVazios(), null, []), []);
});

test("ustibb: total da linha = qtd x unitário, e a soma ignora linha sem valor", () => {
  assert.equal(ustibbDaLinha({ qtd: 3, ustibb: "20" }), 60);
  assert.equal(ustibbDaLinha({ qtd: 3, ustibb: "0.35" }), 1.05);
  assert.equal(ustibbDaLinha({ qtd: 3, ustibb: undefined }), null);
  assert.equal(ustibbTotal([{ qtd: 3, ustibb: "20" }, { qtd: 2, ustibb: "0.5" }, { qtd: 9 }]), 61);
});
