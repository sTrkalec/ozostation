import os from "node:os";
import type { Plataforma } from "./plataforma-tipos";

export type { Plataforma } from "./plataforma-tipos";

/**
 * Em que sistema o servidor do ozoStation está rodando. O WSL (Linux dentro do
 * Windows) se apresenta como "linux", mas deixa o nome da Microsoft na versão
 * do kernel e uma variável de ambiente própria.
 */
export function detectarPlataforma(): Plataforma {
  if (process.platform === "darwin") return "mac";
  if (process.platform === "win32") return "windows";
  if (process.env.WSL_DISTRO_NAME || /microsoft/i.test(os.release())) return "wsl";
  return "linux";
}

export const plataforma = detectarPlataforma();
