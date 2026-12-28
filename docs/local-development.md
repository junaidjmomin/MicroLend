# Local Development

## Runtime And Install

Use Node.js 22.14 or later in the 22.x line (see `.nvmrc`). Install dependencies separately for the services you need. The root package only forwards commands; it has no application dependencies.

```sh
npm ci --prefix frontend
npm ci --prefix backend
# Optional, only for local contract compile/tests:
npm ci --prefix contracts
```

The frontend `.npmrc` retains the original `legacy-peer-deps` setting required by its lockfile/dependency graph. Installs emit upstream deprecation warnings, and the Anon Aadhaar graph includes a Git-hosted snarkjs dependency. Git and network access to dependency registries are required. No paid service is needed for installation, local preview or tests.

TypeScript is pinned to 5.6.3 for compatibility with Anon Aadhaar 2.4.3,
which publishes its TypeScript sources as its public type entry.
TypeScript 5.9 reports incompatible upstream ArrayBuffer/Buffer assertions.
Application typechecking remains enabled; no build-error bypass is configured.

## Frontend-Only Review

```sh
npm run dev
```

Open `http://localhost:3000` (use this hostname, not a LAN address). Browse `/`, `/borrow`, `/borrow/onboard` and `/borrow/request` without a wallet. Disconnected screens are intentional. `/lend` attempts contract/price reads and may display an error when the services are unconfigured. Do not create fake balances, loans or underwriting results for screenshots.

No `.env.local` is required. To configure one, copy `frontend/.env.example` to `frontend/.env.local` (`Copy-Item` in PowerShell or `cp` in a POSIX shell). `NEXT_PUBLIC_*` values are public browser configuration, never private-key storage. Restart the dev server after changing them; production builds embed these values.

| Variable | Default / purpose |
| --- | --- |
| `NEXT_PUBLIC_BACKEND_URL` | `http://localhost:3001`; client appends `/api` |
| `NEXT_PUBLIC_SEPOLIA_RPC_URL` | `http://127.0.0.1:8545`; shared by wagmi and viem |
| `NEXT_PUBLIC_CONTRACT_ADDRESS` | Zero address; no deployment is preconfigured |
| `NEXT_PUBLIC_SBT_ADDRESS` | Zero address; no credit-token deployment preconfigured |
| `NEXT_PUBLIC_AADHAAR_TEST_MODE` | Set `true` only for synthetic/test identity flows; example enables it |

Wallet integration targets Sepolia. The local RPC default is for safe disconnected viewing, not a promise that all wallet flows work against a stock Hardhat node (which has a different chain ID). Configuring a real RPC and contracts is a separate, potentially transaction-producing workflow, not required for this portfolio preview.

## API Without External Credentials

```sh
npm run dev:backend
```

The API loads `backend/.env` when started via this command. Without one, it binds to `127.0.0.1:3001`, creates `backend/microlend.db`, and uses local assessment fallback. The health and API-docs endpoints do not require external services. The price endpoints still contact CoinGecko; avoid them for fully offline checks. The Telegram process is not started.

| Variable | Purpose |
| --- | --- |
| `HOST`, `PORT` | Loopback bind and port (default 3001) |
| `GROQ_API_KEY` | Optional live assessment; leave blank for local fallback |
| `COINGECKO_API_KEY` | Optional Demo API key; no key still uses public price API |
| `ENABLE_CHAIN_WRITES` | Disabled unless exactly `true`; keep disabled for review |
| `SEPOLIA_RPC_URL`, `PRIVATE_KEY` | Optional owner signer configuration; never reuse exposed material |
| `NEXT_PUBLIC_CONTRACT_ADDRESS` | Backend's target core-contract address |
| `TELEGRAM_BOT_TOKEN` | Used only by the separate bot; do not run it for preview |
| `MICROLEND_DB_PATH`, `MICROLEND_UPLOAD_DIR` | Optional local data paths; tests use isolated temporary paths |

Backend mutations have no authentication. Bind only to loopback; do not deploy this API publicly. The register-onchain endpoint responds `503` while writes are disabled, and statement upload skips the background signer entirely.

## Local Tests, Not Deployment

```sh
npm test
npm run contracts:compile
npm run contracts:test
```

Backend tests explicitly block outgoing HTTP in the API child process, use synthetic CSV contents and remove their temporary database/uploads. Contract tests deploy only to the in-process Hardhat network. No `.env` or real signing key is needed. The first contract compile downloads the public Solidity compiler if not already cached.

`contracts/.env.example` contains blank optional remote-network settings. Do not run `deploy:sepolia`, `backend/telegram-bot.js`, or upload real documents for portfolio verification. The existing deployment script writes env files and `contracts/deployment.json`; generated deployment state is ignored, not a source of verified production claims.

## Screenshots

Capture the actual local frontend with a fresh headless Chrome profile, never an existing browser/login profile. `scripts/capture-screenshots.ps1` captures only the landing page and disconnected request screen, with no wallet, backend, transaction, uploaded identity or customer data. It stores the isolated browser profile in the private-notes sibling directory. See [screenshot notes](screenshots/README.md) for capture status.
