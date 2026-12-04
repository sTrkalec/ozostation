# 01. Arquitetura

O ozoStation é um app Next.js que roda **só no computador de quem usa**. O
navegador mostra a tela; o servidor Node do Next é quem tem acesso ao disco, ao
`git` e ao Python.

```
Navegador (127.0.0.1:3000)
   │  Server Action (POST na própria página; o Next confere Origin x Host)
   ▼
app/orcamento/actions.ts        prévia, gerar, abrir
app/configuracoes/actions.ts    salvar configuração, abrir seletor de pasta
   ▼
lib/orcamento/
   config.ts   .dados/config.json, palpites, verificação, seletor nativo (osascript)
   estado.ts   .dados/orcamento.json: última escolha, OF/tarefa, histórico
   git.ts      execFile("git", ...) somente leitura na pasta de projetos
   parse.ts    funções puras: ler git log, montar linhas, pontos, validar entrada
   busca.ts    função pura: busca por palavras no catálogo da planilha
   assistente.ts  roda `claude -p` preso às ferramentas do MCP e traduz a saída em eventos
   gerar.ts    contexto das telas, prévia, geração, abrir arquivo
   ▼
python/gerar_orcamento.py       preenche o .xlsx (e lê o catálogo para a prévia)
```

## Telas

| Rota | O que faz | Frame no `untitled.pen` |
|:--|:--|:--|
| `/` | saudação, ferramentas, últimas gerações | `01 Início` |
| `/orcamento` | lista de orçamentos (sessões) e "Novo orçamento" | não tem frame: segue os componentes do DS |
| `/orcamento/[id]` | um orçamento: formulário, V&V, prévia, gerar, planilhas já geradas | `02` a `09 Orçamento · …` |
| `/configuracoes` | pastas, modelo, autor, perfil (linhas padrão), checagem do ambiente | não tem frame: segue os componentes do DS |
| `/instalacao` | o que este computador tem, como instalar o que falta, botão de verificar | não tem frame: segue os componentes do DS |
| `/api/mcp` | servidor MCP (só POST, só chamadas locais): ver [04-mcp.md](04-mcp.md) | não é tela |
| `/api/assistente` | chat da tela: roda o Claude Code por baixo e devolve a resposta em fluxo | não é tela |

## Por que assim

- **Server Component para ler, Server Action para agir.** Não existe API REST:
  uma Server Action é uma função do servidor que a tela chama direto, e o Next
  recusa chamadas vindas de outro site.
- **Cache Components (padrão do Next 16.5).** Menu e títulos são HTML estático;
  o que depende do disco fica dentro de `<Suspense>`, depois de `await connection()`.
- **Configuração em arquivo, sem palpite silencioso.** Sem nada salvo, `lerConfig()`
  devolve tudo em branco; `sugerirConfig()` olha o que existe na máquina e a tela
  oferece como sugestão. `verificar()` confere cada item e devolve frases prontas,
  rodando os programas (`git`, `python3`, `claude`) a cada abertura da tela: esse
  resultado nunca é gravado.
- **Seletor de pasta pelo servidor.** Navegador não entrega o caminho real de uma
  pasta. Como o servidor roda na mesma máquina, ele abre o seletor nativo do
  macOS com `osascript` e devolve o caminho. Sempre há o campo de texto como alternativa.
- **Lógica em `lib/`, fora das telas.** Permite um servidor MCP reusar
  `montarPrevia`/`gerarPlanilha` no futuro.
- **Registro de ferramentas** em `lib/ferramentas.ts`: menu e tela inicial leem dali.

## Sistemas operacionais

`lib/plataforma.ts` detecta macOS, Windows, Linux ou WSL e o resto do código
pergunta a ele: qual comando de Python usar, onde fica o `.venv`, como abrir um
arquivo, se existe seletor de pasta e se há lixeira. O Python sempre roda com
saída em UTF-8 (`PYTHONUTF8=1`), porque no Windows o padrão do console quebra os
acentos do catálogo. A tabela por sistema está em
[00-instalacao.md](00-instalacao.md#windows-linux-e-wsl). Só o macOS foi testado.

## Arquivos locais (`.dados/`, fora do git)

| Arquivo | Conteúdo |
|:--|:--|
| `config.json` | `pastaProjetos`, `modelo`, `pastaSaida`, `autor`, `linhasPadrao`, `contaCommits` |
| `orcamento.json` | as sessões (cada orçamento: mês, OF, tarefa, período, autor, projetos, V&V e as planilhas geradas, com linhas e arquivos) e os favoritos |
| `planilhas/<id>.xlsx` | cópia de cada planilha gerada; `<id>` é o horário, ex. `20261204-153444` |

Preferências só de tela ficam no `localStorage` do navegador, não em `.dados/`:
o tema (`ozostation-tema`) e as seções minimizadas (`ozostation-secoes-minimizadas`).

## Tema

O seletor (`components/tema.tsx`) grava `light` ou `dark` no `localStorage` e no
atributo `data-theme` do `<html>`; "Sistema" remove os dois e vale o
`prefers-color-scheme`. Um script pequeno no `<head>` (`app/layout.tsx`) aplica o
tema salvo antes da primeira pintura, para a tela não piscar. Em
`app/globals.css` o bloco escuro aparece duas vezes (por atributo e por media
query) com os mesmos valores: mudou um, mude o outro.

Python usado: `.venv/bin/python3` do projeto quando existe (criado no guia de
instalação), senão o `python3` do sistema. Variáveis de ambiente, só para teste:
`OZOSTATION_DADOS` (troca a pasta `.dados`) e `OZOSTATION_PYTHON` (força um executável).

## Segurança

- Servidor preso em `127.0.0.1` (`package.json`).
- `execFile` sem shell; projeto e branch só valem se estiverem na listagem real
  da pasta; OF/tarefa só dígitos; autor e data com formato conferido.
- "Abrir" recebe só o identificador de uma geração; o caminho sai do registro salvo.
- `git fetch` só roda quando a pessoa clica, com `GIT_TERMINAL_PROMPT=0` (não
  fica esperando senha) e limite de 90 s por repositório.
- O gerador recusa gravar por cima do próprio modelo.
