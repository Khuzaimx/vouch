"use client";

import { useEffect, useState } from "react";
import { injected, useConnect, useConnection, useSwitchChain } from "wagmi";
import { useAccountModal } from "@rainbow-me/rainbowkit";
import { Loader2, Wallet } from "lucide-react";

const FUJI = 43113;
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

/**
 * One-click MetaMask connect. Clicking "Connect wallet" asks MetaMask straight away (no wallet picker),
 * on Avalanche Fuji. Once connected it shows the address, or a switch button if the wallet is on
 * another network. Clicking the address opens the account panel, where the user can disconnect.
 */
export function WalletButton({ className = "", onError }: { className?: string; onError?: (message: string | null) => void }) {
  const { address, isConnected, chainId } = useConnection();
  const connect = useConnect();
  const switchChain = useSwitchChain();
  const { openAccountModal } = useAccountModal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const base = `btn h-11 px-5 text-sm disabled:opacity-60 ${className}`;

  // Render the disconnected button on the server and first paint, so hydration matches.
  if (!mounted || !isConnected || !address) {
    const connectMetaMask = () => {
      onError?.(null);
      const eth = typeof window !== "undefined" ? (window as unknown as { ethereum?: unknown }).ethereum : undefined;
      if (!eth) {
        onError?.("MetaMask isn't installed. Install it, then refresh this page.");
        window.open("https://metamask.io/download/", "_blank", "noopener,noreferrer");
        return;
      }
      const tryConnect = (target?: "metaMask") =>
        connect.mutate(
          { connector: target ? injected({ target }) : injected(), chainId: FUJI },
          {
            onError: (e) => {
              // Some setups expose MetaMask without the isMetaMask flag; fall back to the plain browser wallet.
              if (target && /not found|provider/i.test(e.message)) return tryConnect();
              if (/reject|denied|cancel/i.test(e.message)) return onError?.("You closed the MetaMask request. Click Connect wallet to try again.");
              onError?.((e as { shortMessage?: string }).shortMessage || e.message);
            },
          }
        );
      tryConnect("metaMask");
    };

    return (
      <button type="button" onClick={connectMetaMask} disabled={connect.isPending} className={base}>
        {connect.isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Check MetaMask…
          </>
        ) : (
          <>
            <Wallet className="h-4 w-4" /> Connect wallet
          </>
        )}
      </button>
    );
  }

  if (chainId !== FUJI) {
    return (
      <button
        type="button"
        onClick={() => switchChain.mutate({ chainId: FUJI }, { onError: (e) => onError?.((e as { shortMessage?: string }).shortMessage || e.message) })}
        disabled={switchChain.isPending}
        className={`${base} !border-amber-400/60 !text-amber-500`}
      >
        {switchChain.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Switch to Fuji
      </button>
    );
  }

  return (
    <button type="button" onClick={openAccountModal} className={`${base} mono`} title="Account">
      <span className="live-dot" /> {short(address)}
    </button>
  );
}
