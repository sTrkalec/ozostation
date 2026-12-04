// Tipos e nomes dos sistemas, sem nada de Node: pode ser usado nas telas.

export type Plataforma = "mac" | "windows" | "linux" | "wsl";

export const NOME_PLATAFORMA: Record<Plataforma, string> = {
  mac: "macOS",
  windows: "Windows",
  linux: "Linux",
  wsl: "WSL (Linux dentro do Windows)",
};

/** Como se chama, em cada sistema, "mostrar o arquivo na pasta dele". */
export const ROTULO_MOSTRAR: Record<Plataforma, string> = {
  mac: "Mostrar no Finder",
  windows: "Mostrar na pasta",
  linux: "Abrir a pasta",
  wsl: "Mostrar na pasta",
};
