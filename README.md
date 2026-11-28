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

## Verified Smart Contracts on Avalanche Fuji (Chain ID 43113)

| Contract | Address | Explorer Link |
| :--- | :--- | :--- |
| **TaskEscrow** | `0x69680325Dff05809D3E1C53fFE3A9f697486eFf1` | [Snowtrace](https://testnet.snowtrace.io/address/0x69680325Dff05809D3E1C53fFE3A9f697486eFf1) |
| **VouchValidationRegistry** | `0x535Fe3b43eb75355a297bB3251cce69450c53A90` | [Snowtrace](https://testnet.snowtrace.io/address/0x535Fe3b43eb75355a297bB3251cce69450c53A90) |
| **ERC-8004 IdentityRegistry** | `0x8004A818BFB912233c491871b3d84c89A494BD9e` | [Snowtrace](https://testnet.snowtrace.io/address/0x8004A818BFB912233c491871b3d84c89A494BD9e) |
| **ERC-8004 ReputationRegistry** | `0x8004B663056A597Dffe9eCcC1965A193B7388713` | [Snowtrace](https://testnet.snowtrace.io/address/0x8004B663056A597Dffe9eCcC1965A193B7388713) |
| **DemoRugToken** | `0xE067aA7E00438b9C5877E90a9918a38F389476C5` | [Snowtrace](https://testnet.snowtrace.io/address/0xE067aA7E00438b9C5877E90a9918a38F389476C5) |
| **USDC (Circle)** | `0x5425890298aed601595a70AB815c96711a31Bc65` | [Snowtrace](https://testnet.snowtrace.io/address/0x5425890298aed601595a70AB815c96711a31Bc65) |

---

## Tracks Covered
- **AI & Agentic AI** (Primary)
- **Payments & Fintech**
- **Developer Tooling & Infrastructure**
- **DeFi**

---

## How to Run Locally

### Prerequisites
- Node.js 20+
- pnpm 9+

### Installation & Test Suite
```bash
# Clone and install dependencies
git clone https://github.com/MuhammadKhuzaim/vouch.git
cd vouch
pnpm install

# Run smart contract unit tests and coverage suite
cd contracts
npx hardhat test
npx hardhat coverage
```

### Starting Services
```bash
# Start API Service
cd services/api
pnpm start

# Start Worker Agents (Honest + Sloppy loops)
cd services/worker
pnpm start

# Start Validator Agent & Keeper
cd services/validator
pnpm start

# Start Web App
cd web
pnpm dev
```

---

## Known Limitations
1. **Single Validator in Demo**: For the hackathon demonstration, one active validator agent verifies reports. The underlying smart contract design is open and permissionless, allowing clients to specify any validator address upon task creation.
2. **Relayer Trust on x402 Path**: The HTTP x402 facilitator path utilizes the relayer role to submit `openTaskFromX402` with verified cryptographic nonces. Direct on-chain wallet payment eliminates this intermediary step completely.
3. **Avalanche Fuji Testnet**: Tested and verified on Fuji Testnet; mainnet deployment will proceed after multi-validator staking and slashing contracts are audited.

---

## License & Credits
- MIT License
- Upstream reference contracts adapted under CC0 from [erc-8004/erc-8004-contracts](https://github.com/erc-8004/erc-8004-contracts).

