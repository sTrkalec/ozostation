# 05. O que vai em "Nome do Artefato/Objeto"

Cada linha da planilha tem a coluna **Nome do Artefato/Objeto** (e a aba
"Artefato - Objeto" repete cada artefato numa linha própria). O que se escreve
ali **depende do item**, e hoje o ozoStation só conhece duas regras. Este
documento registra o que é sabido e o que falta descobrir.

## O que o ozoStation faz hoje

| Tipo de item | O que vai no artefato | De onde vem |
|:--|:--|:--|
| Linhas de time ágil (5.32.1, 5.32.2, 5.32.3) | o **número da tarefa** | campo "Número da tarefa" do orçamento |
| Criação/Alteração de JavaScript (5.10.5, 5.10.6) e de Java (5.10.9, 5.10.10) | um por arquivo: **`projeto/caminho/arquivo#hash`**, com os 10 primeiros caracteres do hash do commit | `git log` do autor no período |
| Qualquer outro item do catálogo | o texto que a pessoa digitar no campo "Artefato"; **vazio = número da tarefa** | digitado na tela ou enviado pelo chat (MCP) |

A terceira linha é um chute razoável, não uma regra confirmada: como a maioria
dos itens usa o número da tarefa, esse é o valor quando o campo fica vazio.

## O que pode acontecer (e ainda não está mapeado)

Existem cerca de 500 itens no catálogo e é certo que vários têm regra própria
de artefato. Exemplos do que falta saber:

- **Itens de UX** (protótipo, ícone, tela): o artefato é o link do Figma? O nome
  da tela? O número da tarefa?
- **Itens de teste**: nome do roteiro, do caso de teste, do arquivo de teste?
- **Outras linguagens e plataformas** além de Java e JavaScript: seguem o mesmo
  formato `arquivo#hash`? A quais códigos correspondem?
- **Itens contados "por grupo"** (ex.: "por grupo de até 10 telas"): um artefato
  por grupo ou um por tela?
- A planilha rev 13 confere, na aba "Artefato - Objeto", se o texto tem quebra de
  linha ou tabulação e se o `#` está na posição esperada (colunas "Texto Contém
  Tabulação/Quebra de Linha" e "Situação da #"). Isso sugere que o formato com
  `#hash` de 10 caracteres é esperado para artefatos de código, mas não diz o que
  vale para os demais.

Enquanto isso não for levantado, **quem preenche é a pessoa**: o campo "Artefato"
de cada item aceita texto livre e a planilha gerada recebe exatamente esse texto.

## Como isso deve evoluir

1. Levantar com cada área (dev, UX, análise, testes) qual é o artefato de cada
   item que ela usa, e registrar aqui numa tabela "código → regra".
2. Com as regras conhecidas, o ozoStation pode sugerir ou preencher o artefato
   sozinho (como já faz para as linhas de time ágil e para Java/JavaScript), e
   avisar quando o texto não segue o formato esperado.
3. Para outras linguagens, acrescentar o tipo em `CODIGOS_LINGUAGEM`
   (`lib/orcamento/parse.ts` e `python/gerar_orcamento.py`) e na escolha de tipo
   do projeto.

Nada disso está implementado. Ao receber um caso novo, registre-o aqui antes de
mexer no código.
