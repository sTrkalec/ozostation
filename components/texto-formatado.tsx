import { Fragment } from "react";

// Mostra a resposta do assistente com formatação leve: parágrafos, listas com
// hífen ou número, **negrito** e `código`. É um leitor pequeno e próprio, de
// propósito: monta elementos React direto, sem injetar HTML vindo do modelo.

type Bloco =
  | { tipo: "paragrafo"; linhas: string[] }
  | { tipo: "lista"; ordenada: boolean; itens: string[] };

const MARCADOR = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)$/;

function emBlocos(texto: string): Bloco[] {
  const blocos: Bloco[] = [];
  for (const bruta of texto.split("\n")) {
    const linha = bruta.replace(/^#{1,6}\s+(.*)$/, "**$1**"); // título vira linha em negrito
    const ultimo = blocos[blocos.length - 1];
    const m = linha.match(MARCADOR);
    if (m) {
      const ordenada = m[1] !== undefined;
      if (ultimo?.tipo === "lista" && ultimo.ordenada === ordenada) ultimo.itens.push(m[2]);
      else blocos.push({ tipo: "lista", ordenada, itens: [m[2]] });
    } else if (!linha.trim()) {
      // linha em branco: fecha o parágrafo (o próximo texto abre outro)
      if (ultimo?.tipo === "paragrafo" && ultimo.linhas.length > 0) {
        blocos.push({ tipo: "paragrafo", linhas: [] });
      }
    } else if (ultimo?.tipo === "paragrafo") {
      ultimo.linhas.push(linha);
    } else if (ultimo?.tipo === "lista" && /^\s{2,}\S/.test(linha)) {
      // linha recuada logo depois de um item: continuação do item
      ultimo.itens[ultimo.itens.length - 1] += ` ${linha.trim()}`;
    } else {
      blocos.push({ tipo: "paragrafo", linhas: [linha] });
    }
  }
  return blocos.filter((b) => (b.tipo === "lista" ? b.itens.length > 0 : b.linhas.length > 0));
}

/** **negrito** e `código` dentro de uma linha. */
function EmLinha({ texto }: { texto: string }) {
  const partes = texto.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  return (
    <>
      {partes.map((p, i) =>
        p.startsWith("**") && p.endsWith("**") ? (
          <strong key={i} className="font-semibold">
            {p.slice(2, -2)}
          </strong>
        ) : p.startsWith("`") && p.endsWith("`") ? (
          <code key={i} className="rounded bg-surface px-1 py-px font-mono text-[12px]">
            {p.slice(1, -1)}
          </code>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

export function TextoFormatado({ texto }: { texto: string }) {
  return (
    <div className="flex flex-col gap-2.5 text-[13px] leading-[19px] break-words">
      {emBlocos(texto).map((bloco, i) => {
        if (bloco.tipo === "paragrafo") {
          return (
            <p key={i}>
              {bloco.linhas.map((linha, j) => (
                <Fragment key={j}>
                  {j > 0 && <br />}
                  <EmLinha texto={linha} />
                </Fragment>
              ))}
            </p>
          );
        }
        const Lista = bloco.ordenada ? "ol" : "ul";
        return (
          <Lista
            key={i}
            className={`flex flex-col gap-2 pl-4 marker:text-ink-3 ${bloco.ordenada ? "list-decimal" : "list-disc"}`}
          >
            {bloco.itens.map((item, j) => (
              <li key={j} className="pl-0.5">
                <EmLinha texto={item} />
              </li>
            ))}
          </Lista>
        );
      })}
    </div>
  );
}
