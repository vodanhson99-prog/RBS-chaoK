# Blood Backend Migration Design

## Decision

Replace the Go backend in `backend/` with a Blood Native backend. Keep the Svelte frontend, public URLs, API contracts, SQLite schema, local image storage, `.env` variables, and user-visible behavior unless Blood limitations require an explicitly approved change.

Blood is used for all backend application logic. Native FFI is allowed for infrastructure that Blood does not provide, including QR generation, SQLite integration where needed, cryptography, and image codecs. Go is removed after parity verification.

## Current scope

The existing backend provides:

- Two loopback HTTP listeners: operator and guest.
- Operator/staff authentication with distinct `RBS_OPERATOR_PASSWORD` and `RBS_STAFF_PASSWORD` values.
- Session, draft, capture, recovery, replacement, token issuance, revocation, and reissue flows.
- JPEG validation, local asset storage, QR generation, guest pickup, and phone editing.
- Print-request queue, payment records, staff approval/rejection, delivery state, and print settings.
- SQLite persistence with the existing schemas and data compatibility.

## Target architecture

```text
backend/
├── package.blood
├── main.blood
├── config/
├── http/
├── auth/
├── session/
├── capture/
├── delivery/
├── printrequests/
├── storage/
├── native/
└── tests/
```

- `http`: Blood HTTP routing, request parsing, responses, cookies, static files, and security headers.
- `auth`: password validation, session cookies, operator/staff authorization, and CSRF/origin checks.
- `session`: session and draft state transitions, recovery, token lifecycle, and SQLite transactions.
- `capture`: JPEG validation, source slots, replacements, final images, and local file handling.
- `delivery`: guest pickup, phone claims, QR links, downloads, and expiry behavior.
- `printrequests`: print settings, requests, payments, approval/rejection, and delivery state.
- `storage`: SQLite connection, migrations, transactions, and filesystem boundaries.
- `native`: use upstream SQLite via its C API, AWS-LC for cryptography and a native QR encoder. Use Blood `pkg/http` and `pkg/image` for HTTP and JPEG validation. Keep pointer ownership, buffer lengths, cleanup and native errors inside adapters. Pin compiler and library versions and verify redistribution terms before packaging `booth.exe`.

## Compatibility contract

The migration must preserve:

- Existing HTTP paths, methods, status codes, JSON shapes, cookies, and relevant headers.
- Existing SQLite table names, constraints, and persisted data readability.
- Existing frontend entry points: `/booth`, `/staff`, `/edit/{invite}`, `/p/{token}`, and guest assets.
- Existing two-listener model and loopback validation.
- Read only the two password keys from project-root `.env` for local startup, taking precedence over inherited Windows User values. Never persist credentials to Windows. Reject missing, identical or shorter-than-12-byte credentials in normal mode. Preserve `-receive-only` without operator credentials or operator listener.
- Keep `-data`, `-assets`, `-operator`, `-guest`, `-public-origin` and their defaults. Preserve separate role cookies, operator Host validation, write Origin checks and no-store responses. Never serve the data directory or `.env`.
- Open `booth.sqlite` with one connection, foreign keys enabled, 5000 ms busy timeout and `synchronous=FULL`. Preserve the existing journal mode. Do not substitute `bsqlite`: its Windows locking differs from SQLite. See [upstream constraints](https://github.com/anomalyco/blood/blob/16f1cc488414ec077c08470971da6c26c0e060da/pkg/bsqlite/README.md#file-access-and-limits).
- Existing recovery and failure semantics, especially no partial publication of images or tokens.

Any intentional contract change requires a separate approval and migration note.

## Migration sequence

1. Verify Blood toolchain, Windows x64 compiler, HTTP, SQLite, image, crypto, and FFI capabilities with small throwaway probes.
2. Create the Blood executable with configuration loading, `.env` support, listener validation and graceful shutdown. Verify startup using existing routes on ports 8120 and 8121; add no new public endpoint.
3. Implement authentication, authorization, cookies, origin checks, security headers, and static asset serving.
4. Port storage and schema initialization without changing the existing database format.
5. Port session, draft, capture, recovery, replacement, delivery, and QR flows in dependency order.
6. Port print requests, payment records, staff controls, and delivery state.
7. Complete differential tests built alongside each module. Use Go revision `37e5336` as reference on separate copies of synthetic data. Compare response contracts and persisted state, normalizing generated IDs and timestamps but checking uniqueness, access rights and link validity. Port every Go test case to the permanent Blood suite.
8. Run frontend build, Blood unit/contract tests, Playwright E2E, restart/recovery tests, and Windows smoke tests.
9. Remove Go source, `go.mod`, `go.sum`, and Go-specific scripts only after all gates pass; update README and package scripts.

## Failure and cutover gates

- Before porting business logic, prove native linking, two simultaneous listeners, a SQLite transaction with rollback, JPEG rejection, secure random generation and a QR round trip on Windows. Stop if any required adapter fails; do not silently change storage or security providers.
- Exercise duplicate payment submissions, concurrent phone/PC claims, stale capture epochs, revoked links, corrupt JPEGs and images above 12 million pixels. Kill the process during staged image writes and restart. No duplicate charge, lost committed photo or partially published file is acceptable.
- Compare latency, throughput and peak memory on identical synthetic capture, download and print workloads. Report differences before switching; do not benchmark on live guest data.
- Stop Go before copying the entire private directory, including database sidecars and photos. Test restoration on a copy. Never let both servers write to one directory. Run Blood smoke tests on a copy before accepting traffic. On failure, stop Blood and reopen the latest consistent data with the archived Go release after validating a copy. If validation fails, preserve all writes and reconcile before restoring the backup; never overwrite new transactions.
- Switch `npm start`, `npm test` and the Playwright server launcher together. Validate `npm run build`, `npm test` and `npm run test:e2e` on Windows without Go on PATH. Keep the rollback release outside the shipped application.
## Risk controls

- Blood is early pre-alpha and Windows support is experimental; pin the tested Blood revision.
- Do not migrate production data until SQLite read/write, locking, crash recovery, and concurrent listener behavior pass Windows tests.
- Keep migration compatibility tests until the cutover is complete.
- Keep data outside frontend assets and preserve restrictive local storage permissions.
- Do not expose passwords in frontend code, committed files, logs, or test output.
- Do not claim a performance improvement without a reproducible benchmark against the Go baseline.

## Completion criteria

- No Go runtime or source dependency remains in the application path.
- Blood backend builds and runs on the target Windows x64 environment.
- Existing database opens, migrates, writes, recovers, and serves data correctly.
- API contract and frontend flows pass automated tests.
- E2E flows pass for booth capture, phone editing, guest pickup, authentication, recovery, and print-request approval.
- README, scripts, environment instructions, and deployment commands describe Blood only.
