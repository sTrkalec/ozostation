<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# ozoStation: instruções para agentes

Front local (Next.js 16.5, App Router, React 19.3, Tailwind 4) que reúne
ferramentas de trabalho. Nasceu para o Gabriel e é passado para colegas, então
**nada pode depender da máquina dele**. Este arquivo é o canônico; `CLAUDE.md`
só o inclui. As regras gerais do Gabriel (`~/.claude/CLAUDE.md`) valem aqui.

## Antes de mexer

1. `docs/01-arquitetura.md` e `docs/02-orcamento.md`. Mudou pré-requisito ou
   passo de instalação: atualize `docs/00-instalacao.md` no mesmo diff.
2. `docs/adr/`: decisões tomadas. Não reabra sem motivo novo.
3. A doc do Next que vale é a de `node_modules/next/dist/docs/` (bloco acima).
4. O visual vem do `untitled.pen` (Pencil). Leia pelo MCP do Pencil, nunca com Read/Grep.

## Comandos

- `npm run dev` (127.0.0.1:3000), `npm test`, `npm run lint`, `npm run build`.
- Instalar pacote: sempre `--registry=https://registry.npmjs.org/`.

## Regras

- **App só local.** Nunca troque o `-H 127.0.0.1` dos scripts nem proponha deploy:
  as Server Actions executam `git`, `python3`, `open` e `osascript` nesta máquina.
- **Nada de caminho fixo.** Pasta de projetos, modelo, pasta de saída e autor vêm
  de `lerConfig()` (`lib/orcamento/config.ts`), que a pessoa edita em `/configuracoes`.
  Dado pessoal (chave, autor, caminhos) nunca entra no código: fica em `.dados/`.
- **Tudo que pode faltar vira pendência legível**, não tela quebrada: `verificar()`
  devolve os itens e a tela mostra "O que falta para gerar" com link para Configurações.
- **Comando externo só com `execFile`** (argumentos em array, sem shell) e só
  depois de validar a entrada (`lib/orcamento/parse.ts`; projeto e branch precisam
  estar na listagem real da pasta).
- **`python/gerar_orcamento.py` é a única fonte da regra da planilha** (ADR 0002).
  Mudou a ordem ou os códigos lá: ajuste `montarLinhas` para o preview bater.
  Não reescreva a edição do xlsx em TypeScript (ADR 0001).
- **`git` é só leitura** (`log`, `for-each-ref`, `rev-parse`, `config`), com uma
  exceção: `git fetch --all`, só no clique do botão "Atualizar branches" (ADR 0004).
  Nunca checkout, pull, merge, commit ou qualquer coisa que mexa na árvore de
  trabalho ou em branch local. Escrita permitida fora isso: a planilha na pasta
  de saída e `.dados/` deste projeto. Nunca em `~/Scripts`.
- **Não rode o fetch nos repositórios reais do usuário para testar.** Monte um
  repositório de mentira com remoto local numa pasta temporária.
- **Número de linha da planilha nunca é fixo.** O layout muda entre revisões do
  modelo (rev 11 x rev 13): `ler_layout()` no Python acha as linhas pelos
  cabeçalhos. Recebeu modelo novo: gere com ele numa pasta temporária e confira.
- **Nenhuma linha é fixa no código.** O que entra na planilha são os itens da
  sessão (vindos do perfil, da tela ou do MCP) + o contado pelos commits. O
  Python recebe a lista pronta (`--linhas`); a prévia e a geração usam o mesmo
  `montarLinhas`, então o que a tela mostra é o que sai.
- **Nada específico de sistema fora de `lib/plataforma.ts`.** Comando de Python,
  caminho do `.venv`, seletor de pasta, abrir arquivo e lixeira mudam por sistema
  (`plataforma`: mac, windows, linux, wsl). Só o macOS foi testado: não afirme que
  funciona em outro sem alguém ter rodado lá. Em tela (Client Component) importe
  de `lib/plataforma-tipos.ts`, que não usa Node.
- **Nada vem de fora do projeto.** O ozoStation não lê `~/Scripts` nem nenhum
  arquivo do script antigo do Gabriel: quem instala começa do zero, com palpites
  só do `git config` e das pastas comuns.
- **Perfil antes do primeiro orçamento.** `criarSessao` não cria nada enquanto
  `config.json` não existir; a tela mostra `PrimeiroUso`. As 3 linhas de time
  ágil são o padrão de qualquer perfil.
- **Regra de artefato varia por item** (`docs/05-artefatos.md`). Só duas são
  conhecidas. Não invente formato para os outros: pergunte ao Gabriel.
- **Itens da sessão não entram no rascunho automático**: têm ações próprias,
  porque o MCP também escreve neles. A tela relê a cada 5 s.
- **Assistente (`lib/orcamento/assistente.ts`)**: roda `claude -p` com
  `--tools ""`, `--strict-mcp-config` e `--allowedTools` só com as ferramentas do
  ozoStation. Nunca afrouxe isso (nada de Bash, leitura de arquivo ou outro MCP)
  nem use `--permission-mode bypassPermissions`. O nome (ozo), a resposta de
  "quem te criou" e o limite de assunto (só OFs e orçamentos) estão em
  `instrucoes()`: mudou o texto, teste de novo as recusas. A pergunta vai pela entrada
  padrão, não como argumento. Não teste contra os dados reais do usuário.
- **MCP (`app/api/mcp/route.ts`)**: só ferramentas de leitura e de itens do
  orçamento; gerar planilha, fetch e abrir arquivo ficam fora. Toda ferramenta
  nova valida a entrada com zod e chama função de `lib/`. Não remova a checagem
  de Host/Origin. Não escreva `.mcp.json` nem configuração de agente sem pedido.
- **Orçamento = sessão** (`Sessao` em `lib/orcamento/types.ts`). A tela salva o
  rascunho sozinha a cada mudança (`acaoAtualizar`); geração fica dentro da sessão.
- **Não teste gerando na pasta real do usuário.** Suba com `OZOSTATION_DADOS`
  apontando para uma pasta temporária contendo um `config.json` de teste.
  Se já houver `next dev` rodando, use `next build` + `next start -p <outra porta>`.
- **Cache Components está ligado.** Leitura de disco fica num componente async
  dentro de `<Suspense>`, depois de `await connection()` (ver `app/orcamento/page.tsx`).
- Leitura em Server Component, escrita/ação em Server Action (`app/<rota>/actions.ts`),
  lógica em `lib/<ferramenta>/`. Funções puras em arquivo sem import de Node, com teste.
- **O visual é do Pencil.** Cores só pelos tokens de `app/globals.css`, que têm os
  nomes das variáveis do `untitled.pen` (`bg-surface`, `text-ink-2`, `bg-blue-soft`...).
  Cuidado: `blue` é a cor da ação principal (quase preto), o azul de link é `link`.
  Ícones: `lucide-react`. Fontes: IBM Plex Sans/Mono. Prompt para o Pencil só
  descreve função (`docs/03-prototipo-pencil.md`).
- **Tema:** o bloco escuro de `app/globals.css` existe duas vezes (por `data-theme`
  e por media query). Token novo ou alterado entra nos três blocos.
- **Rota com parâmetro** (`/orcamento/[id]`): `params` e `usePathname()` só dentro
  de `<Suspense>`, senão o build falha (ver `components/sidebar.tsx`).
- **Histórico é local** (`.dados/orcamento.json` + `.dados/planilhas/`, ADR 0003).
  Não proponha banco sem um motivo novo (ex.: histórico compartilhado do time).
- Interface em português do Brasil. Nada de dado fictício nas telas.
- Ferramenta nova: entrada em `lib/ferramentas.ts` + pasta `app/<rota>` + `lib/<ferramenta>` + doc em `docs/`.
