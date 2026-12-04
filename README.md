# ozoStation

Estação de trabalho: as pequenas ferramentas do dia a dia num front só, rodando
no seu computador, sem login. A primeira ferramenta é o **Orçamento de
credenciamento**, que monta a planilha FFSW-006 do mês a partir dos seus commits.

## Status

| Ferramenta | Situação |
|:--|:--|
| Orçamento (planilha FFSW-006) | funcionando: projetos/branches, prévia, gerar, abrir; modelos rev 11 e rev 13 |
| Orçamentos por mês (sessões) | funcionando: lista, novo, rascunho salvo sozinho, planilhas de cada um |
| Checklist de V&V | funcionando: mostra as perguntas do modelo e deixa trocar as respostas |
| Atualizar branches (git fetch) | funcionando: botão que busca no remoto em todos os repositórios |
| Página de instalação | funcionando: confere git, Python, openpyxl e Claude Code, ensina a instalar e verifica de novo |
| Configurações e primeiro uso | funcionando: pastas, modelo, autor, checagem de git/Python |
| Histórico de planilhas | funcionando: cópia de cada planilha gerada, dentro do orçamento que a gerou |
| Perfil (linhas padrão) | funcionando: dev, outra área ou lista própria de itens do catálogo |
| Itens do catálogo no orçamento | funcionando: busca nos ~500 itens da planilha, quantidade e artefato |
| Pontos e visão "como planilha" | funcionando: USTIBB por linha e total, grade com as colunas da aba Orçamento |
| Assistente (chat na tela do orçamento) | funcionando: você conta o que fez e ele acha o item no catálogo e adiciona; precisa do Claude Code instalado ([docs/04-mcp.md](docs/04-mcp.md)) |
| Servidor MCP | funcionando: as mesmas ferramentas, para usar direto do Claude Code |
| Projetos favoritos | funcionando: estrela na lista, favoritos primeiro |
| Tema claro / escuro / sistema | funcionando: seletor no rodapé do menu |
| Envio de email do orçamento | ainda não existe (aparece como "em breve") |
| Servidor MCP | ideia, ainda não existe |

## Instalação

Nunca rodou? Siga o **[guia de instalação](docs/00-instalacao.md)**: ele mostra
como instalar git, Python e Node.js, baixar o projeto e fazer o primeiro uso.

Desenvolvido e testado no **macOS**. Há suporte escrito, ainda sem teste, para
Windows, Linux e WSL: veja a seção no fim do guia e a página **Instalação** do
próprio site, que mostra os comandos do sistema em que está rodando.

Resumo para quem já tem git, Python 3.8+ e Node.js 20.9+ (macOS):

```bash
npm install --registry=https://registry.npmjs.org/
```

```bash
python3 -m venv .venv
```

```bash
.venv/bin/python3 -m pip install openpyxl
```

```bash
npm run dev
```

Abra http://127.0.0.1:3000. O `--registry` evita que o npm use um registro
corporativo configurado no seu `~/.npmrc`. O `.venv` é opcional se o `python3`
do sistema já tiver o `openpyxl`.

## Primeiro uso

1. Abra **Configurações** (canto inferior do menu).
2. Escolha a **pasta dos projetos** (a que contém seus repositórios git).
3. Aponte o **modelo da planilha**: o arquivo `.xlsx` FFSW-006 em branco, ou a
   pasta onde ele fica (vale o `FFSW-006 ... OF XXXXXX.xlsx` mais recente).
4. Escolha a **pasta de saída** e informe seu **autor no git** (chave, nome ou
   email que aparece nos seus commits).
5. Salve. A tela mostra em verde o que está certo e em vermelho o que falta,
   inclusive git, Python e openpyxl.

Sem configurar nada, os campos ficam em branco. Se `~/Projects`, `~/Downloads`
ou o email do git existirem, aparecem como sugestão com um botão "Usar". O que
faltar aparece no Orçamento em "O que falta para gerar", com link para Configurações.

## Só local, de propósito

O app lê seus repositórios e executa `git`, `python3`, `open` e `osascript`.
Por isso sobe em `127.0.0.1`: ninguém na rede consegue acessar. **Não publique
este app**: ele não tem login e não faria sentido fora do seu computador.
Suas configurações ficam em `.dados/`, que não vai para o git.

## Outros comandos

`npm test` (funções puras), `npm run lint`, `npm run build`.

## Documentação

- [docs/00-instalacao.md](docs/00-instalacao.md): guia de instalação e primeiro uso, para quem recebeu o projeto.
- [docs/01-arquitetura.md](docs/01-arquitetura.md): como as peças se falam.
- [docs/02-orcamento.md](docs/02-orcamento.md): regras do orçamento e configuração.
- [docs/05-artefatos.md](docs/05-artefatos.md): o que vai na coluna "Nome do Artefato/Objeto" e o que ainda falta mapear.
- [docs/04-mcp.md](docs/04-mcp.md): o assistente da tela e o servidor MCP.
- [docs/03-prototipo-pencil.md](docs/03-prototipo-pencil.md): prompt usado no Pencil e como o desenho virou código.
- [docs/adr/](docs/adr/README.md): decisões de arquitetura.
- [AGENTS.md](AGENTS.md): instruções para agentes de IA.
