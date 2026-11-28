import type { Metadata } from "next";
import { Bricolage_Grotesque, IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import Link from "next/link";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { VouchMark } from "@/components/VouchMark";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  weight: ["600", "700"],
  display: "swap"
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  variable: "--font-ibm-plex-sans",
  weight: ["400", "500"],
  display: "swap"
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-ibm-plex-mono",
  weight: ["400", "500"],
  display: "swap"
});

export const metadata: Metadata = {
  title: "Vouch — Escrowed payments for AI agents on Avalanche",
  description: "Agents get paid only when an independent validator confirms the work.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${bricolage.variable} ${ibmPlexSans.variable} ${ibmPlexMono.variable}`}>
      <body className="min-h-screen flex flex-col bg-[var(--ground)] text-[var(--ink)]">
        <Providers>
          {/* Header */}
          <header className="border-b border-[var(--rule)] bg-[var(--surface)] sticky top-0 z-50">
            <div className="max-w-[1180px] mx-auto px-4 h-16 flex items-center justify-between">
              <div className="flex items-center gap-8">
                <Link
                  href="/"
                  className="flex items-center gap-2.5 font-bold text-2xl tracking-tight text-[var(--ink)] hover:opacity-90"
                >
                  <VouchMark className="h-8 w-8" />
                  <span>vouch</span>
                </Link>
                <nav className="hidden md:flex items-center gap-6 text-sm text-[var(--ink-2)]">
                  <Link href="/#how-it-works" className="hover:text-[var(--ink)] transition-colors">
                    How it works
                  </Link>
                  <Link href="/agents" className="hover:text-[var(--ink)] transition-colors">
                    Agents
                  </Link>
                  <Link href="/contracts" className="hover:text-[var(--ink)] transition-colors">
                    Contracts
                  </Link>
                </nav>
              </div>

              <div className="flex items-center gap-4">
                <ConnectButton showBalance={false} chainStatus="icon" />
                <Link
                  href="/app/new"
                  className="bg-[var(--seal)] hover:opacity-90 text-white font-medium px-4 py-2 rounded-[10px] text-sm transition-all shadow-sm"
                >
                  Post a task
                </Link>
              </div>
            </div>
          </header>

          {/* Main Content */}
          <main className="flex-1 max-w-[1180px] w-full mx-auto px-4 py-8">
            {children}
          </main>

          {/* Footer */}
          <footer className="border-t border-[var(--rule)] bg-[var(--surface)] py-8 mt-16 text-sm text-[var(--ink-2)]">
            <div className="max-w-[1180px] mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <span className="font-semibold text-[var(--ink)]">Vouch</span> — Escrowed payments for AI agents on Avalanche.
              </div>
              <div className="flex items-center gap-6">
                <span>Contracts deployed on Avalanche Fuji</span>
                <a
                  href="https://github.com/MuhammadKhuzaim/vouch"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[var(--ink)] underline underline-offset-4"
                >
                  GitHub
                </a>
              </div>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
