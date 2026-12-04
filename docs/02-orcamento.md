# 02. Orçamento de credenciamento

Tela: `/orcamento`. Substitui as perguntas do antigo `gerar-orcamento.sh`.

## Orçamentos (sessões)

Cada orçamento é uma **sessão**: normalmente uma por mês. A tela `/orcamento`
lista todas, da mais recente para a mais antiga, com o estado (rascunho ou
gerada). "Novo orçamento" cria uma sessão em branco, só com o **mês atual** e o
**autor** preenchidos, e abre a página dela (`/orcamento/<id>`).

Dentro da sessão, tudo que você preenche é salvo sozinho (rascunho): pode fechar
e voltar depois. As planilhas geradas ficam listadas na própria sessão, cada uma
com sua cópia. Rascunho que nunca gerou planilha pode ser excluído; sessão que
já gerou fica como histórico.

## Fluxo dentro de um orçamento

1. **Identificação:** OF e tarefa (só dígitos).
2. **Período e autor:** o mês de referência define as duas datas (dia 1 e último
   dia do mês); dá para ajustar cada uma. Só entram commits do autor entre elas.
3. **Checklist de V&V:** ver abaixo.
4. **Projetos:** marque os repositórios; em cada um, o tipo (Java/JavaScript) e
   as branches a conferir.
5. A cada mudança a prévia é refeita (350 ms de espera) e o rascunho é salvo.
6. "Gerar planilha" refaz a coleta, chama o Python, guarda a cópia e abre a
   confirmação com "Abrir no Excel" e "Mostrar no Finder".

## Checklist de V&V

A aba VV do modelo tem 4 perguntas, cada uma respondida com um X em SIM, NÃO ou
NA. O padrão continua sendo SIM, SIM, SIM, NÃO. Em "Ver perguntas e alterar" a
tela mostra o texto de cada pergunta, a que tipo de OF ela se aplica e a nota,
**lidos do próprio modelo**, e deixa trocar a resposta.

- Perguntas 1 a 3 com NÃO: aparece o campo "Cite a tarefa caso Não" e um aviso,
  porque a planilha marca "não pode ter Não" e alerta o gestor.
- Pergunta 4 com SIM: aparece o campo "Cite a tarefa caso Sim".
- O texto citado vai para a coluna G da linha da pergunta.

## Atualizar branches (git fetch)

O botão roda `git fetch --all` em todos os repositórios da pasta de projetos (4
por vez) e relê as branches. Serve para enxergar branches que existem no remoto
e ainda não no seu computador: elas aparecem com a etiqueta **remota**
(`origin/feature/x`) e podem ser marcadas como qualquer outra.

- É a única operação que escreve nos repositórios, e só nas referências do
  remoto: não troca de branch, não altera arquivos nem branches locais.
- Precisa de rede (e VPN, se o remoto exigir). Repositório que pede senha no
  terminal falha na hora em vez de travar; cada um tem 90 s de limite. As
  falhas aparecem numa lista, com o motivo.
- Do remoto só entram as branches **sem** correspondente local. Uma branch local
  desatualizada continua como está: fetch não a move.

## Perfil e itens do orçamento

Nem todo mundo usa as mesmas linhas da planilha, e quem baixa o projeto não tem
como adivinhar qual é o padrão. Por isso o **perfil** é perguntado uma vez,
**antes do primeiro orçamento**: enquanto nada foi salvo, a tela do Orçamento
mostra "Antes do primeiro orçamento: seu perfil" no lugar da lista.

- As **3 linhas de time ágil** (5.32.1 a 5.32.3, Qtd 2) já vêm marcadas para
  todo mundo, de qualquer área. Dá para mudar a quantidade ou tirar.
- **"Eu entrego código"** liga a contagem de arquivos criados/alterados pelos
  commits (seção Projetos e linhas de Java/JavaScript). Quem é de UX, análise ou
  testes desmarca.
- **Autor no git** (só para quem entrega código): vem do `git config --global
  user.email` e a pessoa confere. É o texto usado para achar os commits dela.
- **Outros itens que a pessoa sempre usa:** ela digita o número do item da
  planilha (ex.: `5.10.5`) ou uma palavra, e marca "Usar sempre".

Ao salvar, o perfil fica em `.dados/config.json` e o primeiro orçamento já abre
com esses itens. Depois ele pode ser mudado em Configurações (é o mesmo editor,
`components/perfil-editor.tsx`). Mudar o perfil não altera orçamentos que já existem.

Dentro de cada orçamento, a seção **Itens do orçamento** mostra esses itens e
deixa mudar quantidade e nome do artefato, remover, e **adicionar qualquer item
do catálogo** da planilha (os ~500 da aba "Dados") pela busca. Artefato vazio
vale o número da tarefa, como as linhas fixas sempre fizeram (as regras de
artefato estão em [05-artefatos.md](05-artefatos.md)). Cada mudança é salva na hora.

A busca compara palavras (sem acento e sem diferenciar maiúsculas) com código,
descrição, atividade, plataforma, disciplina e o texto "o que inclui". Não usa IA.

## Pontos e visão "como planilha"

A prévia mostra o total de **USTIBB** e o botão "Ver como planilha" abre uma
grade com as mesmas colunas da aba "Orçamento": ID, disciplina, atividade,
descrição, plataforma, unidade, Qtd, artefato, USTIBB unitário e total, tarefa.
O cálculo é o da planilha: total da linha = Qtd × USTIBB unitário; total geral =
soma. É uma reconstrução a partir do catálogo, não a planilha aberta: se algum
número divergir do Excel, vale o Excel.

## Gerar mais de uma vez no mesmo mês

O caso comum é entregar a mesma planilha duas vezes no mês (dia 14 e dia 29,
com mais commits). Isso se faz **no mesmo orçamento**: o botão vira "Gerar de
novo", a planilha da pasta de saída é substituída e o histórico do orçamento
ganha mais uma geração, numerada, com o que mudou em relação à anterior
(arquivos a mais, a menos, linhas). Ao pedir "Novo orçamento" com um do mês
atual já existente, a tela pergunta se é para continuar nele.

Excluir: uma geração (ícone de lixeira no histórico) ou o orçamento inteiro (na
lista), sempre com confirmação. As cópias guardadas vão para a Lixeira do macOS;
a planilha da pasta de saída não é apagada.

## Seções minimizáveis

Clicar no título de uma seção do formulário minimiza ou abre. A preferência fica
no navegador e vale para todos os orçamentos.

## Favoritos

A estrela em cada projeto marca favorito. Favoritos aparecem primeiro na lista;
"Só favoritos" esconde o resto e "Marcar favoritos" marca todos de uma vez.
Favorito é só atalho de organização: não muda o que entra na planilha. Fica em
`.dados/orcamento.json` e é salvo na hora (a tela muda antes e desfaz se o
salvamento falhar).

## Histórico

Cada geração grava duas coisas, só no computador de quem gerou:

- uma **cópia da planilha** em `.dados/planilhas/<id>.xlsx`, para ela não se
  perder se o arquivo da pasta de saída for apagado ou substituído;
- um **registro** dentro da sessão, com as linhas e a lista de arquivos de cada uma.

A sessão lista suas planilhas com "Abrir cópia" e "Mostrar no Finder". O Início
mostra as últimas. As cópias não são apagadas automaticamente (cerca de 500 KB
cada). Por que arquivo local e não banco: ADR 0003.

## Regras da planilha

- Primeiro os itens do orçamento, na ordem da lista; depois o contado pelos commits.
- Criação/Alteração: JavaScript 5.10.5 / 5.10.6, Java 5.10.9 / 5.10.10.
- Só status `A` e `M` do git; item no formato `projeto/arquivo#hash10`; duplicata removida.
- Sem branch marcada: usa a branch atual do repositório.
- Sem projeto: gera só os itens do orçamento + checklist V&V. Sem nenhuma linha, não gera.
- As linhas onde escrever são achadas pelos cabeçalhos do modelo ("Disciplina"
  na aba Orçamento, "Seq" na aba Artefato - Objeto, "1)" a "4)" na aba VV). Na
  rev 11 a lista de artefatos começa na linha 2; na rev 13, na linha 7.
- Saída: nome do modelo com `OF XXXXXX` trocado pela OF. Modelo renomeado, sem
  esse trecho: acrescenta ` OF <n>` antes de `.xlsx`. Se o arquivo já existir, é
  substituído (a tela avisa antes).

## Configuração e primeiro uso

| Item | Onde | Sugestão oferecida (se existir na máquina) |
|:--|:--|:--|
| Pasta dos projetos | Configurações | `~/Projects` |
| Modelo da planilha (arquivo ou pasta) | Configurações | o `FFSW-006 ... OF XXXXXX.xlsx` mais recente de `~/Downloads` |
| Pasta de saída | Configurações | `~/Downloads` |
| Autor no git | primeiro uso e Configurações | `git config --global user.email` |

Sem nada salvo, **todos esses campos começam vazios**. A sugestão aparece embaixo
do campo com um botão "Usar"; nada entra na configuração sem a pessoa clicar.

O que estiver faltando (pasta inexistente, modelo não achado, git/Python/openpyxl
ausentes, OF vazia) aparece em "O que falta para gerar" e bloqueia só o botão de
gerar; o resto da tela continua utilizável. Pasta de projetos vazia mostra um
cartão com atalho para Configurações.

## Diferenças para o script antigo do terminal

| Ponto | Script | ozoStation | Por quê |
|:--|:--|:--|:--|
| Pastas | fixas (`~/Projects`, `~/Downloads`) | configuráveis | outras pessoas usam |
| Período | do dia 1 do mês atual em diante | mês de referência, com início e fim editáveis | gerar o orçamento de um mês passado sem contar commits posteriores |
| V&V | sempre SIM, SIM, SIM, NÃO | esse é o padrão, mas editável | nem toda entrega tem as mesmas respostas |
| Branches | só locais | locais + remotas sem cópia local, com botão de fetch | conferir branch que ainda não foi baixada |
| `--since` | `AAAA-MM-01` | `AAAA-MM-01 00:00:00` | sem hora, o git usa a hora em que o comando roda e perde commits do começo do dia 1 |
| Autor | fixo no `.sh` | configurável | não deixar a chave no código |
| OF e tarefa | qualquer texto | só dígitos | viram nome de arquivo e argumento de comando |
| Tipo do projeto | pergunta sempre | sugere por `pom.xml`/`build.gradle`/`package.json` | menos cliques; continua editável |
| Estado | arquivos na pasta do script | `.dados/` do projeto | nada é lido de fora do projeto: quem instala começa do zero |

## O gerador Python

`python/gerar_orcamento.py` é o script original mais três opções (o uso antigo
pelo terminal continua valendo):

| Opção | Para quê |
|:--|:--|
| `--template <arquivo>` | usar este modelo em vez de procurar em `--downloads-dir` |
| `--saida <arquivo>` | gravar neste caminho |
| `--catalogo` | imprimir em JSON os textos dos 7 códigos (aba Dados) e as 4 perguntas da aba VV, e sair |
| `--linhas <arquivo.json>` | a lista livre de linhas `[{"codigo","qtd","itens":[...]}]`; é como o ozoStation gera |
| `--vv SIM,NA,SIM,NAO` | as 4 respostas do checklist (padrão `SIM,SIM,SIM,NAO`) |
| `--vv-cites '<json>'` | 4 textos para a coluna "Cite a tarefa" |

Ele edita o XML dentro do `.xlsx` em vez de salvar com openpyxl, porque o
openpyxl descarta a formatação condicional do modelo (explicado no cabeçalho do arquivo).

## O que falta

- Envio de email: falta decidir destinatário, texto e como enviar.
- "Abrir no Excel", "Mostrar no Finder" (inclusive os do histórico) e o seletor
  de pasta/arquivo não foram exercitados no teste automático, porque abrem
  janelas do macOS. O seletor de arquivo deixava todos os arquivos desabilitados
  por causa do filtro `of type {"xlsx"}`; o filtro foi removido e a extensão
  passou a ser conferida depois da escolha.
- A exclusão foi testada para uma geração; excluir o orçamento inteiro usa o mesmo
  caminho, mas não foi clicado no teste.
- A visão "como planilha" não mostra as abas "Artefato - Objeto" e "VV".
- A busca no catálogo é por palavras: sinônimos que não estão no texto não são achados.
- O fetch foi testado com um repositório de mentira e remoto local; não foi
  rodado contra os repositórios reais nem contra remoto que exige VPN ou senha.
- A coluna "Cite a tarefa" do V&V foi testada só na pergunta 4.
- Layout em tela menor (frame `09` do Pencil): as colunas empilham, mas não foi
  comparado ponto a ponto com o desenho.
- Uso fora do macOS não foi testado.
