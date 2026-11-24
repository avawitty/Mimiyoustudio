# Mimi::you

Sovereign taste architecture and physical-feel monograph zine folio (`www.mimi.you`): Studio, Tailor, Scry, Taste Graph, Stands & Pocket, Obsidian Mirror, Darkroom, Curatorial Salon, The Clique, The Edit, Wardrobe, and Identity Vault.

## Local development

Use Node.js 24.

```sh
npm ci
cp .env.example .env
# Configure GEMINI_API_KEY in .env; never commit it.
npm run dev
```

The app runs on http://localhost:3000. Without the AI key, issue creation produces a labeled local template draft.

### Dependency updates

Use npm with Node.js 24 for dependency changes. Vercel installs with `npm ci`, which requires `package.json` and `package-lock.json` to agree. After adding, removing, or updating a dependency (including automated integrations), run `npm install` and commit both files together. Updating `bun.lock` alone does not update Vercel's npm lockfile.

Before pushing, run `npm ci` and the checks below. CI runs these checks on pull requests; use pull requests and require the CI check before merging to catch failures before they reach production. Direct pushes to `main` bypass this pull-request validation.

```sh
npm run lint
npm run build
npm test
NODE_ENV=production npm start
```

## Vercel

Source repository: `avawitty/mimiyou`, production branch `main`.

The Vercel project serving `www.mimi.you` is `mimiyou`, connected to this repository. Keep its existing domain and environment variables when updating source code. Set `GEMINI_API_KEY` as a sensitive server-side environment variable. The Vercel configuration builds the frontend and routes `/api/*` and Live Salon `/live` traffic to the Node HTTP server. Live Salon requires Fluid Compute.

Check `/api/health` after deployment. The endpoint reports readiness without exposing credentials. Verify the new deployment before promoting it to the custom domain.

## Firebase

The public web app configuration lives in `firebase-applet-config.json`, including the custom Firestore Database ID. Optional `VITE_FIREBASE_*` environment variables override those defaults; the supported names are in `.env.example`. `VITE_FIREBASE_DATABASE_ID` selects a different Firestore database when needed. These are build-time values, so redeploy after changing them. Firebase confirms the configured `mimiyou` project and `mimiyou-ce618.firebaseapp.com` Auth domain belong together.

Add `www.mimi.you` and `mimi.you` under Authentication → Settings → Authorized domains. Deploy the repository's Firestore rules to the intended database through the Firebase console or an authenticated Firebase CLI. A Vercel deployment does not publish Firestore rules.

New cloud issues are private. Updating a spread preserves its issue ID and the cloud document's creation time and visibility. Ghost Mode stores drafts in this browser. Local storage and uploaded `blob:` media URLs do not sync between devices; durable media uploads need separate object storage.
