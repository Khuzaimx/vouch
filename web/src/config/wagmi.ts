import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { avalancheFuji } from "viem/chains";
import { http, fallback } from "viem";

// Fallback transports ensure wallet connection doesn't hang if the primary Fuji RPC times out or rate-limits
const fujiTransport = fallback([
  http(process.env.NEXT_PUBLIC_FUJI_RPC_URL || "https://avalanche-fuji-c-chain-rpc.publicnode.com"),
  http("https://rpc.ankr.com/avalanche_fuji-c"),
  http("https://api.avax-test.network/ext/bc/C/rpc"),
]);

export const config = getDefaultConfig({
  appName: "Vouch",
  projectId: process.env.NEXT_PUBLIC_WC_PROJECT_ID || "3a8170812b534d0ff9d794f168fa7d63",
  chains: [avalancheFuji],
  // Default wallet list (MetaMask, Coinbase, Rainbow, WalletConnect) plus any installed browser wallet,
  // which RainbowKit detects on its own. Importing "@rainbow-me/rainbowkit/wallets" pulls in connectors
  // (porto, gemini) that this wagmi version doesn't export, and breaks the build.
  transports: {
    [avalancheFuji.id]: fujiTransport,
  },
  ssr: true,
});


