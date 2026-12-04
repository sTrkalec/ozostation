# 00. Guia de instalação

> Com o site já aberto, a página **Instalação** (menu lateral) faz o mesmo que
> este guia de forma interativa: mostra o que este computador já tem, dá os
> comandos para copiar e tem o botão "Verificar de novo". Este arquivo serve para
> chegar até lá: instalar o Node.js, baixar o projeto e abrir o site.

Para quem recebeu o ozoStation e quer rodar no próprio Mac. Leva uns 10 minutos.
Você instala três coisas uma única vez (git, Python e Node.js), baixa o projeto
e abre no navegador. Nada vai para servidor: tudo roda no seu computador.

> **Testado só em macOS.** Há suporte escrito para Windows, Linux e WSL (ver a
> seção "Windows, Linux e WSL" no fim), mas ainda sem teste nessas plataformas.
> Os passos abaixo são os do macOS; a página Instalação do site mostra os
> comandos do sistema em que ele está rodando.

## O que cada ferramenta faz aqui

| Ferramenta | Para que o ozoStation usa | Versão |
|:--|:--|:--|
| **git** | ler seus commits (só leitura) | qualquer recente |
| **Python 3** | preencher a planilha `.xlsx` | 3.8 ou mais novo |
| **openpyxl** | biblioteca Python que lê o modelo da planilha | 3.1 |
| **Node.js** | rodar o app (Next.js) | 20.9 no mínimo; use a LTS atual (26) |
| **Claude Code** (opcional) | responder no assistente (chat) do orçamento | instalado e com login feito |

## 1. git e Python (um comando)

No macOS os dois vêm nas Ferramentas de Linha de Comando da Apple. Abra o
Terminal e rode:

```bash
xcode-select --install
```

Aparece uma janela pedindo para instalar; aceite e espere terminar. Se a
resposta for "command line tools are already installed", já está pronto.

Confira:

```bash
git --version
```

```bash
python3 --version
```

Os dois devem responder com um número de versão (Python 3.8 ou mais).

## 2. Node.js

Baixe o instalador **LTS** em https://nodejs.org/pt/download e avance até o fim
(é um `.pkg` comum). Se você já usa `nvm` ou Homebrew, pode instalar por eles.

Confira (precisa ser 20.9 ou mais):

```bash
node --version
```

## 3. Baixar o projeto

Peça ao Gabriel o endereço do repositório e clone numa pasta sua:

```bash
git clone <endereço-do-repositório> ozostation
```

```bash
cd ozostation
```

Se você recebeu um `.zip` em vez do endereço, descompacte e entre na pasta pelo
Terminal com `cd`.

## 4. Instalar as dependências

Dentro da pasta do projeto, primeiro as do app:

```bash
npm install --registry=https://registry.npmjs.org/
```

O `--registry` faz o npm baixar do registro público, mesmo que seu computador
esteja configurado para um registro corporativo.

Depois a biblioteca Python, num ambiente isolado dentro do próprio projeto
(a pasta `.venv`, que o ozoStation usa sozinho quando existe):

```bash
python3 -m venv .venv
```

```bash
.venv/bin/python3 -m pip install openpyxl
```

Por que `.venv`: é a forma recomendada hoje de instalar biblioteca Python sem
mexer no Python do sistema, e evita o erro `externally-managed-environment` de
quem tem Python do Homebrew.

## 5. Abrir

```bash
npm run dev
```

Deixe esse Terminal aberto e acesse http://127.0.0.1:3000 no navegador.
Para fechar o ozoStation, volte ao Terminal e aperte `Ctrl + C`.

## 6. Primeiro uso

0. Abra **Orçamento de credenciamento**. Na primeira vez ele pergunta **seu
   perfil**: as 3 linhas de time ágil já vêm marcadas; diga se você entrega
   código (conta arquivos dos commits) e acrescente os números dos itens da
   planilha que sempre usa. Salve: o primeiro orçamento já abre.
1. No menu, abra **Configurações** para conferir as pastas.
2. **Pasta dos projetos:** clique em "Escolher pasta" e aponte a pasta que
   contém seus repositórios (cada repositório numa subpasta).
3. **Modelo da planilha:** "Escolher arquivo" e selecione o FFSW-006 em branco
   (`FFSW-006 ... OF XXXXXX.xlsx`). Se preferir, aponte a pasta onde ele fica:
   o ozoStation usa o mais recente.
4. **Pasta de saída:** onde a planilha pronta deve ser salva.
5. **Autor no git:** como você aparece nos seus commits (chave, nome ou email).
   Para descobrir, rode `git log -1 --format='%an <%ae>'` dentro de um repositório seu.
6. Clique em **Salvar configurações**. Cada item fica verde quando está certo.
   Na parte "Neste computador", git, Python 3 e openpyxl devem estar "ok".
7. Vá em **Orçamento de credenciamento**, preencha OF e tarefa, marque os
   projetos e clique em **Gerar planilha**.

## Atualizar para uma versão nova

Dentro da pasta do projeto:

```bash
git pull
```

```bash
npm install --registry=https://registry.npmjs.org/
```

Suas configurações ficam na pasta `.dados/` e não são apagadas pela atualização.

## Se algo der errado

| O que aparece | O que fazer |
|:--|:--|
| `command not found: node` ou `npm` | O Node não foi instalado, ou o Terminal estava aberto antes. Feche e abra o Terminal. |
| `npm install` demora e falha com erro de rede ou 401/403 | Faltou o `--registry=https://registry.npmjs.org/`. |
| Na tela: "openpyxl: falta" | Repita os dois comandos do `.venv` no passo 4, dentro da pasta do projeto, e recarregue a página. |
| Na tela: "Python 3: falta" ou "git: falta" | Refaça o passo 1 e reinicie o `npm run dev`. |
| `Port 3000 is in use` | Outro programa usa a porta. Rode `npm run dev -- -p 3001` e abra http://127.0.0.1:3001. |
| "Escolher pasta" não abre nada | A janela pode ter aberto atrás do navegador: procure no Dock. Ou cole o caminho no campo. |
| A lista de projetos mostra "não é repositório git" | A subpasta não tem `.git` ou ainda não tem nenhum commit. |
| "nenhum commit de … desde …" | O autor não bate com o dos seus commits, ou os commits estão em outra branch. Confira o autor (passo 6.5) e marque a branch certa. |
| O modelo aparece como "não encontrado" | Em Configurações, aponte direto o arquivo `.xlsx` em vez da pasta. |

## O que o ozoStation faz e não faz no seu computador

- Lê seus repositórios com `git log`, `git branch` e `git rev-parse`. Não faz
  checkout, commit nem altera nada neles.
- Grava só a planilha na pasta de saída que você escolheu e a pasta `.dados/`
  dentro do projeto (suas configurações e o histórico).
- Atende só em `127.0.0.1`: outras máquinas da rede não conseguem acessar.
- Não envia dados para lugar nenhum.

## Windows, Linux e WSL

O site detecta o sistema e adapta o que consegue. Nada disto foi testado fora
do macOS: é o comportamento esperado, escrito a partir da documentação.

| | macOS | Windows | Linux | WSL |
|:--|:--|:--|:--|:--|
| Comando do Python | `python3` | `python` | `python3` | `python3` |
| Python do ambiente isolado | `.venv/bin/python3` | `.venv\Scripts\python.exe` | `.venv/bin/python3` | `.venv/bin/python3` |
| Botão "Escolher pasta/arquivo" | Finder | janela do Windows (PowerShell) | não tem: digite o caminho | janela do Windows, com o caminho convertido por `wslpath` |
| Abrir a planilha / mostrar na pasta | `open` | Explorador de Arquivos | `xdg-open` | Explorador de Arquivos, com o caminho convertido |
| Excluir geração | cópia vai para a Lixeira | apaga a cópia | apaga a cópia | apaga a cópia |
| Claude Code (para o ozo) | npm ou instalador | **winget** (`winget install Anthropic.ClaudeCode`) | npm ou instalador | npm ou instalador, dentro do WSL |

### Para subir no Windows

1. Instale o **Node.js** LTS (instalador de https://nodejs.org) e o **Git para
   Windows** (`winget install --id Git.Git -e`).
2. Abra o **PowerShell**, clone o projeto e entre na pasta.
3. `npm install --registry=https://registry.npmjs.org/` e depois `npm run dev`.
4. Abra http://127.0.0.1:3000 e vá em **Instalação**: ela mostra os comandos do
   Windows para Python e openpyxl e confere o que já está instalado.

Pontos de atenção no Windows:

- No instalador do Python, marque **"Add python.exe to PATH"**. Sem isso o
  comando `python` não existe e o site acusa "Python 3: falta".
- Instale o Claude Code pelo **winget**, não pelo npm. O ozo chama o programa
  `claude.exe`; a instalação pelo npm cria só um atalho `claude.cmd`, que ele
  não consegue executar.
- Depois de criar o `.venv` ou instalar um programa, **feche e abra de novo** o
  PowerShell e o `npm run dev`: o site só enxerga programas novos ao iniciar.
- O WSL é outro mundo: git, Python e Node de dentro do WSL não são os do
  Windows. Rode tudo de um lado só.

### No WSL (Ubuntu/Debian)

- **`python3 -m venv` falha dizendo que o `ensurepip` não está disponível:** o
  Python do Ubuntu vem sem o suporte a ambiente isolado. Instale antes com
  `sudo apt update && sudo apt install -y python3-venv python3-pip` e repita o
  comando. A página Instalação mostra esse passo junto do openpyxl.
- Os botões de escolher pasta e de abrir a planilha chamam programas do Windows
  (`powershell.exe`, `explorer.exe`) e convertem o caminho com `wslpath`. Uma
  pasta do Windows aparece no ozoStation como `/mnt/c/...`.
- Foi relatado por quem testou no WSL (04/12/2026): o site sobe, detecta o
  sistema e acha git e Python. O seletor de pasta e o aviso do `venv` foram
  acrescentados depois desse teste e ainda não foram conferidos lá.
