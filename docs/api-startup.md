# Native API startup on Vercel

Vercel runs the API with native Node ESM. Transpiling `server.ts` by itself leaves imports such as `./src/utils/referenceCompiler` unchanged, which Node cannot resolve. The function can therefore build successfully and still return `500 FUNCTION_INVOCATION_FAILED` on its first request.

`npm run build` now builds the server before building the frontend. `scripts/build-server.mjs` bundles application modules into the existing ignored `server.js` artifact with esbuild, targeting Node 24 ESM. Third-party packages remain external package imports. The existing `api/server.ts` entry imports this generated file; no application environment values are embedded in the bundle. `.vercelignore` includes this build helper while continuing to exclude maintenance scripts.

Use the normal clean install and build workflow:

```sh
npm ci
npm run lint
npm run build
npm test
```

`tests/server-native-entry.test.ts` starts the actual API entry in a separate plain-Node process without the tsx resolver. It checks health 200, a JSON 404 and an honest unconfigured-provider 503. Provider credential values are blanked, the child uses an isolated temporary directory containing a synthetic `.env`, and external fetches are blocked. This verifies dotenv cannot restore a provider credential and the check makes no real AI or payment request. This closes the gap in the earlier tests, which executed source through tsx and masked native ESM resolution failures.

Local validation on the current-main application plus PR #9's Firebase/gRPC remediation: **235 passed, 0 failed, 0 skipped**, including the real Firestore emulator. Typecheck/build pass and the production dependency audit reports zero advisories. This record does not claim live Stripe, database IAM or subscriber migration verification.

PR #9 carries this runtime repair and the dependency update. PR #15 should retain its structured-data changes on top of this repaired application. Verify the immutable preview deployment's `/api/health` before merging. Main merges, production promotion, billing activation and existing subscriber migrations remain distinct actions; this fix changes no billing policy, credentials, Firestore rules or domain settings.
