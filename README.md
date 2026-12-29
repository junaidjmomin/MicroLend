# MicroLend

A micro-lending prototype exploring borrower stake, cash-flow assessment and wallet-linked repayment reputation. Built with Next.js, Express and Solidity, targeting Ethereum Sepolia.

![MicroLend local landing page](docs/screenshots/landing.png)

**Status:** portfolio / development prototype. Not audited, not production-ready, and not evidence of real lending activity or validated creditworthiness. Do not use real funds, Aadhaar documents or bank statements.

## What Is Implemented

- Borrower onboarding with browser-side Anon Aadhaar integration and an explicitly test-only demo bypass.
- CSV statement metrics and optional Groq assessment, with a local rule-based fallback when no key is configured.
- Marketplace and wallet dashboards that read contract state; borrower stake, funding, EMI/lump-sum repayment and default handling in `MicroLendCore`.
- A non-transferable ERC-721 credit token in `MicroLendSBT`, updated on loan completion.
- Express API backed by `sql.js` (SQLite), plus a separately launched Telegram reminder bot.

## Run Locally

Use **Node.js 22 (22.14+)** and npm. Run these commands from the repository root; the actual application is in `frontend/`.

```sh
npm ci --prefix frontend
npm run dev
```

Open [localhost:3000](http://localhost:3000). The landing page and disconnected-wallet screens need no API keys, backend or wallet. RPC reads default to localhost; unavailable backend/contract data is not replaced with fake activity.

For the local API, in another terminal:

```sh
npm ci --prefix backend
npm run dev:backend
```

Health: [localhost:3001/api/health](http://localhost:3001/api/health). API reference: [localhost:3001/docs](http://localhost:3001/docs). No environment files are required for these defaults. Blank templates are provided for optional configuration; see [local setup](docs/local-development.md).

## Architecture

```text
frontend/   Next.js 16, React 19, TypeScript, Tailwind, wagmi/viem
backend/    Express 5, sql.js, CSV analysis, optional external integrations
contracts/  Solidity, OpenZeppelin, Hardhat
docs/       Architecture, request flows, setup and verification notes
```

The UI talks directly to contracts for lending state and to the API for onboarding/analysis. The API's SQLite records are not a synchronized chain index. See the [architecture diagram](docs/architecture.md) and [sequence diagrams](docs/flows.md) for the actual boundaries.

## Verification

```sh
npm test
npm run lint
npm run typecheck
npm run build
npm ci --prefix contracts
npm run contracts:compile
npm run contracts:test
```

Backend tests block outbound HTTP and use temporary data. Contract tests use an in-process Hardhat network, not Sepolia. [Verification notes](docs/verification.md) distinguish executed checks from deferred checks; this list is not a claim that everything passes.

## Important Limitations

- Verification is enforced by UI flow, not cryptographically checked by the API or contracts. API mutations lack authentication and must not be exposed publicly.
- Contract eligibility is owner-managed. Backend chain writes are off by default and require explicit opt-in; frontend wallet actions are separate and can send transactions if configured.
- Statement parsing, model output and risk bands are experimental. They are not validated underwriting, investment advice or guaranteed returns.
- SQLite persistence, raw statement retention, missing chain reconciliation and limited test coverage need substantial work before any real deployment.
- No deployment address or production adoption is asserted. Previously stored deployment metadata was removed as generated state.

## Attribution And Licensing

Original contributor history and source attribution are retained.

Original project code is licensed under the [MIT License](LICENSE), except
separately licensed components. The backend retains its [ISC License](backend/LICENSE),
and Solidity files retain their MIT SPDX headers. Third-party dependencies and
existing notices keep their own terms.
