# Security And Safe Review

MicroLend is an unaudited prototype. Do not expose its unauthenticated API to a public network, use real funds, or upload real identity/financial documents.

- Never commit `.env` files, signing keys, RPC credentials, bot tokens, uploads, local databases or browser profiles. Commit only blank/example configuration.
- Chain writes are disabled by default on the backend; enabling them does not fix missing authorization or proof validation. Browser wallet writes are a separate mechanism.
- Treat any credential previously committed as compromised. Removing it from the current tree does not remove it from Git history. Rotate/revoke at the provider and separately review history before publication.
- Do not reuse an exposed wallet private key. Source cleanup cannot make that wallet safe.
- Reports should contain affected code paths and redacted details, never live keys, real Aadhaar data or bank statements.

No production security review, formal audit or validated underwriting model is claimed. Local smoke tests are not a security certification.
