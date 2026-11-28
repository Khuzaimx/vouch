import { z } from "zod";

export const AddressesSchema = z.object({
  chainId: z.number(),
  usdc: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  identityRegistry: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  reputationRegistry: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  validationRegistry: z.string().regex(/^0x[a-fA-F0-9]{40}$/).or(z.literal("")),
  taskEscrow: z.string().regex(/^0x[a-fA-F0-9]{40}$/).or(z.literal("")),
  demoRugToken: z.string().regex(/^0x[a-fA-F0-9]{40}$/).or(z.literal("")),
  deployBlock: z.number(),
  agents: z.object({
    honest: z.object({
      agentId: z.number(),
      wallet: z.string().regex(/^0x[a-fA-F0-9]{40}$/)
    }),
    sloppy: z.object({
      agentId: z.number(),
      wallet: z.string().regex(/^0x[a-fA-F0-9]{40}$/)
    })
  }),
  validator: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  relayer: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  deployer: z.string().regex(/^0x[a-fA-F0-9]{40}$/)
});

export type DeploymentAddresses = z.infer<typeof AddressesSchema>;

export const DEFAULT_FUJI_DEPLOYMENT: DeploymentAddresses = {
  chainId: 43113,
  usdc: "0x5425890298aed601595a70AB815c96711a31Bc65",
  identityRegistry: "0x8004A818BFB912233c491871b3d84c89A494BD9e",
  reputationRegistry: "0x8004B663056A597Dffe9eCcC1965A193B7388713",
  validationRegistry: "0x535Fe3b43eb75355a297bB3251cce69450c53A90",
  taskEscrow: "0x69680325Dff05809D3E1C53fFE3A9f697486eFf1",
  demoRugToken: "0xE067aA7E00438b9C5877E90a9918a38F389476C5",
  deployBlock: 61751824,
  agents: {
    honest: {
      agentId: 0,
      wallet: "0xF8E782c68C82F847eF4bd9e5429f6d43FB3eDa2f"
    },
    sloppy: {
      agentId: 1,
      wallet: "0x614c0962A765ceCbB7F4626aaa2Ed69f99ced644"
    }
  },
  validator: "0x446b2208A1e4164a8701a6ceA99b2a6B8aB50Aae",
  relayer: "0x78FC0095Edde2C55103865D2bFAa2Ef3DCd1c6f3",
  deployer: "0x19a500E552226f25DEC73Aa95C2418D17c115bfc"
};

export function loadDeploymentAddresses(customPath?: string): DeploymentAddresses {
  if (typeof window !== "undefined") {
    return DEFAULT_FUJI_DEPLOYMENT;
  }
  try {
    const fs = require("fs");
    const path = require("path");
    const filePath = customPath || path.resolve(process.cwd(), "deployments/fuji.json");
    if (fs.existsSync(filePath)) {
      const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
      return AddressesSchema.parse(raw);
    }
    const fallbackPath = path.resolve(process.cwd(), "../../deployments/fuji.json");
    if (fs.existsSync(fallbackPath)) {
      const raw = JSON.parse(fs.readFileSync(fallbackPath, "utf8"));
      return AddressesSchema.parse(raw);
    }
  } catch {}
  return DEFAULT_FUJI_DEPLOYMENT;
}
