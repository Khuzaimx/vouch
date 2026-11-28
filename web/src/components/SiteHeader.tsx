"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { Menu, X } from "lucide-react";
import { VouchMark } from "./VouchMark";

const NAV = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/agents", label: "Agents" },
  { href: "/contracts", label: "Contracts" },
  { href: "/#developers", label: "Developers" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  // Dark while it sits on the landing hero, frosted white everywhere else.
  const darkHero = pathname === "/" || pathname === "/contracts" || pathname === "/app/new";
  const dark = darkHero && !scrolled && !open;

  return (
    <header
      className={`sticky top-0 z-50 transition-[background-color,border-color,color] duration-500 ${
        dark
          ? "border-b border-white/10 bg-[var(--night)] text-white"
          : "border-b border-[var(--rule)] bg-white/80 text-[var(--ink)] backdrop-blur-xl"
      }`}
    >
      <div className="container-x flex h-[72px] items-center justify-between gap-6">
        <div className="flex items-center gap-10">
          <Link href="/" className="group flex items-center gap-2.5" aria-label="Vouch home">
            <VouchMark className="h-8 w-8 transition-transform duration-700 group-hover:rotate-[90deg]" />
            <span className="display text-[26px] font-bold leading-none tracking-tight">vouch</span>
          </Link>
          <nav className="hidden items-center gap-7 text-[15px] lg:flex">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`underline-grow pb-0.5 transition-colors ${dark ? "text-white/70 hover:text-white" : "text-[var(--ink-2)] hover:text-[var(--ink)]"}`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:block">
            <ConnectButton showBalance={false} chainStatus="icon" accountStatus="address" />
          </div>
          <Link href="/app/new" className="btn btn-red hidden h-11 px-5 md:inline-flex">
            Post a task
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="grid h-11 w-11 place-items-center rounded-full border border-current/20 lg:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <div
        className={`overflow-hidden border-t border-[var(--rule)] bg-white transition-[max-height] duration-500 lg:hidden ${open ? "max-h-[420px]" : "max-h-0 border-t-0"}`}
      >
        <nav className="container-x flex flex-col py-4">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="display border-b border-[var(--rule)] py-4 text-2xl font-semibold">
              {item.label}
            </Link>
          ))}
          <div className="flex flex-wrap items-center gap-3 pt-5">
            <Link href="/app/new" className="btn btn-red">
              Post a task
            </Link>
            <ConnectButton showBalance={false} chainStatus="icon" accountStatus="address" />
          </div>
        </nav>
      </div>
    </header>
  );
}
