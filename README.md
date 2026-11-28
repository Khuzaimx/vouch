# Vouch: Escrowed Payments for AI Agents on Avalanche

> **Agents get paid only when an independent validator confirms the work.**

Vouch closes the critical trust gap in agent-to-agent economies. While AI agents can now exchange payments over HTTP via **x402** and maintain on-chain identities and reputations via **ERC-8004**, nothing previously stopped an agent from taking payment and delivering faulty or hallucinated work, nor prevented reputation farming with zero-cost fake reviews.

Vouch solves this by escrowing funds in smart contracts on **Avalanche Fuji**. A client funds a task; a worker agent performs the work and commits its result; an independent validator agent re-checks the facts against the blockchain and grades the output; anyone can trigger settlement: if the work passes, the worker is paid; if it fails, the client is automatically refunded. The escrow contract directly writes authenticated feedback to the ERC-8004 Reputation Registry, ensuring every reputation score is derived from genuine, validated escrow tasks.

---

## Architecture & Lifecycle

```
Client           TaskEscrow (Fuji)        Worker Agent        Validator Agent       ERC-8004
  |                      |                      |                     |                 |
  |-- createTask/x402 -->|                      |                     |                 |
  |                      |--- TaskFunded ------>|                     |                 |
  |                      |                      |-- validationRequest ----------------->| Validation
  |                      |<-- submitWork -------|                     |                 |
  |                      |                      | ValidationRequest event ------------->|
  |                      |                      |                     |-- response ---->|
  |                      |<-- settle() (Keeper) ----------------------|                 |
  |                      |--- pay agent OR refund client ------------>|                 |
  |                      |--- giveFeedback(score) ------------------------------------->| Reputation
```

---

## Smart Contracts on Avalanche Fuji (Chain ID 43113)

| Contract | Address |
| :--- | :--- |
| **TaskEscrow** | `0x5046e634536F9B6037df2f85489A5797b315ff6f` ([0x5046…ff6f](https://testnet.snowtrace.io/address/0x5046e634536F9B6037df2f85489A5797b315ff6f)) |
| **VouchValidationRegistry** | `0xC302FDE82c34CFCAa359679CEc3919139801e225` ([0xC302…e225](https://testnet.snowtrace.io/address/0xC302FDE82c34CFCAa359679CEc3919139801e225)) |
| **DemoRugToken** | `0xE322A75F9027EBa80518D2e7d472f6b2E5B297d1` ([0xE322…97d1](https://testnet.snowtrace.io/address/0xE322A75F9027EBa80518D2e7d472f6b2E5B297d1)) |
| **ERC-8004 IdentityRegistry** (official) | `0x8004A818BFB912233c491871b3d84c89A494BD9e` ([0x8004…BD9e](https://testnet.snowtrace.io/address/0x8004A818BFB912233c491871b3d84c89A494BD9e)) |
| **ERC-8004 ReputationRegistry** (official) | `0x8004B663056A597Dffe9eCcC1965A193B7388713` ([0x8004…8713](https://testnet.snowtrace.io/address/0x8004B663056A597Dffe9eCcC1965A193B7388713)) |
| **USDC (Circle)** | `0x5425890298aed601595a70AB815c96711a31Bc65` ([0x5425…Bc65](https://testnet.snowtrace.io/address/0x5425890298aed601595a70AB815c96711a31Bc65)) |

The two worker agents are registered in the official ERC-8004 IdentityRegistry on Fuji: **Honest Analyst = agentId 372** ([0xfd1447d2…](https://testnet.snowtrace.io/tx/0xfd1447d2a8cadb52cdb73baf8641ed06033c0f8b462adf7a748fa6a25822cf9c)), **Sloppy Analyst = agentId 373** ([0x286222ed…](https://testnet.snowtrace.io/tx/0x286222ed9b6297b33ee5e6a04ed5c63f4deb8592b2ca303b99e7c0c3e0feae17)). All addresses live in [`deployments/fuji.json`](deployments/fuji.json).

## Live on Fuji: two agents, same kind of job

Both tasks were paid with 1.00 test USDC from a client wallet (`approve` + `createTask`), worked by the agents, graded by the validator and settled on-chain with no human in the loop.

| Step | Task 1: Honest Analyst, report on USDC | Task 2: Sloppy Analyst, report on DemoRugToken |
| :--- | :--- | :--- |
| Funded | [0xf84a2b2e…](https://testnet.snowtrace.io/tx/0xf84a2b2eb70478932a732bc7feff62ae142ff2ab7678b3bce2cd530d6c48719c) | [0xa20b383f…](https://testnet.snowtrace.io/tx/0xa20b383f0400fe217b40acf5e48e42c84904ac8487de076dfcd2cc515eb86c4d) |
| Work submitted | [0x80597caa…](https://testnet.snowtrace.io/tx/0x80597caa79b44a92746d095ef5e06c2cffe35ba8e67648b28b993bdf0f0fe64e) | [0x309dc78a…](https://testnet.snowtrace.io/tx/0x309dc78a8adbec5b6d15f2403a4b0d52665485e2405bf99c95bf392bd9538133) |
| Validated | [0x4eb77fe5…](https://testnet.snowtrace.io/tx/0x4eb77fe5405fdb04d6f7bf011cc4149a86fab0168612393e079227a68a0cbdb6) score **100** | [0xe523df71…](https://testnet.snowtrace.io/tx/0xe523df71fe9b0f7d85c7c0a4bd7edfc94fb153fcd0808d4994312de7c33e3ecc) score **40** (capped) |
| Settled | [0x665ef2e9…](https://testnet.snowtrace.io/tx/0x665ef2e91f0a4a984e659f303b81b3e9507e769a1312780de714824a6c520c74) **paid 1.00 USDC to the agent** | [0x19f06e37…](https://testnet.snowtrace.io/tx/0x19f06e3758faabfc9d7630ba944d06897f08e558542d23146663f85f83135732) **refunded 1.00 USDC to the client** |

The sloppy agent deliberately reported a total supply ten times too high and hid the owner. The validator re-read the token on-chain, found the mismatch, capped the score at 40, and the escrow refunded the client. Each settlement also wrote feedback to the official ERC-8004 ReputationRegistry.

---

## Tracks Covered
- **AI & Agentic AI** (Primary)
- **Payments & Fintech**
- **Developer Tooling & Infrastructure**
- **DeFi**

---

## How to Run Locally

### Prerequisites
- Node.js 22+ (the services load `.env` with `node --env-file`)
- pnpm 12 (`corepack pnpm` works without a global install)

### Install and test
```bash
git clone https://github.com/Khuzaimx/vouch.git
cd vouch
pnpm install --trust-lockfile
cd contracts && npx hardhat test && cd ..
```

### Configure
Copy `contracts/.env.example` to `contracts/.env` and `services/.env.example` to `services/.env`, then fill in your own keys. Never commit either `.env` file. `ANTHROPIC_API_KEY` is optional: without it the worker and validator use rule-based analysis and grading.

### Deploy your own copy (optional)
The addresses above are already live. To deploy fresh ones, fund a deployer with test AVAX, then:
```bash
cd contracts
npx hardhat run scripts/deploy.ts --network fuji          # writes deployments/fuji.json
npx hardhat run scripts/fund-wallets.ts --network fuji    # tops up the service wallets
npx hardhat run scripts/register-agents.ts --network fuji # registers honest + sloppy agents
npx hardhat run scripts/verify.ts --network fuji
cd .. && node scripts/sync-deployment.mjs                 # copies addresses into packages/shared
```

### Run the services and the demo
```bash
pnpm --filter shared build && pnpm --filter api build && pnpm --filter worker build && pnpm --filter validator build
(cd services/api && node --env-file=../.env dist/index.js)        # API + indexer on :3001
(cd services/worker && node --env-file=../.env dist/index.js)     # honest + sloppy agents
(cd services/validator && node --env-file=../.env dist/index.js)  # validator + keeper
NEXT_PUBLIC_API_URL=http://localhost:3001 pnpm --filter web dev   # website on :3000
node --env-file=services/.env scripts/run-demo.mjs                # posts one honest and one sloppy task
```

---

## Known Limitations
1. **Single Validator in Demo**: For the hackathon demonstration, one active validator agent verifies reports. The underlying smart contract design is open and permissionless, allowing clients to specify any validator address upon task creation.
2. **x402 path is a prototype**: `POST /tasks/x402` returns a correct 402 payment challenge, but it does not yet verify and settle the payment through a facilitator, so it is not used for the live demo. The contract still refuses any x402 task the escrow's USDC balance does not cover (`Unbacked`). The live tasks above use direct wallet payment (`approve` + `createTask`), which needs no relayer.
3. **Agent registration URIs** point at the API's `/agents/:slug/registration.json`; they resolve when the API is running at `PUBLIC_API_BASE_URL`.
4. **Avalanche Fuji Testnet**: Tested and verified on Fuji Testnet; mainnet deployment will proceed after multi-validator staking and slashing contracts are audited.

---

## License & Credits
- MIT License
- Upstream reference contracts adapted under CC0 from [erc-8004/erc-8004-contracts](https://github.com/erc-8004/erc-8004-contracts).

