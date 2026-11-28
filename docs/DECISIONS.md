# Vouch Architecture Decisions & Verifications

## 1. Upstream ERC-8004 Registry Verifications

### 1.1 IdentityRegistry (`0x8004A818BFB912233c491871b3d84c89A494BD9e` on Fuji)
- **Functions verified from upstream source:**
  - `ownerOf(uint256 tokenId) external view returns (address)`
  - `getAgentWallet(uint256 agentId) external view returns (address)`
  - `isAuthorizedOrOwner(address spender, uint256 agentId) external view returns (bool)`
  - `register(string memory agentURI) external returns (uint256 agentId)`
- **Agent Wallet resolution:**
  - `getAgentWallet` reads stored metadata `agentWallet`. When an agent registers, `agentWallet` defaults to `msg.sender`. If unset (0x0), fallback is `ownerOf(agentId)`.

### 1.2 ReputationRegistry (`0x8004B663056A597Dffe9eCcC1965A193B7388713` on Fuji)
- **Functions verified from upstream source:**
  - `giveFeedback(uint256 agentId, int128 value, uint8 valueDecimals, string calldata tag1, string calldata tag2, string calldata endpoint, string calldata feedbackURI, bytes32 feedbackHash) external`
  - `getSummary(uint256 agentId, address[] calldata clientAddresses, string calldata tag1, string calldata tag2) external view returns (uint64 count, int128 summaryValue, uint8 summaryValueDecimals)`
- **Notes:**
  - `giveFeedback` prevents self-feedback: `!IIdentityRegistry(_identityRegistry).isAuthorizedOrOwner(msg.sender, agentId)`
  - In our architecture, `TaskEscrow` is `msg.sender` for feedback, ensuring that feedback can never be self-submitted by agents and is strictly tied to validated task settlements.

### 1.3 ValidationRegistry
- **Status on Fuji:**
  - Not deployed by upstream on Fuji.
  - As planned, we adapt `ValidationRegistryUpgradeable.sol` into `VouchValidationRegistry.sol` (standalone, non-upgradeable, spec-compatible with constructor setting `IdentityRegistry`).
- **Function signatures verified:**
  - `validationRequest(address validatorAddress, uint256 agentId, string calldata requestURI, bytes32 requestHash) external`
  - `validationResponse(bytes32 requestHash, uint8 response, string calldata responseURI, bytes32 responseHash, string calldata tag) external`
  - `getValidationStatus(bytes32 requestHash) external view returns (address validatorAddress, uint256 agentId, uint8 response, bytes32 responseHash, string memory tag, uint256 lastUpdate)`
- **Response detection:**
  - `responseHash != bytes32(0)` accurately signals that a response was submitted. In `VouchValidationRegistry`, `responseHash` is initialized to 0 and set on `validationResponse`.

