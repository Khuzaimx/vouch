import { z } from "zod";
import { FUJI_DEPLOYMENT } from "./deployment.generated.js";

/** Full deployment record, including deploy and agent-registration transaction hashes. */
export { FUJI_DEPLOYMENT };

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

// Real Fuji deployment, generated from deployments/fuji.json (see scripts/sync-deployment.mjs).
export const DEFAULT_FUJI_DEPLOYMENT: DeploymentAddresses = FUJI_DEPLOYMENT;

export function loadDeploymentAddresses(customPath?: string): DeploymentAddresses {
  if (typeof window !== "undefined") {
    return DEFAULT_FUJI_DEPLOYMENT;
  }
  try {
    // This package is an ES module, so `require` is undefined; getBuiltinModule works in Node 22+.
    const getBuiltin = (globalThis as any).process?.getBuiltinModule;
    if (!getBuiltin) return DEFAULT_FUJI_DEPLOYMENT;
    const fs = getBuiltin("fs");
    const path = getBuiltin("path");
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
