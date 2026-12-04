// Registro das ferramentas do ozoStation. Ferramenta nova = uma entrada aqui
// + uma pasta em app/<rota>. O menu lateral e a tela inicial leem desta lista.

export type Ferramenta = {
  rota: string;
  nome: string;
  descricao: string;
};

export const ferramentas: Ferramenta[] = [
  {
    rota: "/orcamento",
    nome: "Orçamento de credenciamento",
    descricao: "Monta a planilha FFSW-006 do mês a partir dos seus commits.",
  },
];
