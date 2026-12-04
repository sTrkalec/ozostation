# 0001. Chamar o gerar_orcamento.py existente a partir de um app Next local

- Status: aceito
- Data: 2026-12-04
- Decisores: Gabriel

## Contexto

O orçamento era gerado por `gerar-orcamento.sh` (perguntas no terminal) +
`gerar_orcamento.py` (edita o XML dentro do .xlsx para não perder a formatação
condicional que o openpyxl descarta ao salvar). O Gabriel quer um front com
preview, o ozoStation, que vai receber outras ferramentas depois.

## Opções consideradas

1. **Next local + Python atual** - reescreve só a parte interativa do `.sh` em
   TypeScript e chama o `.py` como está. Pró: a parte frágil, que já funciona,
   não é tocada. Contra: depende de python3 + openpyxl e de um caminho fora do repo.
2. **Tudo em TypeScript** - uma linguagem só. Contra: reescrever a edição do
   zip/XML e revalidar contra o Excel, com risco de corromper a planilha.
3. **Só servidor MCP** - rápido, mas sem tela nem preview visual.

## Decisão

Opção 1. O valor está na tela e no preview; a geração do xlsx já está resolvida.
A lógica fica em `lib/orcamento/`, separada da tela, para um MCP poder reusar.
O app roda só em `127.0.0.1`, porque executa comandos nesta máquina.
Email fica para a fase 2.

## Consequências

- Positivas: planilha idêntica à do script; pouco código novo; preview antes de gravar.
- Negativas: duas linguagens; o preview replica em TS a ordem das linhas do
  Python (`montarLinhas`), então mudança lá exige ajuste aqui.
- Rever: se o `.py` passar a ser mantido só pelo ozoStation, trazê-lo para o
  repositório; se o email entrar, novo ADR sobre como enviar.
