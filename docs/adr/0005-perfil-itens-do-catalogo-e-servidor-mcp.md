# 0005. Perfil com linhas padrão, itens livres do catálogo e servidor MCP dentro do app

- Status: aceito
- Data: 2026-12-04
- Decisores: Gabriel

## Contexto

O orçamento sempre gerava as 3 linhas de time ágil e as de Java/JavaScript: o
padrão de um desenvolvedor. O Gabriel vai passar o ozoStation a colegas de outras
áreas (UX, por exemplo), que não usam nenhuma dessas linhas e não sabem qual é o
"padrão". Ele também quer contar a uma IA o que fez no mês e receber sugestão de
itens do catálogo da planilha, com o código.

## Opções consideradas

Linhas:
1. **Itens livres por sessão + perfil configurável.** Toda linha é um item do
   catálogo; o perfil diz quais já vêm. O gerador Python passa a receber a lista pronta.
2. Manter as fixas e só permitir "linhas extras". Menos mudança, mas quem não é
   dev continuaria tendo de remover as fixas todo mês.

Chat:
1. **Servidor MCP dentro do app** (rota HTTP), usando o Claude que a pessoa já
   tem. Sem chave de API, sem tela de chat, reaproveita `lib/`.
2. Chat embutido com API de IA. Exige chave e custo por pessoa.
3. IA local (Ollama). Nada sai da máquina, mas instalação pesada e respostas piores.
4. Servidor MCP como processo separado (stdio). Exigiria build próprio, porque o
   código usa os atalhos de import do Next.

## Decisão

Linhas pela opção 1; chat pela opção 1. A busca no catálogo é lexical, feita em
`lib/orcamento/busca.ts`, e serve tanto à tela quanto ao MCP: quem interpreta a
frase da pessoa é o modelo, a busca só recupera candidatos. O MCP é uma Route
Handler (`/api/mcp`) com o SDK oficial em modo sem sessão; só oferece leitura e
edição dos itens do rascunho. Os itens saíram do rascunho automático da tela e
ganharam ações próprias, para a tela e o MCP não se sobrescreverem.

## Consequências

- Positivas: serve a qualquer área; o que a prévia mostra é exatamente o que o
  Python recebe; a busca funciona sem IA para quem não tem Claude.
- Negativas: com MCP, catálogo e dados do orçamento vão para a nuvem do Claude
  (cada pessoa decide se conecta); o MCP só existe com o app aberto; duas
  dependências novas (`@modelcontextprotocol/sdk`, `zod`); a tela faz uma
  consulta leve a cada 5 s para enxergar mudanças vindas do chat.
- Rever: se a busca lexical deixar passar itens demais, avaliar busca semântica
  local; se pedirem para gerar pelo chat, é decisão nova (ação com efeito no disco).
