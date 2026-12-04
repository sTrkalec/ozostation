# 0004. Organizar o orçamento em sessões por mês e permitir git fetch sob demanda

- Status: aceito
- Data: 2026-12-04
- Decisores: Gabriel

## Contexto

O orçamento tinha uma tela única que lembrava só a última seleção, e um
histórico solto de planilhas. O Gabriel pediu: (1) trabalhar por sessão, uma
por mês, com cada uma guardando o que foi gerado, e orçamento novo abrindo só
com mês e autor; (2) um botão para dar fetch em todos os projetos e ver as
branches atualizadas; (3) poder alterar o V&V. Até aqui a regra era "git só leitura".

## Opções consideradas

Sessões:
1. **Sessão como unidade** (`Sessao` = entradas + gerações), rascunho salvo
   sozinho. Custo: migrar o histórico antigo e mudar as rotas.
2. Manter a tela única e só filtrar o histórico por mês. Menos mudança, mas não
   guarda o que foi preenchido em cada mês nem permite dois orçamentos abertos.

Fetch:
1. **`git fetch --all` só no clique**, listando também as branches que só
   existem no remoto. Escreve apenas em `refs/remotes`.
2. `git pull` / atualizar as branches locais. Descartado: mexe na árvore de
   trabalho e pode dar conflito no repositório da pessoa.
3. Não oferecer; a pessoa roda fetch no terminal. É o que existia.

## Decisão

Sessões pela opção 1 e fetch pela opção 1. O período passou a ter data final
(`--until`), porque o orçamento de um mês passado não pode contar commits
posteriores. As respostas do V&V viraram parâmetro do gerador (`--vv`), com o
padrão antigo. O fetch é a única exceção à regra de leitura, sempre iniciado
pela pessoa, sem `--prune`, com limite de tempo e sem pedir senha.

## Consequências

- Positivas: cada mês fica guardado com o que entrou nele; dá para retomar um
  rascunho; branches novas do remoto aparecem sem sair da tela.
- Negativas: o ozoStation passa a escrever (pouco) nos repositórios; branch
  local desatualizada continua desatualizada, o que pode confundir; o arquivo
  de estado mudou de formato (a leitura migra o formato antigo sozinha).
- Rever: se pedirem para atualizar as branches locais, é decisão nova, com os
  riscos da opção 2.
