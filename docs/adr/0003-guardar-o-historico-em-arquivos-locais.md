# 0003. Guardar o histórico de planilhas em arquivos locais, não em banco

- Status: aceito
- Data: 2026-12-04
- Decisores: Gabriel

## Contexto

O Gabriel quer que as planilhas geradas fiquem salvas e perguntou: banco ou
local? O ozoStation roda na máquina de cada pessoa, sem servidor e sem login
(a ideia de hospedar foi descartada porque repositórios, modelo e pasta de
saída são locais).

## Opções consideradas

1. **Arquivos locais** - cópia do `.xlsx` em `.dados/planilhas/` e registro em
   `.dados/orcamento.json`. Sem dependência nova. Contra: preso àquela máquina,
   sem busca elaborada.
2. **SQLite local** - consultas melhores, mas é dependência nativa a mais para
   instalar, e a planilha continuaria sendo arquivo ao lado do banco.
3. **Banco em servidor** - histórico compartilhado, mas exige servidor, login e
   mandar nomes de arquivos de repositórios da empresa para fora da máquina.

## Decisão

Opção 1. O volume é pequeno (uma planilha por mês por pessoa) e o que se quer é
reabrir a planilha e ver o que entrou nela, o que um JSON resolve.

## Consequências

- Positivas: nada novo para instalar; funciona offline; nada sai da máquina.
- Negativas: cada pessoa só vê o próprio histórico; trocar de computador perde
  o histórico, a menos que copie a pasta `.dados/`; as cópias ocupam cerca de
  500 KB cada e não são limpas sozinhas.
- Rever: se o time quiser histórico compartilhado, ou se o JSON passar de
  algumas centenas de registros.
