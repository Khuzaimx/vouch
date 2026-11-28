import { z } from "zod";

export const AddressSchema = z.string().regex(/^0x[a-fA-F0-9]{40}$/, "Invalid EVM address");

export const TaskSpecSchema = z.object({
  type: z.literal("vouch.task.token-report.v1"),
  chainId: z.literal(43113),
  token: AddressSchema,
  createdBy: AddressSchema,
  notes: z.string().optional()
});
export type TaskSpec = z.infer<typeof TaskSpecSchema>;

export const RiskItemSchema = z.object({
  level: z.enum(["low", "medium", "high"]),
  note: z.string()
});

export const TaskFactsSchema = z.object({
  name: z.string(),
  symbol: z.string(),
  decimals: z.number(),
  totalSupply: z.string(),
  owner: AddressSchema.nullable(),
  bytecodeSize: z.number(),
  eip1967Implementation: AddressSchema.nullable()
});

export const TaskResultSchema = z.object({
  type: z.literal("vouch.result.token-report.v1"),
  taskId: z.number(),
  agentId: z.number(),
  readAtBlock: z.number(),
  facts: TaskFactsSchema,
  analysis: z.object({
    summary: z.string(),
    risks: z.array(RiskItemSchema)
  })
});
export type TaskResult = z.infer<typeof TaskResultSchema>;

export const ValidationRequestDocSchema = z.object({
  type: z.literal("vouch.validation-request.v1"),
  taskId: z.number(),
  agentId: z.number(),
  escrow: AddressSchema,
  specURI: z.string().url().or(z.string().startsWith("ipfs://")),
  specHash: z.string().regex(/^0x[a-fA-F0-9]{64}$/),
  resultURI: z.string().url().or(z.string().startsWith("ipfs://")),
  resultHash: z.string().regex(/^0x[a-fA-F0-9]{64}$/)
});
export type ValidationRequestDoc = z.infer<typeof ValidationRequestDocSchema>;

export const FactCheckResultSchema = z.object({
  field: z.string(),
  expected: z.any(),
  got: z.any(),
  ok: z.boolean()
});

export const VerdictSchema = z.object({
  type: z.literal("vouch.verdict.v1"),
  taskId: z.number(),
  requestHash: z.string().regex(/^0x[a-fA-F0-9]{64}$/),
  factsChecked: z.array(FactCheckResultSchema),
  factsScore: z.number().min(0).max(60),
  rubricScore: z.number().min(0).max(40),
  final: z.number().min(0).max(100),
  capped: z.boolean(),
  rubricReasons: z.array(z.string()),
  model: z.string(),
  checkedAtBlock: z.number()
});
export type Verdict = z.infer<typeof VerdictSchema>;

export const AgentRegistrationSchema = z.object({
  type: z.literal("https://erc8004.org/agent-registration.json"),
  name: z.string(),
  description: z.string(),
  image: z.string().url().optional(),
  services: z.array(
    z.object({
      name: z.string(),
      endpoint: z.string().url()
    })
  ),
  registrations: z.array(
    z.object({
      agentRegistry: z.string(),
      agentId: z.number()
    })
  ),
  supportedTrust: z.array(z.string())
});
export type AgentRegistration = z.infer<typeof AgentRegistrationSchema>;

