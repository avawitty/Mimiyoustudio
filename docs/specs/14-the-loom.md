# The Loom — Campaign Intelligence & Platform Orchestration

## V1 workflow

Open **The Loom** from the chamber directory or `/loom` (`#chamber=loom` also works).

1. Review the brand doctrine. A new workspace inherits saved Tailor Axis 10 brand identity when available, otherwise it starts from the proposed Mimi doctrine. Save reusable doctrines explicitly. Campaigns keep a doctrine snapshot and version; editing one campaign does not rewrite another campaign. Personal Tailor conditioning is optional and separately referenced.
2. Compose through Ideate, Comprehend or Translate. Provide an intention, objective, product entry point, reference notes, selected Pocket items or previous editions. The existing Concordance compiler resolves selected references and preserves their field authorizations and publication permissions. Reference resolution can be refreshed explicitly.
3. Compile a local source draft or request Mimi reasoning. Local compilation is a labeled editorial template. Optional reasoning uses the existing `/api/gemini/chat` route, including its authentication, allowance, BYOK and error handling. No provider credentials are introduced. Review the editable source thesis and approve one or more creative approaches.
4. Select audiences, then compile and review independent Instagram, X, TikTok and Pinterest dossiers. Each includes audience hypothesis, rationale, hook, narrative, formats, copy, distribution, evaluation and experiment. The reusable audience matrix is saved separately from campaign snapshots.
5. Approve dossiers to compile the manifest. Shared reference sheets, hero compositions and walkthrough recordings are masters; platform-specific cards, carousel, Story and video sequences are derivatives. Specs cover subject, composition, hierarchy, dimensions, duration, typography, palette, motion, sound and accessibility. Copy and attribution requirements are explicit production tasks.
6. Track task progress and produced asset locations. Dependencies prevent completing a derivative before its master; reopening a master reopens downstream tasks. Copy build briefs or send them through Studio's existing prompt handoff. Pocket and Darkroom handoffs copy a brief and open the chamber for manual work. The brief carries campaign, doctrine, dossier, approach, audience and reference provenance.
7. Lift uses the existing editorial checkpoint modal to approve the campaign build brief. Approval requires a source thesis, brand thesis, selected audience and approved current dossier for every selected platform. Production may continue after editorial approval. Export a Markdown integrated brief, individual dossier JSON, manifest JSON, or the complete private JSON-LD edition.

## Contracts and persistence

- `src/types/loom.ts` defines the campaign and its doctrine, audience, approach, dossier, asset and platform profile entities.
- `loomCompiler.ts` contains local compilation, manifest deduplication, dependency transitions, revision invalidation and approval checks.
- Campaign revision and foundation revision are distinct. Source/doctrine/audience/approach edits invalidate old dossiers. A dossier edit changes that platform's review status without rewriting the foundation or unrelated dossiers. Distribution selection does not invalidate retained platform approvals.
- Platform-specific production is refreshed when its dossier revision changes. Shared masters retain their identity and completion when the foundation still matches. Retired requirements remain in the campaign's asset archive, preserving prior specifications and output references.
- `campaigns`, `brandDoctrines` and `loomAudiences` use the existing owner-scoped durable record repository, local-first writes, conflict protection, queued account sync and server revision history. They participate in workspace retry, ghost identity migration and account archive hydration. Firestore family allowlists are extended with the same owner and verification protections as existing records; the updated rules must accompany an account-sync rollout.
- A campaign includes an editable-decision revision journal. Full remote record versions use the repository's existing Firestore history mechanism. This is not yet a Continuum campaign-history interface.
- Canonical identifiers extend the existing `urn:mimi:{ledger}:{entityType}:{id}@v{version}` grammar. Doctrine and audience entities belong to the Knowledge Ledger; campaign, approach, dossier and asset entities belong to the Edition Ledger.
- JSON-LD uses schema.org `CreativeWork`, existing Mimi application identity and canonical URNs. `campaignData` is a JSON-LD 1.1 JSON literal carrying the lossless native campaign. This avoids presenting a speculative `/ns/` vocabulary as an existing public contract. Exporting does not publish a campaign.
- Model output is restricted to validated text fields and proposed creative approaches. It cannot approve itself, replace campaign identifiers, or alter source ownership. Responses are discarded if the campaign was edited or switched during the request. Parse/provider failures preserve the existing draft.

## Explicit boundaries and follow-on work

Platform profiles are versioned **unverified editorial recommendations** with source pointers and a null verification date. Their verified requirements list is empty. No algorithmic performance claims or optimal posting times are asserted.

V1 reads selected Concordance metadata. Source links remain pointers; linked page contents and image pixels are not fetched or analyzed by Loom. Add visual material through Pocket and supply the relevant interpretation or evidence in the source notes. Multimodal campaign comprehension and Scry research ingestion need a later grounded integration.

Production compiles the known profile deliverables. Editors should reconcile any extra formats they add to free-text briefs with their production specifications. The initial version does not automatically dispatch generation jobs or attach returned chamber artifacts; the user records produced asset references.

The dedicated Continuum learning interface, measured performance/attribution records, experiments with observed outcomes, Lyria sonic generation, broader chamber reference selectors, and richer production dispatch remain subsequent work. Recommendations are not performance observations. There is no automatic social publishing, advertising account requirement, purchasing or advertising spend.

## Validation

Compiler tests cover platform differentiation, traceability, asset deduplication, parent–derivative dependencies, invalidation, isolated regeneration, archived-master reuse, revised-copy production, portable semantic export and malformed/model-controlled fields. Browser verification covers the complete organic workflow, persisted reload, exports, platform isolation, invalid AI output and a 390px mobile viewport. Live provider reasoning and signed-in Firestore sync require configured services and are not exercised by local browser verification.
