const LOCAL = /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/;

/**
 * Só aceita chamada feita a este computador por este computador. Barra duas
 * coisas: um site aberto no navegador tentando chamar o servidor local
 * (Origin de outro endereço) e "DNS rebinding" (Host que não é local).
 * Usado pelas rotas de /api, que não têm a proteção das Server Actions.
 */
export function chamadaLocal(request: Request): boolean {
  if (!LOCAL.test(request.headers.get("host") ?? "")) return false;
  const origem = request.headers.get("origin");
  if (!origem) return true; // clientes que não são navegador não mandam Origin
  try {
    return LOCAL.test(new URL(origem).host);
  } catch {
    return false;
  }
}

/** Endereço deste próprio servidor (mesma porta em que a chamada chegou). */
export function enderecoLocal(request: Request, caminho: string): string {
  const porta = (request.headers.get("host") ?? "").split(":").pop();
  return `http://127.0.0.1:${/^\d+$/.test(porta ?? "") ? porta : "3000"}${caminho}`;
}
