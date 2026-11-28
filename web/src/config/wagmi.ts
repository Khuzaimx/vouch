import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { avalancheFuji } from "viem/chains";
import { http } from "viem";

export const config = getDefaultConfig({
  appName: "Vouch",
  projectId: process.env.NEXT_PUBLIC_WC_PROJECT_ID || "3a8170812b534d0ff9d794f168fa7d63",
  chains: [avalancheFuji],
  transports: {
    [avalancheFuji.id]: http(process.env.NEXT_PUBLIC_FUJI_RPC_URL || "https://api.avax-test.network/ext/bc/C/rpc"),
  },
  ssr: true,
});

