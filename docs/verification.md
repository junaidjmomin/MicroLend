# Verification

Local checks used Windows, Node.js 26.13.1 and npm 11.2.0 for the app;
contract checks used an isolated Node 22.14.0 runtime.
The documented baseline is Node 22.14+ in the 22.x line.

| Check | Observed result |
| --- | --- |
| Frontend clean install | Passed: 1,070 packages |
| Frontend TypeScript | Passed |
| Frontend ESLint | Passed: no errors or warnings |
| Next.js production build | Passed, including static generation and typechecking |
| Backend offline tests | 9 passed, 0 failed |
| Contract smoke tests | 2 passed on each of two clean local runs; 21 Solidity sources compiled |
| Repository hygiene | Common credential signatures and local/runtime paths checked |
| Local screenshot | Actual frontend captured with no wallet or backend |

## Repairs And Reproduction

The initial frontend build failed on BigInt target configuration, readonly
contract-result narrowing, an outdated SDK property and upstream buffer types.
The app now targets ES2020, narrows tuple/object responses explicitly and uses
the SDK's current proof collection property. TypeScript 5.6.3 is pinned to match
Anon Aadhaar 2.4.3's published source types. No typecheck bypass is enabled.
The navbar uses an external-store subscription for scroll/hydration state.

From the repository root:

```sh
npm ci --prefix frontend --ignore-scripts
npm ci --prefix backend --ignore-scripts
npm run lint
npm run typecheck
npm run build
npm test
npm ci --prefix contracts
npm run contracts:test
```

Backend tests block external HTTP, prohibit Groq construction in no-key checks,
and use synthetic CSV data and temporary SQLite files. They exercise local
fallback bands, health/docs, empty marketplace, missing borrowers, disabled
chain registration and statement persistence.

See [contract verification](contract-verification.md) for simulated-network
isolation and repeatability checks. Contract tests do not use Sepolia or real
funds. Successful tests are not a contract security audit.

## Limits

No live AI assessment, identity verification end to end, wallet transaction,
Telegram message, cloud deployment or dependency-security audit was performed.
Node 26 emitted experimental-storage/deprecation warnings during successful
builds. Dependency installs reported upstream deprecations and a Git-hosted
snarkjs integrity-check warning. See [architecture](architecture.md) for
authentication, data-retention, ABI synchronization and financial limitations.
