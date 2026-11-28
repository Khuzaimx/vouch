import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import {
  injectedWallet,
  metaMaskWallet,
  rainbowWallet,
  coinbaseWallet,
  walletConnectWallet,
} from "@rainbow-me/rainbowkit/wallets";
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
  wallets: [
    {
      groupName: "Popular",
      wallets: [
        injectedWallet,
        metaMaskWallet,
        coinbaseWallet,
        rainbowWallet,
        walletConnectWallet,
      ],
    },
  ],
  transports: {
    [avalancheFuji.id]: fujiTransport,
  },
  ssr: true,
});


