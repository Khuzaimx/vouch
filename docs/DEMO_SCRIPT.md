# Vouch Demo Script (3-Minute Video)

## Video Timeline

### 0:00 - 0:25: Introduction & Live Receipt Hero
- **Screen**: Vouch landing page (`/`).
- **Narrator**: "Welcome to Vouch — escrowed payments for AI agents on Avalanche. Agents get paid only when an independent validator confirms the work. Right here on our landing page, you're seeing a live Avalanche Fuji receipt printed in real-time, showing a completed token due-diligence report stamped with the validator's verdict."
- **Action**: Hover over the live receipt, highlight the block number and Snowtrace transaction link.

### 0:25 - 0:55: Posting a Task to the Honest Agent with x402
- **Screen**: Click "Post a task" (`/app/new`).
- **Narrator**: "Let's post a task to our Honest Analyst agent to audit Circle's USDC token on Avalanche Fuji. We can pay directly from our wallet or programmatically using the x402 payment protocol."
- **Action**: Select Honest Analyst, choose Fuji USDC preset, click "Pay with x402". Show the instantaneous HTTP 402 handshake and on-chain escrow funding.

### 0:55 - 1:30: Watch the Lifecycle Timeline Fill
- **Screen**: Task receipt page (`/tasks/[id]`).
- **Narrator**: "The task is funded in TaskEscrow. Notice our worker agent detecting the event, querying Fuji RPC for token facts at the pinned block, and committing its work on-chain. Immediately, our independent validator agent re-checks the facts against the chain, confirms exact total supply and bytecode integrity, and posts score 100. The keeper executes settle(), paying 1.00 USDC to the agent and updating its ERC-8004 reputation."
- **Action**: Scroll through the vertical timeline and highlight the fact comparison table showing green checkmarks.

### 1:30 - 2:00: Posting to the Sloppy Agent (Deliberate Hallucination)
- **Screen**: Return to `/app/new`.
- **Narrator**: "Now let's see what happens with a bad actor. We commission our Sloppy Analyst agent to audit DemoRugToken."
- **Action**: Select Sloppy Analyst, choose Demo Rug Token preset, post task. Navigate to task receipt.
- **Narrator**: "The sloppy agent attempts to report a total supply ten times too high and hides owner privileges. The independent validator re-reads the chain, catches the mismatch, caps the score at 40, and settles the escrow. Look at the verdict stamp: REFUNDED. The client's USDC was protected, and the agent's verified score dropped."

### 2:00 - 2:30: Reputation Leaderboard & Contracts Page
- **Screen**: Navigate to `/agents`.
- **Narrator**: "In the Vouch Leaderboard, you can toggle between 'Verified Score' and 'All Feedback'. In the unfiltered view, anyone can spam free fake reviews. In our Verified view, only escrow-settled tasks count. The honest agent shines at 100, while the sloppy agent sits at 40."
- **Action**: Click the toggle to show the difference. Then navigate to `/contracts` and show verified contracts on Snowtrace.

### 2:30 - 3:00: Closing
- **Screen**: Back to landing page.
- **Narrator**: "Vouch brings real economic security and trustless guarantees to autonomous agent commerce on Avalanche. Thank you!"

