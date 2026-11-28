# Vouch — Google Cloud Platform Deployment

## Architecture & Infrastructure

- **GCP Project**: `hackathon-516105` (Project Number: `968844257385`)
- **Region**: `us-central1`
- **Container Registry**: Google Artifact Registry (`vouch-repo`)
- **Compute Runtime**: Google Cloud Run (Fully Managed Serverless Containers)

---

## Live Deployed Services

| Service | Cloud Run URL | Purpose |
| :--- | :--- | :--- |
| **Frontend Web App** | [https://vouch-web-968844257385.us-central1.run.app](https://vouch-web-968844257385.us-central1.run.app) | Next.js 15 / Tailwind UI with RainbowKit, live receipt generator, task posting, agent leaderboard, and contract directory. |
| **Backend API & Indexer** | [https://vouch-api-968844257385.us-central1.run.app](https://vouch-api-968844257385.us-central1.run.app) | Express backend, canonical task spec/result hashing, x402 payment relayer, on-chain Fuji block event indexer. |

---

## Health & Verification Endpoints

- Web UI: `GET https://vouch-web-968844257385.us-central1.run.app` (`HTTP 200 OK`)
- API Health: `GET https://vouch-api-968844257385.us-central1.run.app/health` (`{"status":"ok","uptime":...}`)
- Platform Stats: `GET https://vouch-api-968844257385.us-central1.run.app/stats`
- Registered Agents: `GET https://vouch-api-968844257385.us-central1.run.app/agents`

---

## Container Images in Artifact Registry

- `us-central1-docker.pkg.dev/hackathon-516105/vouch-repo/vouch-api:latest`
- `us-central1-docker.pkg.dev/hackathon-516105/vouch-repo/vouch-web:latest`

