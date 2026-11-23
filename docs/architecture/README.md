# Sovereign implementation memory

`sovereign-handoff.jsonld` preserves the exact creator-supplied design source. Its
SHA-256 is pinned in `sovereign-observations.json`. Subsequent creator authorization
and repository/release observations are attributed in that separate observation
file; they do not rewrite the historical source or its policies.

Generate the [readable brief](sovereign-build-brief.md) and machine-readable
`sovereign-build-brief.json` with:

```sh
node scripts/compile-sovereign-brief.mjs
node scripts/compile-sovereign-brief.mjs --check
```

First fetch `origin/main` and the candidate branches named in the observations so
their immutable commit objects are available. The compiler never fetches, merges,
deploys, bills, sends messages or inspects credentials. It checks the handoff digest,
unique source IDs, complete ticket/proposal reconciliation, dependencies, immutable
source paths and runtime drift from fetched main. Later documentation-only main
commits are allowed. File existence validates a citation, not its interpretation.

All 95 source nodes are indexed. All ten tickets and ten proposed capabilities have
explicit current assessments; the first three P0 tickets retain their original task
steps and acceptance criteria. The preserved JSON-LD contains the full definitions
of the 19 contracts, 12 invariants, 10 journeys, 10 risks and historical policies.
This compiler is developer tooling, not a new creative chamber or an implementation
of the Evidence, Edition or Exposure ledgers.

Validation in this candidate: generation and `--check` passed; deliberate handoff
digest tampering, stale generated Markdown, an unreconciled ticket and a missing
immutable source all failed closed. Original files were restored and checked again.
Application tests are not claimed for this documentation-only change. The separate
PR16 persistence candidate passed type checking, production build and 288 tests.
