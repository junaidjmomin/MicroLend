# Contract Verification

## Reproduce

Use Node 22.14.0 (npm 10.9.2) to match the contract CI runtime. From the
repository root:

```sh
cd contracts
npm ci --no-audit --no-fund
npm test
```

No `.env`, RPC URL, private key, wallet, running node or deployment metadata is
needed. Package installation and the first Solidity compiler download require
internet access; contract execution itself uses only an in-process simulation.

`npm test` runs `scripts/test-local.cjs`. That runner:

- Gives Hardhat an allowlisted environment without provider/key variables,
  `NODE_OPTIONS`, dotenv options or inherited Hardhat settings.
- Sets `MICROLEND_LOCAL_TESTS=1`, bypassing dotenv and the configured Sepolia and
  Etherscan settings without reading their environment values.
- Cleans generated artifacts and runs only `test/MicroLend.test.js` with a fixed
  `--network hardhat`; it does not forward extra command-line arguments.
- Disables the telemetry prompt and opts out of tracking.

The smoke-test file also rejects a network name other than `hardhat` before its
fixtures execute. Solidity uses the existing 0.8.27 compiler configuration,
Cancun EVM target, viaIR and optimizer (200 runs). Deployments in test fixtures
are simulated; no deployment script or real-chain transaction is run.

## Executed Results

Executed on Windows with Node 22.14.0:

| Check | Result |
| --- | --- |
| Clean `npm ci --no-audit --no-fund`, npm 11.20.0 | Passed, 585 packages |
| First `npm test` | 21 Solidity files compiled; 2 passed, 0 failed |
| Fresh `npm ci --no-audit --no-fund`, npm 10.9.2 | Passed, 585 packages |
| Second `npm test` | 21 Solidity files compiled; 2 passed, 0 failed |
| Core and SBT artifact SHA-256 comparison | Identical across both clean runs |
| Runner/config isolation assertions using invalid sentinels | Passed |
| JavaScript syntax and Git whitespace checks | Passed |
| Workflow YAML, action SHAs, permissions and command assertions | Passed |

The two existing tests cover owner-only borrower registration and a complete
fund/repay flow that mints a non-transferable credit token with a data URI.
Isolation assertions checked that credentials and injection options were absent
from child environments, commands stayed fixed to the simulation, and the
local-test configuration did not call dotenv or define Sepolia.

The existing lockfile was not changed. Installs emitted transitive dependency
deprecation warnings; the npm 11 install also warned about unapproved optional
native install scripts. The npm 10 install and both test runs succeeded. An npm
security audit was not performed. Ignored `contracts/.tools/` contains local
verification runtimes only and is not required by CI.

## CI And Limits

`.github/workflows/contract-checks.yml` contains only the `contractcheck` job.
Its checkout/setup-node actions use pinned revisions;
permissions are read-only and checkout does not persist credentials. It installs
from the lockfile and runs the same `npm test` command without repository secrets.

GitHub execution is recorded separately from these local results. External
network behavior, deployment readiness and comprehensive contract security are
not established by smoke tests. No real RPC request, original credential use,
or deployment script was involved.
