# Architecture

This diagram describes the checked-in implementation, not a proposed production platform. Dashed edges are optional integrations and are not required for a disconnected UI preview.

```mermaid
flowchart LR
    Visitor[Browser / wallet user]
    UI[Next.js frontend]
    Identity[Anon Aadhaar browser SDK]
    API[Express API :3001]
    Store[(sql.js / SQLite file)]
    Uploads[(Local CSV uploads)]
    Rules[Local rule-based assessment]
    Groq[Groq model API]
    Price[CoinGecko ETH / INR]
    Signer[Backend owner signer]
    RPC[Ethereum RPC]
    Core[MicroLendCore]
    SBT[MicroLendSBT]
    Bot[Separate Telegram process]
    Telegram[Telegram Bot API]

    Visitor --> UI
    UI --> Identity
    UI -->|Onboarding and statement REST calls| API
    API --> Store
    API --> Uploads
    API -->|No Groq key or provider error| Rules
    API -.->|Metrics only, optional key| Groq
    API -.->|Price routes| Price
    API -.->|ENABLE_CHAIN_WRITES=true only| Signer
    Signer -.->|Owner registration and eligibility writes| RPC
    UI -->|viem reads and wallet-signed writes| RPC
    RPC --> Core
    Core -->|Completion triggers mintOrUpdate| SBT
    Bot -.->|Loan polling| RPC
    Bot --> Store
    Bot -.->|Reminders and link commands| Telegram
```

## Code Map

| Concern | Source |
| --- | --- |
| Routes and providers | `frontend/src/app/`, `frontend/src/app/providers.tsx` |
| REST client | `frontend/src/lib/api.ts` |
| Wallet config / independent contract reads | `frontend/src/lib/wagmi.ts`, `frontend/src/lib/contracts.ts` |
| Identity SDK and test bypass | `frontend/src/hooks/useAadhaarVerification.ts` |
| API entry / storage | `backend/server.js`, `backend/db/init.js` |
| CSV metrics and assessment | `backend/routes/statement.js`, `backend/routes/groq.js` |
| Owner-authorized registration | `backend/services/blockchain.js` |
| Stake, loans, repayment, default and tiers | `contracts/contracts/MicroLendCore.sol` |
| Non-transferable credit metadata | `contracts/contracts/MicroLendSBT.sol` |

## Trust And Data Boundaries

- The API binds to loopback by default and accepts requests from the frontend at `http://localhost:3000`. CORS is not authentication.
- Identity proof generation happens in the browser. API registration accepts a wallet/hash and marks it verified without checking a proof or wallet signature. The contract relies on owner registration rather than a ZK verifier.
- Uploaded CSVs are retained locally. Only computed metrics are passed to Groq, but metrics, assessments, wallet identifiers and Telegram links may still be sensitive. There is no retention/encryption policy implemented.
- The browser reads lending state directly through wagmi and a separate viem client. Both use the same configurable RPC URL, defaulting to localhost. Mainnet is not offered by the wallet configuration.
- SQLite stores onboarding, analyses, loan records and Telegram links. There is no continuous event-indexing/reorg reconciliation service; API loan records can diverge from chain state.
- `MicroLendCore` uses ETH values in wei. INR prices are UI/API conversions, not an on-chain price oracle. Tier thresholds (1, 3, 5 completed loans) are prototype rules, not credit ratings.
- The bot is a separate process with outbound messaging side effects. It is never started by the normal API or frontend commands.

## Known Prototype Gaps

- The onboarding form collects a requested amount but `uploadStatement` sends only the file and wallet address; the API therefore assesses against its INR 10,000 default. This is documented rather than silently presented as correct underwriting.
- CSV date parsing assumes day/month/year for three-part dates, while volatility groups by the first seven characters of the raw date. These assumptions can disagree. Empty positive-balance sets can also produce non-finite metrics.
- Groq responses are parsed as JSON without a result schema or enforcement of every lending rule. The local fallback is deterministic, but neither path has empirical credit-risk validation.
- Some UI ETH conversions use JavaScript `Number` before converting to `bigint`, and displayed repayment estimates are not uniformly calculated like the contract. Do not treat the UI as an exact financial ledger.
- The backend's hand-written borrower-profile ABI differs from the Solidity struct, and ABI definitions are duplicated across clients. Integration correctness is not established by the small local contract smoke suite.
- This cleanup does not repair these product-level issues or claim complete test coverage.
