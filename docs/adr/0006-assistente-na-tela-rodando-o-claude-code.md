# 0006. Assistente na tela, rodando o Claude Code instalado na máquina

- Status: aceito
- Data: 2026-12-04
- Decisores: Gabriel

## Contexto

O ADR 0005 colocou o chat fora do site: a pessoa conversava numa sessão do
Claude Code ligada ao servidor MCP. O Gabriel quer perguntar **no site** ("o
site deve fazer tudo") e sugeriu rodar o Claude no terminal por baixo.

## Opções consideradas

1. **O servidor roda `claude -p`** (Claude Code em modo não interativo) com o
   nosso MCP e repassa a resposta à tela. Sem chave de API: usa o login que a
   pessoa já tem. Custo: exige o Claude Code instalado; cada pergunta abre um
   processo e demora 10 a 40 s.
2. API da Anthropic direto do servidor. Mais rápido e com mais controle, mas
   cada pessoa precisaria de chave de API paga e de um lugar para guardá-la.
3. Modelo local (Ollama). Nada sai da máquina, mas instalação pesada e
   respostas mais fracas.
4. Manter só o MCP (ADR 0005). Sem trabalho novo, mas o chat fica em outra janela.

## Decisão

Opção 1. O processo roda numa pasta temporária vazia, sem ferramentas próprias
(`--tools ""`), só com o MCP do ozoStation (`--strict-mcp-config`,
`--allowedTools` com as 8 ferramentas), com instruções próprias
(`--system-prompt`) e a pergunta pela entrada padrão. A conversa continua com
`--resume <id>`. A saída `stream-json` é traduzida em eventos simples (passo,
texto, fim) e enviada à tela em fluxo. O MCP direto do Claude Code continua disponível.

## Consequências

- Positivas: o chat fica dentro do orçamento, mostra o que está buscando e
  atualiza a lista e os pontos quando adiciona; nenhuma credencial no projeto.
- Negativas: depende de um programa externo e do formato de saída dele, que pode
  mudar entre versões; pergunta lenta; consome o plano do Claude de quem usa; a
  pergunta, os itens do catálogo e os dados do orçamento vão para a nuvem do
  Claude; as instruções globais da pessoa (`~/.claude/CLAUDE.md`) ainda são
  carregadas pelo Claude Code, embora ele não tenha ferramentas para agir fora
  do orçamento.
- Rever: se a lentidão incomodar ou o formato de saída quebrar, avaliar o SDK de
  agentes ou a API direta (opção 2); se pedirem para o assistente gerar a
  planilha, é decisão nova.
