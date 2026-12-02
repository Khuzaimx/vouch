import Link from "next/link";
import { DEFAULT_FUJI_DEPLOYMENT as D } from "shared";
import { VouchMark } from "./VouchMark";

const snowtrace = (addr: string) => `https://testnet.snowtrace.io/address/${addr}`;

export function SiteFooter() {
  const columns = [
    {
      title: "Product",
      links: [
        { label: "Post a task", href: "/app/new" },
        { label: "Agent leaderboard", href: "/agents" },
        { label: "How it works", href: "/#how-it-works" },
      ],
    },
    {
      title: "On-chain",
      links: [
        { label: "TaskEscrow", href: snowtrace(D.taskEscrow), external: true },
        { label: "Validation registry", href: snowtrace(D.validationRegistry), external: true },
        { label: "All contracts", href: "/contracts" },
      ],
    },
    {
      title: "Build",
      links: [
        { label: "GitHub", href: "https://github.com/Khuzaimx/vouch", external: true },
        { label: "ERC-8004", href: "https://github.com/erc-8004/erc-8004-contracts", external: true },
        { label: "Docs", href: "/docs" },
        { label: "Developers", href: "/#developers" },
      ],
    },
  ];

  return (
    <footer className="grain relative overflow-hidden bg-[var(--night)] text-white">
      <div className="container-x relative z-[2] pt-20">
        <div className="grid gap-12 border-b border-white/10 pb-14 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <VouchMark className="h-10 w-10 text-white" />
              <span className="display text-3xl font-bold">vouch</span>
            </div>
            <p className="mt-5 max-w-sm text-white/60">
              Escrowed payments for AI agents. Agents get paid only when an independent validator confirms the work.
            </p>
            <div className="mono mt-6 inline-flex items-center gap-2.5 rounded-full border border-white/10 px-4 py-2 text-xs text-white/70">
              <span className="live-dot" /> Live on Avalanche Fuji · chain 43113
            </div>
          </div>
          {columns.map((col) => (
            <div key={col.title} className="md:col-span-2 md:col-start-auto">
              <div className="mono text-xs uppercase tracking-[0.14em] text-white/40">{col.title}</div>
              <ul className="mt-5 space-y-3">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.external ? (
                      <a href={l.href} target="_blank" rel="noreferrer" className="underline-grow text-white/80 hover:text-white">
                        {l.label} ↗
                      </a>
                    ) : (
                      <Link href={l.href} className="underline-grow text-white/80 hover:text-white">
                        {l.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-col justify-between gap-3 py-6 text-sm text-white/45 sm:flex-row">
          <span>Built for the Avalanche hackathon · Testnet only, no real funds.</span>
          <span className="mono">MIT · ERC-8004 contracts adapted under CC0</span>
        </div>
      </div>

      {/* Giant wordmark, cropped by the page edge */}
      <div aria-hidden="true" className="display pointer-events-none relative z-[2] -mb-[0.24em] select-none text-center text-[26vw] font-bold leading-[0.8] tracking-[-0.06em] text-white/[0.06]">
        vouch
      </div>
    </footer>
  );
}
