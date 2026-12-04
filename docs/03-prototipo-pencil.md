# 03. Protótipo no Pencil

O visual do ozoStation é decidido no Pencil. O arquivo é o `untitled.pen` na
raiz do projeto (criptografado: abra pelo app do Pencil ou pelo MCP dele).

## Como o desenho virou código

| No Pencil | No código |
|:--|:--|
| Variáveis (`bg`, `surface`, `ink-2`, `blue-soft`, `java-bg`...), temas claro/escuro | tokens de mesmo nome em `app/globals.css` |
| Fontes IBM Plex Sans / Mono | `next/font` em `app/layout.tsx` |
| Ícones Lucide | pacote `lucide-react` |
| Frames `01` a `09` | `app/page.tsx` e `app/orcamento/` |

Mudou o desenho: atualize os tokens e as telas. Diferenças conscientes: a prévia
usa os códigos e textos reais do modelo (o Pencil inventou `CRI-JS` etc.), o
menu ganhou "Configurações", e essa tela não tem frame (segue os componentes do DS).

## Prompt usado

Descreve **o que o ozoStation faz**, não como deve parecer: cores, tipografia,
layout e componentes são decisão do Pencil.

```text
Quero o protótipo de um app web chamado "ozoStation".

O QUE É
É a minha estação de trabalho pessoal: um lugar só onde ficam as pequenas
ferramentas que eu uso no dia a dia como desenvolvedor. Hoje cada uma é um
script de terminal que fica me fazendo perguntas; quero trocar isso por telas.
Só eu uso, roda no meu computador, não tem login nem cadastro. Vai começar
com uma ferramenta e ganhar outras com o tempo, então precisa de uma forma de
navegar entre ferramentas e de uma tela inicial que liste as que existem.
Interface em português do Brasil.

PRIMEIRA FERRAMENTA: ORÇAMENTO DE CREDENCIAMENTO
Todo mês eu preencho uma planilha Excel de orçamento (modelo FFSW-006)
listando o que entreguei. A ferramenta monta essa planilha sozinha a partir
dos meus commits do mês.

O que eu informo:
- Número da OF e número da tarefa (obrigatórios, só dígitos; vêm preenchidos
  com os da última vez).
- A partir de que data contar os commits (padrão: dia 1 do mês atual).
- Meu autor no git (vem preenchido).
- Quais projetos entram. A ferramenta lista os repositórios da minha máquina
  (uns 15) e eu marco vários; pastas que não são repositório git aparecem, mas
  não podem ser marcadas. Posso não marcar nenhum.
- Para cada projeto marcado: o tipo (java ou javascript, um só; vem sugerido)
  e quais branches conferir (uma ou várias; um projeto pode ter dezenas de
  branches com nomes longos; a branch atual vem marcada e é identificada).
- A seleção da última vez já vem marcada quando abro a tela.

O que a ferramenta me mostra antes de gerar (preview, atualiza sozinho a cada
mudança, e demora um instante para atualizar):
- O nome do arquivo que será criado na pasta Downloads, e um alerta se já
  existir um com esse nome (ele será substituído).
- As linhas que a planilha terá. Cada linha tem um código, um título e uma
  quantidade. Sempre existem 3 linhas fixas (códigos 5.32.1, 5.32.2 e 5.32.3,
  quantidade 2). Conforme os commits, aparecem até mais 4: Criação JavaScript,
  Alteração JavaScript, Criação Java e Alteração Java, em que a quantidade é o
  número de arquivos.
- Para as linhas de Criação/Alteração, a lista dos arquivos contados (podem
  ser dezenas, com caminhos longos, cada um com um pedaço do hash do commit).
  Preciso conseguir conferir essa lista sem ela tomar a tela.
- Totais (quantas linhas, quantos arquivos).
- Um lembrete fixo de que o checklist de V&V vai marcado SIM, SIM, SIM, NÃO.
- Avisos, por exemplo: "nenhum commit seu neste projeto desde tal data" ou
  "não achei o modelo da planilha na pasta Downloads".

Ações:
- Gerar a planilha. Só pode quando OF e tarefa estão válidos e o modelo
  existe; quando não pode, quero ver o que está faltando.
- Depois de gerar: confirmação com o nome do arquivo e as opções de abrir a
  planilha no Excel ou mostrar o arquivo no Finder.
- Se der erro ao gerar, mostrar a mensagem do erro.

Situações que a tela precisa cobrir: carregando; nenhum projeto marcado (gera
só as 3 linhas fixas); vários projetos marcados; preview atualizando; faltam
dados obrigatórios; planilha gerada com sucesso; erro.

PARA DEPOIS (não precisa desenhar agora, mas deixe espaço)
- Enviar a planilha por email direto da ferramenta, logo depois de gerar.
- Outras ferramentas de trabalho entrando na estação.

O visual é com você: quero algo moderno, bonito e agradável de usar todo mês.
Uso principalmente no notebook, mas deve funcionar em tela menor.
```
