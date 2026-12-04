import assert from "node:assert/strict";
import { test } from "node:test";
import { buscarNoCatalogo, normalizar, resumirCatalogo } from "./busca.ts";

const item = (codigo: string, descricao: string, atividade = "Plataforma Distribuída", detalhe = "") => ({
  codigo,
  disciplina: "IMPLEMENTAÇÃO DE SOFTWARE",
  atividade,
  plataforma: "-",
  descricao,
  unidade: "Por objeto",
  ustibb: "1",
  detalhe,
});

const CATALOGO = [
  item("5.10.5", "Criação JavaScript"),
  item("5.10.6", "Alteração JavaScript"),
  item("5.10.9", "Criação de objetos de Integração e Negócio Java"),
  item("1.1.5", "Produzir protótipo de software", "UX - Usabilidade", "Subir as telas no Figma"),
];

test("normalizar tira acento, caixa e pontuação", () => {
  assert.equal(normalizar("Criação de Protótipo!"), "criacao de prototipo");
});

test("busca ignora acento e acha pela descrição", () => {
  assert.deepEqual(buscarNoCatalogo(CATALOGO, "criacao javascript").map((i) => i.codigo)[0], "5.10.5");
});

test("busca acha pelo código e pelo texto de detalhe", () => {
  assert.deepEqual(buscarNoCatalogo(CATALOGO, "5.10.9").map((i) => i.codigo), ["5.10.9"]);
  assert.deepEqual(buscarNoCatalogo(CATALOGO, "figma").map((i) => i.codigo), ["1.1.5"]);
});

test("frase de chat: palavras vazias saem e basta bater metade", () => {
  const r = buscarNoCatalogo(CATALOGO, "hoje eu fiz um protótipo de telas").map((i) => i.codigo);
  assert.deepEqual(r, ["1.1.5"]);
});

test("consulta vazia ou só com palavras vazias não devolve nada", () => {
  assert.deepEqual(buscarNoCatalogo(CATALOGO, "  de a o "), []);
});

test("resumirCatalogo agrupa atividades por disciplina", () => {
  const [d] = resumirCatalogo(CATALOGO);
  assert.deepEqual(d.atividades, [
    { atividade: "Plataforma Distribuída", itens: 3 },
    { atividade: "UX - Usabilidade", itens: 1 },
  ]);
});
