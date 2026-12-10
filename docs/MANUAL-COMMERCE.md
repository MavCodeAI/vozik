# Manual sales preview

No payment gateway or automated checkout is needed. The seller receives funds independently and records an independently verified exact USD order amount and unique reference. No payment processing or refunds are performed by the software.

The existing loopback SQLite preview has customer registration, password sign-in (salted scrypt), expiring bearer sessions, order ownership, a manual approval dashboard at /admin, and device/license revocation. Administrator access is disabled unless a strong private token file is configured via VOZIK_ADMIN_TOKEN_FILE. Keep this file, the database and signing private key outside the repository and desktop package. The local portal is not designed to be exposed directly to the internet.

Run npm run commerce:preview with VOZIK_COMMERCE_DB pointing to a private database path, optionally VOZIK_LICENSE_PRIVATE_KEY_FILE for signing. Existing order-code recovery stays separate from account-based orders. Account-based grants have seven-day offline leases. Revocation blocks future issuance; an already issued lease may remain valid until expiry. Older version-1 perpetual grants cannot be remotely revoked. There is no automatic renewal client yet; the account portal issues a renewed grant for manual import.

Commercial-only entitlement checks are in the desktop main process. The free beta is unchanged. Commercial builds require a pinned public key in src/license-trust.json with edition set to commercial, and signed packaging. This is not tamper-proof DRM and must be validated separately before launch.

Arabic, Pashto and Dari/Farsi desktop interface choices include primary controls and many advanced labels. Remaining descriptions and dynamic messages need translation review. Do not translate user text or AI responses. Native Windows and full new account/admin E2E acceptance remain pending.

## Deployment gates

Use a dedicated production database and hosting, not another application's existing database. The current database is local SQLite; managed PostgreSQL migration and deployment remain pending. Add HTTPS, production authentication/account recovery, admin credential rotation, backups, monitoring, rate limiting, and validated deployment configuration before public access. Review seller terms, privacy and refund policy. No external services, real payment, production signing key or paid resources were provisioned.

Existing 109 tests and Linux Electron regression check passed; new account/admin operations and all new language-switching paths have not yet been fully exercised.
