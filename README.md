#Mimi::you#

Aesthetic intelligence, sovereign taste architecture, and editorial composition.

www.mimi.you

Mimi Studio is an AI-native creative environment that transforms personal references, cultural research, visual language, and creative intentions into structured aesthetic intelligence and publishable work.

Rather than treating generation as an isolated interaction, Mimi cultivates a persistent creative archive in which references, interpretations, compositions, and editorial decisions inform subsequent work.

From taste to infrastructure.

01 — Product Architecture

Mimi operates through interconnected creative chambers, each contributing to the cultivation, interpretation, and application of aesthetic intelligence.

Chamber	Function
Studio	Generative composition and monograph production
Tailor	Aesthetic calibration and personalized creative direction
Scry	Reference interpretation and discovery
Taste Graph	Relational mapping of aesthetic and conceptual signals
Pocket & Stands	Reference collection, organization, and retrieval
Obsidian Mirror	Reflective interpretation and creative inquiry
Darkroom	Visual analysis, image treatments, and generation
Cultural Atlas	Cultural research, lineage, and contextual intelligence
Proscenium	Exhibition, circulation, and seasonal intelligence
Curatorial Salon	Collaborative creative discourse
The Clique	Peer circulation and shared intelligence
The Edit	Personal collection and considered acquisitions
Wardrobe	Garment, material, and stylistic intelligence
Identity Vault	Persistent identity and user-owned aesthetic data

Creative Intelligence Loop

Collect → Interpret → Calibrate → Compose → Curate → Publish → Recontextualize

Creative outputs should remain connected to the references, intentions, and contextual intelligence that informed their construction.

02 — Editorial Composition

Mimi’s monograph system translates creative inquiries into structured, visually articulated editorial artifacts.

An issue may include:

* Editorial covers and monograph compositions
* Narrative acts and conceptual development
* Visual and cultural references
* Semiotic interpretation and actionable touchpoints
* Cultural lineage and contextual research
* Creative direction and calibration
* Editorial plates and carousel compositions
* Publication and export artifacts

Generated intelligence should be specific to the user’s inquiry, references, and approved aesthetic profile.

Avoid unconditional injection of unrelated cultural frameworks, static trend reports, generic recommendations, or decorative intelligence.

03 — Intelligence & Data Principles

Mimi distinguishes between:

* User-authored information
* Uploaded and collected references
* AI-generated interpretations
* Verified external research
* Inferred aesthetic relationships
* Approved persistent intelligence
* Published and circulated artifacts

Structured data, including JSON and JSON-LD, supports interoperability, provenance, internal intelligence, and export.

Raw machine-readable representations should not replace thoughtfully formatted human-readable interfaces.

AI-generated interpretations must remain distinguishable from verified information and explicit user preferences.

Private collections must remain private unless deliberately shared or published.

04 — Technical Architecture

* Frontend: React / Vite
* Runtime: Node.js 24
* Package management: npm
* Application server: Node HTTP server
* AI generation: Gemini API
* Authentication: Firebase Authentication
* Cloud persistence: Cloud Firestore
* Deployment: Vercel
* Production domain: www.mimi.you
* Production branch: main

The repository configuration and committed dependency lockfile are the canonical sources of truth for the build environment.

05 — Local Development

Prerequisites

* Node.js 24
* npm compatible with the project’s lockfile
* Git
* Configured environment variables for connected services

Confirm the runtime before installing dependencies:

node --version
npm --version

Installation

npm ci

Use npm ci for reproducible installations from the committed lockfile.

If installation fails, resolve the underlying dependency or environment error before continuing.

Environment

cp .env.example .env

Configure the required environment variables using .env.example as the reference.

GEMINI_API_KEY must remain server-side. Never expose private credentials through client-side environment variables or commit them to source control.

Development Server

npm run dev

Local application:

http://localhost:3000

Without a configured AI key, issue creation supports a clearly labeled local template draft.

Local template output must not be represented as completed AI-generated intelligence.

06 — Dependency Management

Canonical Package Manager

npm is the canonical package manager for local development, CI, and Vercel deployments.

The following files must remain synchronized:

* package.json
* package-lock.json

A Bun lockfile does not replace or update the npm lockfile.

Do not introduce competing package-management workflows without an intentional migration.

Adding or Updating Dependencies

Use the appropriate npm command:

npm install <package-name>
npm install --save-dev <package-name>
npm uninstall <package-name>

After modifying dependencies, validate the resulting installation:

npm ci
npm run lint
npm run build
npm test

Commit the manifest and lockfile together.

Automated integrations and AI coding assistants must follow the same dependency-management requirements.

07 — Build Validation

Before opening or merging a pull request, execute:

npm ci
npm run lint
npm run build
npm test

To validate the production runtime locally:

NODE_ENV=production npm start

Smoke-test the application and its health endpoint.

A successful development server does not guarantee a successful production build.

Required validation should cover:

* Dependency installation
* Type and lint checks where configured
* Production compilation
* Automated tests
* Server initialization
* Environment-variable handling
* API readiness
* Authentication and persistence
* Relevant user-facing functionality

Protect the production branch with required CI checks where supported.

08 — Troubleshooting npm Exit Code 1

An npm exit code of 1 indicates that a command failed. It is not a diagnosis of the underlying problem.

Always inspect the first actionable error in the installation or build logs.

Failure	Recommended investigation
npm ci fails	Check manifest and lockfile synchronization
ERESOLVE	Investigate incompatible peer dependencies
EBADENGINE	Verify Node.js and npm compatibility
Missing module	Verify dependency declaration and installation
TypeScript failure	Resolve incorrect types, imports, or interfaces
Build failure	Inspect compiler output and environment requirements
Test failure	Identify the regression before merging
Runtime failure	Verify server initialization and environment configuration
Local success, Vercel failure	Compare runtime versions, install commands, environment variables, and deployment settings

For lockfile inconsistencies, use the designated Node.js runtime and run:

npm install
npm ci

Review and commit the resulting lockfile changes.

Do not routinely:

* Delete the lockfile
* Use --force to suppress dependency conflicts
* Introduce --legacy-peer-deps without a documented compatibility requirement
* Disable TypeScript or lint validation to make builds pass
* Remove tests to conceal regressions
* Change production configuration without identifying the original failure

Resolve the underlying error rather than suppressing its exit status.

09 — Vercel Deployment

The production application is deployed through Vercel and served at:

https://www.mimi.you

Deployment Configuration

* Production branch: main
* Node.js: 24.x
* Install command: npm ci
* Build command: npm run build
* Deployment configuration: repository-defined Vercel configuration

Verify the connected GitHub repository and Vercel project before changing deployment settings.

Preserve the existing production domain, environment variables, and routing configuration during repository migrations.

The Vercel configuration routes frontend traffic and server-side /api/* requests, including Live Salon /live traffic.

Live Salon requires the appropriate Fluid Compute configuration.

Deployment Verification

After each deployment, verify:

/api/health

The health endpoint must report application readiness without exposing credentials or sensitive configuration.

Also confirm:

* Application loads successfully
* Authentication operates on the intended domain
* AI generation reaches the server-side provider
* Firestore reads and writes target the intended database
* Existing issues and user data remain accessible
* Publication and export workflows function correctly

Validate preview deployments before promoting significant architectural changes to production.

10 — Firebase & Persistence

The public Firebase application configuration resides in:

firebase-applet-config.json

Optional VITE_FIREBASE_* environment variables override supported configuration values.

VITE_FIREBASE_DATABASE_ID selects the intended Firestore database.

These values are incorporated at build time. Redeploy after modifying them.

Authorized Domains

Ensure the following domains are authorized in Firebase Authentication:

www.mimi.you
mimi.you

Firestore Rules

Deploy repository-defined Firestore security rules to the intended database using the Firebase console or an authenticated Firebase CLI.

Vercel deployments do not automatically publish Firestore security rules.

Persistence Principles

* New cloud issues are private by default.
* Updating an issue must preserve its persistent identity.
* Revisions must preserve appropriate creation metadata and visibility settings.
* Ghost Mode stores drafts locally within the browser.
* Local storage does not synchronize across devices.
* Temporary blob: URLs are not durable media references.
* Persistent media requires appropriately configured object storage.
* Publication and circulation require intentional visibility changes.

11 — Implementation Standards

All contributors, integrations, and automated coding assistants should observe the following conventions.

Preserve Existing Architecture

Inspect existing schemas, components, services, and persistence mechanisms before introducing replacements.

Prefer extending established infrastructure over creating redundant systems.

Maintain Data Integrity

Preserve user-owned records, stable identifiers, reference relationships, access permissions, and provenance.

Schema changes require deliberate compatibility and migration considerations.

Maintain Interface Coherence

New functionality must have a defined purpose within the existing chamber architecture.

Avoid duplicate controls, redundant navigation, raw debugging output, and unnecessary visual complexity.

Maintain Intelligence Quality

Generated content should be contextual, differentiated, inspectable, and useful.

Do not substitute static placeholder intelligence for functional generation without explicitly labeling it.

Validate Before Completion

An implementation is not complete solely because code has been written.

Confirm integration, production compilation, relevant tests, persistence behavior, and user-facing functionality.

Document unresolved limitations instead of presenting partial implementations as finished systems.

12 — Definition of Done

A change is considered complete when:

* Its functional intent is implemented.
* Existing functionality remains intact.
* Dependency files are synchronized.
* Required build and test checks pass.
* Relevant data persists correctly.
* Permissions and privacy boundaries are preserved.
* The production runtime is compatible.
* The interface is coherent with Mimi’s design system.
* Documentation reflects meaningful architectural changes.

Mimi Studio

An independent aesthetic intelligence environment for cultivating taste, organizing creative knowledge, and producing considered editorial work.

Mimi turns taste into infrastructure.