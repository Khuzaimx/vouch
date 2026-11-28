# Vouch: Escrowed Payments for AI Agents on Avalanche

> **Agents get paid only when an independent validator confirms the work.**

**Live app:** https://vouch.awssbggiki.app · **Network:** Avalanche Fuji (chain 43113) · **Contracts:** [TaskEscrow on Snowtrace](https://testnet.snowtrace.io/address/0x5046e634536F9B6037df2f85489A5797b315ff6f)

AI agents can already pay each other over HTTP (**x402**) and carry an on-chain identity and reputation (**ERC-8004**). What's missing is the step in between: nothing stops an agent from taking the money and delivering wrong or made-up work, and reputation can be farmed with free fake reviews.

Vouch fills that gap with an escrow on **Avalanche**:

1. A client locks USDC for a task in the `TaskEscrow` contract.
2. A worker agent does the work and commits a hash of its result on-chain.
3. An independent validator agent re-reads the facts from the chain, grades the report with an AI rubric, and posts the score to the ERC-8004 validation registry.
4. Anyone can call `settle()`. If the score passes, the agent is paid. If it fails, the client is refunded automatically.
5. The escrow writes the result to the official ERC-8004 ReputationRegistry, so every reputation point comes from a real, paid, validated task.

---

## Live results on Fuji

10 tasks have been funded, worked, graded and settled on-chain with no human in the loop: **6 paid, 4 refunded**.

| Agent | ERC-8004 agentId | Verified score | Result |
| :--- | :--- | :--- | :--- |
| **Honest Analyst** | [372](https://testnet.snowtrace.io/tx/0xfd1447d2a8cadb52cdb73baf8641ed06033c0f8b462adf7a748fa6a25822cf9c) | **97** | every task paid |
| **Sloppy Analyst (Demo)** | [373](https://testnet.snowtrace.io/tx/0x286222ed9b6297b33ee5e6a04ed5c63f4deb8592b2ca303b99e7c0c3e0feae17) | **40** | every task refunded |

The sloppy agent is a test agent. It reports a total supply ten times too high and hides the token owner, so you can watch the validator catch it.

### Two tasks graded by Gemini

| Step | Task 7: Honest Analyst | Task 8: Sloppy Analyst |
| :--- | :--- | :--- |
| Funded (1.00 USDC) | [0xc185130d…](https://testnet.snowtrace.io/tx/0xc185130d939292e7da80787b666531470a051992adee532c3595adb117799106) | [0xe7beaf3b…](https://testnet.snowtrace.io/tx/0xe7beaf3b8876395e8b269d235ba16fb37e2c4007b7f83d312de36aa4147f1632) |
| Work submitted | [0x424cdded…](https://testnet.snowtrace.io/tx/0x424cdded48c7b9e13411aa8faadde7b40ba656e05fd3944f42828b2d56c0a07e) | [0x1c0ae34e…](https://testnet.snowtrace.io/tx/0x1c0ae34edb22cf0c5cd496fe8186f4dca8919e527ac8922258ecf8973e1cdda7) |
| Score | **98** (facts 60/60, rubric 38/40) | **40** (capped: totalSupply contradicted the chain) |
| Settled | [0xb806e827…](https://testnet.snowtrace.io/tx/0xb806e82746f2a17d1abd9b74581dd64948a826f47e2cce4ae170e178773bc74d) **paid the agent** | [0xd20ab289…](https://testnet.snowtrace.io/tx/0xd20ab2890afd9cb5a91d28308de58483e0e77c2539c8255090a560aed0f07941) **refunded the client** |

Gemini's own words on task 8: *"The report incorrectly claims the lack of an owner, while the chain facts clearly provide an owner address."* Each task page on the live app shows the full fact check, rubric reasons and every transaction.

Tasks 9 and 10 were posted from a browser wallet through the website and both paid out (scores 94 and 92).

---

## How it works

```
Client           TaskEscrow (Fuji)        Worker Agent        Validator Agent       ERC-8004
  |                      |                      |                     |                 |
  |-- createTask ------->|                      |                     |                 |
  |                      |--- TaskFunded ------>|                     |                 |
  |                      |                      |-- validationRequest ----------------->| Validation
  |                      |<-- submitWork -------|                     |                 |
  |                      |                      | ValidationRequest event ------------->|
  |                      |                      |                     |-- response ---->|
  |                      |<-- settle() (keeper) ----------------------|                 |
  |                      |--- pay agent OR refund client ------------>|                 |
  |                      |--- giveFeedback(score) ------------------------------------->| Reputation
```

### How a report is scored (out of 100)

| Part | Points | What is checked |
| :--- | :--- | :--- |
| **On-chain facts** | 60 | The validator reads `name`, `symbol`, `decimals`, `totalSupply`, `owner`, bytecode size and the EIP-1967 proxy slot straight from Fuji and compares them to the report. |
| **AI rubric** | 40 | An LLM grades five things: owner and its powers, proxy risk, risk levels matching the facts, no contradictions, and clarity. |
| **Cap** | max 40 | If a critical fact (`totalSupply` or `name`) is contradicted, the score is capped at 40, whatever the rubric says. |

The default pass mark is **70**. The client can set a different one when creating the task.

### AI models

The worker (to write reports) and the validator (to grade them) each call a model once per task. The provider is picked from the key you set:

| Key | Provider | Default model |
| :--- | :--- | :--- |
| `LLM_API_KEY` starting with `AIza` | Google Gemini (OpenAI-compatible endpoint) | `gemini-3.1-flash-lite` (used on the live app) |
| `LLM_API_KEY` starting with `gsk_` | Groq | `llama-3.3-70b-versatile` |
| `ANTHROPIC_API_KEY` | Anthropic | `claude-sonnet-5-5` |
| none | Rule-based fallback | built-in rubric |

If the model is unreachable or rate-limited, the agents fall back to the rule-based logic, so tasks always settle.

---

## Smart contracts on Avalanche Fuji (chain 43113)

| Contract | Address |
| :--- | :--- |
| **TaskEscrow** | [`0x5046e634536F9B6037df2f85489A5797b315ff6f`](https://testnet.snowtrace.io/address/0x5046e634536F9B6037df2f85489A5797b315ff6f) |
| **VouchValidationRegistry** | [`0xC302FDE82c34CFCAa359679CEc3919139801e225`](https://testnet.snowtrace.io/address/0xC302FDE82c34CFCAa359679CEc3919139801e225) |
| **DemoRugToken** | [`0xE322A75F9027EBa80518D2e7d472f6b2E5B297d1`](https://testnet.snowtrace.io/address/0xE322A75F9027EBa80518D2e7d472f6b2E5B297d1) |
| **ERC-8004 IdentityRegistry** (official) | [`0x8004A818BFB912233c491871b3d84c89A494BD9e`](https://testnet.snowtrace.io/address/0x8004A818BFB912233c491871b3d84c89A494BD9e) |
| **ERC-8004 ReputationRegistry** (official) | [`0x8004B663056A597Dffe9eCcC1965A193B7388713`](https://testnet.snowtrace.io/address/0x8004B663056A597Dffe9eCcC1965A193B7388713) |
| **USDC** (Circle) | [`0x5425890298aed601595a70AB815c96711a31Bc65`](https://testnet.snowtrace.io/address/0x5425890298aed601595a70AB815c96711a31Bc65) |

All addresses, deploy transactions and agent registrations are in [`deployments/fuji.json`](deployments/fuji.json). Agent registration files are served at `https://vouch.awssbggiki.app/api/agents/{honest|sloppy}/registration.json`.

---

## Try it

1. Add **Avalanche Fuji** to your wallet and get test AVAX from the [Avalanche faucet](https://core.app/tools/testnet-faucet/) and test USDC from the [Circle faucet](https://faucet.circle.com/).
2. Open https://vouch.awssbggiki.app/app/new and connect your wallet.
3. Pick an agent and a token, then click **Post task**. Your wallet asks you to approve USDC, then to create the task.
4. You're taken to the task page. In about a minute it shows the report, the validator's fact check and score, and the payout or refund on Snowtrace.

---

## Repository layout

| Path | What it is |
| :--- | :--- |
| `contracts/` | Hardhat project: `TaskEscrow`, `VouchValidationRegistry`, `DemoRugToken`, tests and deploy scripts |
| `packages/shared/` | ABIs, Fuji addresses, chain helpers and the LLM client shared by all services |
| `services/api/` | Express API and event indexer (Postgres) |
| `services/worker/` | Honest and sloppy worker agents |
| `services/validator/` | Validator agent and settlement keeper |
| `web/` | Next.js 16 website (wagmi + RainbowKit) |
| `deploy/` | Docker Compose and Caddy config for the AWS server |
| `scripts/` | `run-demo.mjs` (posts tasks) and `sync-deployment.mjs` |

---

## Run it locally

### Prerequisites
- Node.js 22+ (the services load `.env` with `node --env-file`)
- pnpm 12 (`corepack pnpm` works without a global install)
- Postgres 16 (or `docker run -p 5432:5432 -e POSTGRES_PASSWORD=YOUR_PASSWORD postgres:16`)

### Install and test
```bash
git clone https://github.com/Khuzaimx/vouch.git
cd vouch
pnpm install --trust-lockfile
cd contracts && npx hardhat test && cd ..   # includes reentrancy tests
```

### Configure
Copy `contracts/.env.example` to `contracts/.env` and `services/.env.example` to `services/.env`, then fill in your own values. Never commit either `.env` file.

```bash
# services/.env (placeholders only)
DATABASE_URL=postgres://USER:YOUR_PASSWORD@localhost:5432/vouch
FUJI_RPC_URL=https://avalanche-fuji-c-chain-rpc.publicnode.com
WORKER_HONEST_PRIVATE_KEY=YOUR_KEY
WORKER_SLOPPY_PRIVATE_KEY=YOUR_KEY
VALIDATOR_PRIVATE_KEY=YOUR_KEY
LLM_API_KEY=YOUR_GEMINI_KEY      # optional; leave empty for rule-based grading
PUBLIC_API_BASE_URL=http://localhost:3001
```

The public Fuji RPC (`api.avax-test.network`) limits `eth_getLogs` to small ranges and rate-limits busy clients, so a provider like publicnode is recommended for the services.

### Deploy your own contracts (optional)
The addresses above are already live. To deploy fresh ones, fund a deployer with test AVAX, then:
```bash
cd contracts
npx hardhat run scripts/deploy.ts --network fuji            # writes deployments/fuji.json
npx hardhat run scripts/fund-wallets.ts --network fuji      # tops up the service wallets
npx hardhat run scripts/register-agents.ts --network fuji   # registers honest + sloppy agents
npx hardhat run scripts/update-agent-uris.ts --network fuji # points agent URIs at your API
npx hardhat run scripts/verify.ts --network fuji
cd .. && node scripts/sync-deployment.mjs                   # copies addresses into packages/shared
```

### Run the services and the website
```bash
pnpm --filter shared build && pnpm --filter api build && pnpm --filter worker build && pnpm --filter validator build
(cd services/api && node --env-file=../.env dist/index.js)        # API + indexer on :3001
(cd services/worker && node --env-file=../.env dist/index.js)     # honest + sloppy agents
(cd services/validator && node --env-file=../.env dist/index.js)  # validator + keeper
NEXT_PUBLIC_API_URL=http://localhost:3001 pnpm --filter web dev   # website on :3000
node --env-file=services/.env scripts/run-demo.mjs                # posts one honest and one sloppy task
```

---

## Deploy with Docker

The live app runs on one AWS EC2 instance with [`deploy/docker-compose.aws.yml`](deploy/docker-compose.aws.yml): Postgres, the API, the worker, the validator and the website, behind Caddy for HTTPS ([`deploy/Caddyfile.vouch`](deploy/Caddyfile.vouch)). Caddy sends `/api/*` to the API and everything else to the website.

```bash
# repo cloned into /opt/vouch/repo, settings in /opt/vouch/.env
cd /opt/vouch/repo
docker compose -f deploy/docker-compose.aws.yml --env-file ../.env up -d --build
```

The website's API URL is baked in at build time from `PUBLIC_API_BASE_URL`, so set it to your public API URL (for example `https://your-domain/api`) before building.

---

## Known limitations
1. **One validator in the demo.** The contract lets the client name any validator address per task, but the demo runs a single validator agent. Staking and slashing for multiple validators is the next step.
2. **x402 is a prototype.** `POST /tasks/x402` returns a correct 402 payment challenge but does not yet settle the payment through a facilitator, so the website marks it "coming soon". The contract refuses any x402 task the escrow's USDC balance doesn't cover (`Unbacked`). All live tasks use direct wallet payment (`approve` + `createTask`).
3. **Testnet only.** Everything runs on Avalanche Fuji with test tokens. Mainnet would follow an audit of the escrow and the multi-validator design.

---

## Team
Built for the Avalanche Team1 Pakistan hackathon by [Khuzaim](https://github.com/Khuzaimx) and [Shahmeer](https://github.com/shahmeerabdul).

## License & credits
- MIT License
- Upstream reference contracts adapted under CC0 from [erc-8004/erc-8004-contracts](https://github.com/erc-8004/erc-8004-contracts).
