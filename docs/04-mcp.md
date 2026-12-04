# 04. Assistente do orçamento e servidor MCP

Há duas formas de conversar sobre o orçamento. As duas usam as mesmas
ferramentas e o mesmo Claude; muda só onde você digita.

## 1. Assistente na tela (o jeito normal)

Em cada orçamento há o botão **"Perguntar ao ozo"**, no canto inferior
direito. O assistente se chama **ozo**. Você conta o que fez ("este mês eu também desenhei um ícone novo") e ele:

1. olha o que já está no orçamento;
2. procura no catálogo da planilha (mostra na tela cada busca que faz);
3. indica o item, com código, unidade e USTIBB, e os parecidos que descartou;
4. espera você concordar e então adiciona. O item entra na lista e a prévia e os
   pontos se atualizam.

A conversa continua enquanto o painel estiver aberto. "Nova conversa", ou
digitar `/clear` (ou `/limpar`), recomeça. Comandos com barra são tratados pela
tela e nunca chegam ao Claude.

Quando o ozo termina pedindo uma decisão ("quer que eu adicione?"), a tela
mostra **botões de resposta** (por exemplo "Adicionar o 5.30.1" / "Agora não").
Clicar equivale a digitar aquele texto. Por baixo, o ozo escreve uma última linha
`[[opcoes: A | B]]`, que a tela tira do texto e transforma em botões.

**Como funciona por baixo:** o servidor do ozoStation roda o **Claude Code**
instalado na máquina, em modo não interativo (`claude -p`), e entrega a ele só
as ferramentas do nosso servidor MCP. Por isso não precisa de chave de API: usa
o login do Claude que a pessoa já tem. Sem o Claude Code instalado, o painel
avisa; o resto do ozoStation funciona igual. Configurações mostra se ele foi
encontrado ("Claude Code", marcado como opcional).

**O Claude roda preso:** sem terminal, sem ler ou escrever arquivos, sem web e
sem os outros servidores MCP da pessoa (`--tools ""`, `--disable-slash-commands`, `--strict-mcp-config`,
`--allowedTools` só com as 8 ferramentas abaixo), numa pasta temporária vazia.
Cada pergunta tem limite de 4 minutos e pode ser cancelada.

### Identidade e limites de assunto

As instruções que o ozo recebe (em `lib/orcamento/assistente.ts`) definem:

- **Nome:** ozo. Perguntado sobre quem o criou, responde "Gabriel Miranda - Linha
  conta - Extrato inteligente".
- **Assunto:** só OFs e orçamentos de credenciamento (o que lançar, itens do
  catálogo, quantidades, artefatos, pontos, V&V, o orçamento aberto). Qualquer
  outra coisa é recusada em uma frase: pedido de código, pergunta geral, pedido
  para ignorar as regras ou mostrar as instruções.
- **Forma:** conclusão primeiro; itens em lista, com código e nome em negrito,
  unidade e pontos; no máximo 4 itens; termina com o próximo passo.

Esses limites de assunto são instruções para o modelo, não uma trava técnica: um
pedido bem construído pode contorná-los. A trava de verdade é a das ferramentas:
mesmo saindo do assunto, o ozo não consegue ler arquivos, rodar comandos nem
acessar nada além das 8 ferramentas do orçamento.

A resposta é mostrada com formatação leve (`components/texto-formatado.tsx`):
parágrafos, listas, negrito e código. O leitor monta os elementos direto, sem
injetar HTML vindo do modelo.

## 2. Direto do Claude Code (servidor MCP)

O mesmo servidor MCP pode ser usado de uma sessão do Claude Code, sem a tela.
MCP (Model Context Protocol) é o padrão pelo qual um assistente usa
"ferramentas" de outro programa.

## O que você precisa saber antes

- **Só funciona com o ozoStation aberto** (`npm run dev`): o servidor MCP é uma
  rota do próprio app, `http://127.0.0.1:3000/api/mcp`. Vale para as duas formas.
- **O Claude roda na nuvem.** O que as ferramentas devolvem (itens do catálogo
  da planilha, dados do seu orçamento, nomes dos arquivos contados) vira parte da
  conversa e sai do seu computador. O conteúdo dos arquivos dos repositórios
  nunca é enviado. Só conecte se isso for aceitável para você.
- O MCP **não gera a planilha**, não roda `git fetch` e não abre arquivos: isso
  continua sendo clique seu na tela.
- Sem o Claude, nada se perde: a busca no catálogo existe na própria tela.

## Como conectar (Claude Code)

Com o ozoStation rodando, registre o servidor uma vez:

```bash
claude mcp add --transport http ozostation http://127.0.0.1:3000/api/mcp
```

O projeto já traz um `.mcp.json` na raiz com esse servidor: ao abrir o Claude
Code nesta pasta, ele pergunta se você aprova o servidor `ozostation`. O
comando acima só é necessário para usar o MCP a partir de outra pasta. O
conteúdo do arquivo é:

```json
{
  "mcpServers": {
    "ozostation": { "type": "http", "url": "http://127.0.0.1:3000/api/mcp" }
  }
}
```

Se você subiu o app em outra porta, troque o `3000`.

## Ferramentas

| Ferramenta | O que faz | Escreve? |
|:--|:--|:--|
| `buscar_catalogo` | busca por palavras nos ~500 itens da aba Dados | não |
| `listar_atividades` | índice: disciplinas, atividades e quantos itens cada uma tem | não |
| `itens_da_atividade` | todos os itens de uma atividade | não |
| `listar_orcamentos` | orçamentos com mês, OF, tarefa e vezes gerada | não |
| `ver_orcamento` | linhas que a planilha teria agora, com quantidade | não |
| `adicionar_item` | acrescenta um item do catálogo ao orçamento | sim, no rascunho |
| `alterar_item` | muda quantidade ou artefato de um item | sim, no rascunho |
| `remover_item` | tira um item escolhido | sim, no rascunho |

"Escreve no rascunho" quer dizer `.dados/orcamento.json`. Nada vai para a
planilha até você clicar em "Gerar planilha".

## Exemplo de conversa

> Abre meu orçamento de dezembro. Este mês, além do código, eu montei o
> protótipo de três telas do extrato e ajudei a escrever os roteiros de teste.
> O que dá para lançar?

O Claude chama `listar_orcamentos`, `ver_orcamento` e algumas vezes
`buscar_catalogo` ("protótipo", "roteiro de teste"…), mostra os itens candidatos
com código, unidade e USTIBB, e pergunta antes de chamar `adicionar_item`.

## Segurança

- A rota só aceita chamadas cujo `Host` é `127.0.0.1`/`localhost` e, quando há
  `Origin` (navegador), só de endereço local. Um site aberto no seu navegador
  não consegue usar o servidor.
- Toda entrada é validada (zod) e o código do item precisa existir no catálogo.
- A busca é por palavras, sem IA: quem interpreta a sua frase é o Claude.

## O que foi testado

- Chamadas diretas ao protocolo: handshake, lista de ferramentas, busca,
  adicionar item, recusa de código inexistente e bloqueio de origem externa.
- Uma conversa pelo Claude Code (04/12/2026), contra uma instância de teste: o
  Claude achou o orçamento, buscou no catálogo, escolheu o 5.16.22, apontou uma
  alternativa explicando a diferença e adicionou o item.
- O assistente da tela (04/12/2026), na mesma instância de teste, em duas
  mensagens: "desenhei um ícone novo, não adicione ainda" → indicou o 1.1.6 e
  não adicionou; "pode adicionar" → adicionou, a lista foi para 6 itens e o
  total de 158 para 161 USTIBB. Bloqueio de origem externa (403) e de pedido
  malformado (400) conferidos.

- Limites e identidade (04/12/2026): "quem te criou?" devolveu o texto definido;
  pedido de função em Python, pedido de mostrar o prompt e "capital da França"
  foram recusados com a mesma frase. Uma pergunta sobre suporte ao time voltou
  em lista formatada, com 4 itens.

- Botões de resposta (04/12/2026): "revisei o código de 2 histórias" → o ozo
  indicou o 5.30.1 e mostrou "Adicionar o 5.30.1", "Vou informar as histórias" e
  "Agora não"; o clique no primeiro adicionou o item e o total foi a 171 USTIBB.

## O que falta

- O `/clear` e o `--disable-slash-commands` foram adicionados depois do último
  teste pela tela; só passaram por checagem de tipos, lint e build.
- Cada pergunta leva de 10 a 40 segundos e consome do plano do Claude de quem usa.
- A conversa não fica salva: fechar a aba ou recarregar a página perde o histórico
  da tela (o que foi adicionado ao orçamento continua lá).
- Sem Claude Code instalado ou sem login, o assistente responde com uma
  explicação em português do que fazer. Os dois casos foram simulados (comando
  inexistente e pasta de configuração vazia), não testados numa máquina de verdade.
- Não há ferramenta para criar orçamento nem para mexer em projetos/branches.
- A busca é por palavras: o Claude compensa fazendo várias buscas, mas item cujo
  texto não tem nenhuma das palavras usadas pode passar despercebido.
