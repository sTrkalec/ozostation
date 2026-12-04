# 0002. Trazer o gerador Python para o projeto e tornar tudo configurável

- Status: aceito
- Data: 2026-12-04
- Decisores: Gabriel

## Contexto

O ADR 0001 chamava o `gerar_orcamento.py` em `~/Scripts` do Gabriel e usava
pastas fixas. O Gabriel decidiu passar o ozoStation para colegas da empresa:
cada um tem os projetos, o modelo da planilha e o autor do git em lugares diferentes.

## Opções consideradas

1. **Manter caminhos fixos e pedir que cada um edite variáveis de ambiente** -
   zero código, mas ninguém configura isso sem ajuda.
2. **Tela de Configurações + gerador dentro do repositório** - quem clona tem
   tudo; a pessoa escolhe as pastas pela interface. Custo: o `.py` passa a ter
   duas cópias (a do projeto e a antiga em `~/Scripts`).
3. **Reescrever o gerador em TypeScript** - tira a dependência de Python, mas
   foi descartado no ADR 0001 pelo risco de corromper a planilha.

## Decisão

Opção 2. O script foi copiado para `python/gerar_orcamento.py` com as opções
`--template`, `--saida` e `--catalogo`. A configuração fica em
`.dados/config.json`, com palpites quando nada foi salvo e uma verificação que
vira texto na tela. A escolha de pasta usa o seletor nativo do macOS, aberto
pelo servidor local com `osascript`, porque o navegador não revela caminhos.

## Consequências

- Positivas: funciona em outra máquina sem editar código; a prévia mostra os
  textos reais do catálogo do modelo; nada pessoal no repositório.
- Negativas: o seletor e os botões de abrir são só macOS; Python + openpyxl
  continuam sendo pré-requisito (a tela avisa se faltarem); a cópia em
  `~/Scripts` do Gabriel não recebe as mudanças feitas aqui.
- Substitui a parte do ADR 0001 que dizia "o `.py` não é copiado".
- Rever: se alguém usar Windows/Linux, trocar `osascript`/`open` por
  equivalentes; se a dependência de Python incomodar, reavaliar a opção 3.
