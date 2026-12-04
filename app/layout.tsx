import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { Sidebar } from "@/components/sidebar";
import "./globals.css";

// Fontes do protótipo do Pencil. O next/font baixa na hora do build/dev e
// serve do próprio app: o navegador não chama o Google.
const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const SCRIPT_TEMA = `try{var t=localStorage.getItem("ozostation-tema");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export const metadata: Metadata = {
  title: { default: "ozoStation", template: "%s · ozoStation" },
  description: "Estação de trabalho: as pequenas ferramentas do dia a dia num lugar só.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${plexSans.variable} ${plexMono.variable} h-full antialiased`}
      // O script abaixo põe data-theme antes do React assumir: sem este aviso
      // o React reclamaria da diferença entre o HTML do servidor e o da tela.
      suppressHydrationWarning
    >
      <head>
        {/* Aplica o tema salvo antes da primeira pintura, para não piscar. */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className="flex min-h-full flex-col font-sans lg:h-full lg:flex-row lg:overflow-hidden">
        <Sidebar />
        <main className="flex min-w-0 flex-1 flex-col lg:h-full lg:overflow-hidden">{children}</main>
      </body>
    </html>
  );
}
