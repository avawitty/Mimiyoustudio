# Managed generation through AI Gateway

## Routing

On Vercel, authenticated managed zine composition, Salon chat, and fast-spark now use AI Gateway instead of Groq:

- Baseline/free_reader: `google/gemini-3.8-flash` through AI Gateway.
- Premium: unchanged native Gemini model/prompt first. Credit depletion (402), rate limits (429), timeouts and transient upstream availability errors switch this HTTP request to the same Gemini model through AI Gateway.
- BYOK: the user's existing Gemini credential stays isolated; no platform Gateway fallback.
- Other endpoints, including guest previews, dedicated document-analysis endpoints, images/audio/embeddings/live sessions and autonomous research, retain existing routing. This is not a complete app-wide migration.

The next premium request tries direct Gemini again. Invalid Gemini credentials, safety refusals and invalid requests do not trigger cross-route backup. Gateway credit/budget failure stops; it does not buy credits, change billing plans or retry through another credential.

`GROQ_API_KEY` is not read by this migration. The old Groq adapter, compact prompt and 10 KB context guard are removed. Existing deployed environment variables are not deleted by a code PR; they can be removed separately after rollout. Historical saved Groq provenance remains readable.

## Prompt and ingestion fidelity

The full supplied editorial prompt, constitution, JSON schema, selected context and thinking configuration are translated to Gateway Chat Completions. There is no compact two-Act contract or arbitrary context truncation. Baseline research intelligence and final composition both use the Gateway route. Existing upstream submission compaction and media sanitization still apply: this migration cannot restore source bytes or full document text that earlier application stages did not send.

The adapter supports text, inline PNG/JPEG/WebP/GIF images and inline PDF input. It preserves bytes and role order and rejects incompatible inputs rather than silently discarding them. Office documents require text extraction or conversion to PDF before this route. Audio, video, Gemini Files API references, cached content, and native Gemini tools are not translated by this adapter. Healthy premium direct Gemini retains its native behavior. Existing grounding calls can use their existing local source fallback; no source receipts are fabricated. A large model context window does not override Vercel upload limits, model file limits, extraction fidelity or account quotas.

Completed Gateway JSON is validated against the original required schema. Truncated, blank, refused and schema-incomplete output is rejected. Responses preserve actual model/provider routing, and usage reconciliation accounts separately for direct Gemini and Gateway stages. Gateway provider errors return sanitized codes, never raw prompts, credentials or upstream bodies; they do not trigger upload-compaction retries.

## Authentication and spending

Vercel injects a fresh project OIDC token on each function invocation. This implementation reads the invocation's `x-vercel-oidc-token` header on Vercel and passes it to Gateway as a bearer credential. It does not reuse a startup token or team API key. This ensures project attribution for the Gateway project budget. Local development can use `VERCEL_OIDC_TOKEN` from the official Vercel development flow. No credential values should be copied into code, logs or chat.

Mimiyoustudio's approved Gateway project budget is **$15 monthly**. It is a spending control, not a credit purchase. Existing eligible Gateway credit can fund requests; Google AI Studio/provider balances and general Vercel credits are not automatically interchangeable. Model availability depends on Gateway free/paid tier and usable balance. No credit purchase or auto-recharge is enabled by this change. Direct Gemini spend is outside the Gateway budget.

Budgets are checked when a request starts: in-flight requests can finish after the threshold is crossed, so the total can slightly exceed $15. Further requests are rejected after the budget is reached. Provider BYOK charges are separate from Gateway budgets; review existing team-wide Gateway BYOK configuration before relying on Gateway credits alone. The app does not send provider BYOK credentials to Gateway.

## Verification still required

Tests use mocked upstream responses. A READY build does not verify OIDC authentication, eligible Gateway balance, model access, real structured-output compatibility or content quality. Check a representative long text, image and PDF request on a preview with a signed-in test account, including premium direct-Gemini-depleted backup. Verify the actual model, sources, completeness, spend and no context loss. Do not purchase credits to make a test pass without explicit approval.

References:
- https://vercel.com/docs/ai-gateway/authentication-and-byok/oidc
- https://vercel.com/docs/ai-gateway/sdks-and-apis/openai-chat-completions/chat-completions
- https://vercel.com/docs/ai-gateway/inputs-and-tools/file-input
- https://vercel.com/docs/ai-gateway/observability-and-spend/budgets
- https://vercel.com/docs/ai-gateway/pricing

## Gateway-funded generated plates

Managed `/api/gemini/generate-image` and `/api/zines/regenerate-image` now share the same project OIDC identity and **same $15 monthly Gateway project budget** as text. Baseline managed plate generation uses Gateway directly. Premium keeps its direct Gemini image request first; depletion/rate-limit/transient availability failures use Gateway. BYOK stays direct and is never funded by Gateway.

Gateway maps ordinary Nano Banana/lite image calls to `google/gemini-3.1-flash-image-preview`, and Pro/Studio image calls to `google/gemini-3-pro-image`. These are explicit catalog mappings, not a claim that every direct-provider alias is the same model. Prepared translation prompts and reference image bytes are preserved; aspect ratio and image size are forwarded as Google/Vertex image configuration. The existing direct lite request does not specify a resolution, so Gateway uses that model's default there.

Images are read from Chat Completions `message.images`, validated as inline image data, and returned through the existing image response contract. Text-only replies, missing/invalid images, quota failures, and exhausted credits are explicit errors. Gateway failures stop without trying Cloudflare or another paid credential. Existing Cloudflare paths remain only outside the Gateway-enabled runner; this PR does not repair Cloudflare's unsupported width/height payload or alter unrelated image editing/doll/music routes.

`imageRouting` and `X-Mimi-Image-Provider` identify Gateway output, and usage records the mapped model. Internal per-image accounting floors are conservative application limits, not exact provider image prices; actual Gateway charges and resolution-dependent costs should be checked in Gateway usage. Image and text charges share the existing project budget; direct Gemini and BYOK charges remain outside it.

Live image acceptance, model access, reference fidelity and output dimensions must still be verified with a signed-in app account after preview deployment. Passing mock tests does not establish a real generated image.

## Low-cost zine narration

Only the zine player's `/api/read-aloud/tts` route moves to `google/gemini-3.8-flash-lite-tts` through Gateway's dedicated speech endpoint. Other speech/voiceover/music endpoints are unchanged. It shares the existing $15 monthly project budget through invocation OIDC; it does not create another allowance or buy credits.

Cloud zine narration now requires a verified, authenticated account and existing managed-AI entitlements/budgets/concurrency controls. Signed-out readers use the player's existing browser speech fallback with no provider charge. BYOK narration remains direct Gemini and does not fall back to platform funding. Supported existing voices (including Aoede/Mimi) are retained. Each request must contain 1–1800 characters; oversized text is rejected rather than silently truncated. The existing player normally compiles roughly 620-character chunks.

The player requests only the chunk reached by playback, not the next unread chunk. Its in-memory cache keys include full spoken text, voice, language and narration model, fixing stale audio after edits. A server-side owner-scoped cache uses a SHA-256 digest of the full text/voice/language/model/delivery instructions; it expires after 15 minutes, has a 12 MB audio-data limit and deduplicates concurrent identical requests within one instance. It is not durable storage or cross-instance deduplication, so cold starts and other instances may regenerate audio. No public audio URLs or shared cross-account cache are created.

Gateway returns base64 WAV audio; the service validates the WAV container and does not add a second WAV header. Errors and missing credentials fall back to device speech through the existing player. There is no automatic upgrade to a more expensive managed voice. Playback speed stays a local player setting, not a resynthesis request. Translation still uses the separate existing translation path and may have its own provider costs/availability; this change does not migrate translation.

The internal ledger uses the existing conservative per-request narration estimate when exact speech token usage isn't returned. Cache hits make no new provider call; internal ledger minimums and per-user request limits still apply. Actual provider spend and narration cost per zine must be measured in Gateway usage with real audio, not inferred from text-token pricing. Browser/device voice quality, availability and background playback vary by device and require a real playback test.

## Phase one: remaining text, PDF and still-image interpretation

An explicit, test-covered `GATEWAY_PHASE_ONE_ENDPOINTS` allowlist adds these managed routes:

- Specialized plate text enrichment, Tailor Commencer, brand dossiers, task intelligence, Idiolect synthesis and Loom compilation.
- Season reports and seasonal synthesis from supplied evidence (not external research ingestion).
- Taste manifesto, clinical audit, image/media interpretation, Darkroom readings and treatment coherence.
- Mirror readings, Edit generation and plate text regeneration.
- Document analysis/Q&A for inline PDF, batch translation and semantic query interpretation.

All retain healthy premium direct Gemini first; supported outage backup uses the corresponding Gateway Gemini model. Baseline uses Gateway Flash. BYOK stays isolated. The same $15 monthly project Gateway budget applies; this PR does not purchase credits or change its amount. Direct Gemini and provider BYOK charges remain outside that budget, and in-flight Gateway requests can slightly exceed the threshold before further requests are blocked.

New phase-one calls centrally record each successful upstream call once, with actual model/provider provenance and per-model cost estimates rather than handlers' hardcoded Gemini labels. A Gateway error cannot be converted by a legacy catch block into a canned successful manifesto, dossier or media analysis. Text, selected context, PNG/JPEG/WebP/GIF bytes and inline PDF bytes follow the existing Gateway adapter. Existing per-feature source/consent/entitlement checks and source-ID filtering remain in place.

Translation and semantic-query endpoints now require sign-in and the managed-AI guard, rather than exposing funded Gateway access anonymously. Their clients send existing Firebase bearer authentication. If signed out or funding fails, translation preserves the source text/error state and local query retrieval remains available. This does not make anonymous guest previews Gateway-funded; those retain their current direct-Gemini behavior pending a separate abuse-control design.

### Explicit limits and later phases

- PDF input is supported through the Gateway inline-file mapping. Office binaries (DOCX/XLSX/PPTX), native Gemini Files references and oversized uploads still need an extraction/transport design. Premium direct Gemini can process supported native formats while available; fallback refuses unsupported formats rather than answering from filenames or partial descriptors. Newly wrapped managed document requests use inline transport, not native Files API upload. Vercel's upload limit can be lower than the existing document route's advertised 45 MB limit.
- Vision means compatible still-image interpretation, not arbitrary video/audio comprehension. Unsupported media is rejected on Gateway fallback. Existing upstream sanitization can still supply descriptive text for unsupported input; that is cataloguing, not confirmed source ingestion.
- Specialized search/Maps grounding, Scry discovery, external seasonal research, autonomous research agents, calibrated Decisions, embeddings/semantic-match, transcription, realtime voice/translation, music and video remain out of this phase. No generic text result is substituted for those capabilities. Image editing/doll paths also remain outside this allowlist; image generation/regeneration and zine TTS have their separate adapters.
- Source extraction fidelity, exact Office file handling, and research/tool equivalence must be verified before broadening those capabilities. This phase is not comprehensive app-wide fallback completion.

## Phase two increment: text embeddings and text-only semantic matching

`/api/gemini/embeddings` and `/api/gemini/semantic-match` now have a managed Gateway embedding route. Baseline uses Gateway directly; premium attempts the original native Gemini `embedContent` call first and switches on credit depletion, quota or transient availability errors. BYOK stays direct. Requests share project OIDC and the existing $15 monthly Gateway project budget; no budget change/purchase/auto-recharge is part of this increment.

Use only `google/gemini-embedding-2`, with its default native dimension count explicitly set to 3,072. Do not substitute another embedding model, concatenate different items into one vector, or shrink native dimensions to the app's stored 64 dimensions at the Gateway call. The existing client continues its same fold/pool/normalize projection to 64 dimensions and canonical `gemini-embedding-2` cache identity. Native response space IDs now reflect actual dimensions (`gemini-embedding-2:3072d` for Gateway), fixing the previous 64d label on native vectors. No index migration or re-embedding of saved archives is done automatically. Actual numeric parity and ranking with native API vectors require live validation before rollout; mock tests verify the model/configuration/shape contract, not vector equality.

Require one finite, nonzero 3,072-dimensional vector for each input and reconstruct input order from unique response indices. Reject wrong model IDs, duplicate/out-of-range indices, incomplete batches and malformed vectors. Gateway routing/cost provenance is separate from canonical semantic-model identity. Never compare neural vectors to deterministic fallback hashes.

The Gateway Embeddings REST mapping in this increment is **text only**. Mixed image/audio input cannot be dropped or converted into a caption. Premium native multimodal matching still works while direct Gemini is available; if its fallback cannot preserve those inputs, return `GATEWAY_EMBEDDING_UNSUPPORTED` rather than a fabricated score. On plain text-embedding provider failure, retain the pre-existing explicitly labelled deterministic-local fallback, add a safe reason code, keep its separate `deterministic-local-hash:64d` space and record failed provider execution rather than claiming neural success.

## Capability work still pending (not implemented by the embedding increment)

| Capability | What a safe Gateway backup still needs |
| --- | --- |
| Scry and external seasonal research / Google Search / Maps | A verified tool adapter and source/title/URL/grounding receipt translation. Server search returning final text without raw sources cannot simply be presented as verified evidence. |
| Autonomous Deep Research and follow-up polling | Equivalent durable/background agent IDs, owner isolation, status, continuation and citation contracts; not a generic chat response. |
| Multimodal embeddings / Smart Match | A documented Gateway multimodal embedding wire format plus parity/compatibility tests; text REST examples alone are insufficient. |
| Realtime Salon voice and live translation | Gateway token minting, normalized event codec and upstream session lifecycle mapping to the app's ticket-gated WebSocket protocol. Reconnects must not imply session resume; Gateway realtime docs also list input limitations. |
| Calibrated Decisions | Equivalent confidence/calibration semantics; don't replace zero-output-token Decisions with uncalibrated prose. |
| Transcription, music, video and image-editing/doll routes | Separate modality-specific adapters, output validation, funding/usage policies and real sample checks. Silent audio/placeholder output is not equivalent to generated media. |
| Office files / large documents | Complete extraction, file transport and provenance, not filename-only descriptions or partial truncation. |
| Anonymous guest previews | Explicit abuse control and funding policy before broadening paid Gateway access. |

References:
- https://vercel.com/docs/ai-gateway/sdks-and-apis/openai-chat-completions/embeddings
- https://vercel.com/ai-gateway/models/google/gemini-embedding-2
- https://vercel.com/docs/ai-gateway/models-and-providers/web-search
- https://vercel.com/docs/ai-gateway/modalities/realtime

## Image model-not-found correction

Production image calls returned `404 / model_not_found`. Before Gateway image generation, query `/v1/models` using the same invocation-scoped project credential. Normal images choose only a catalog-listed member of the compatible allowlist, preferring `google/gemini-nano-banana-2.1`, then `google/gemini-3.1-flash-image-preview`, then `google/gemini-2.5-flash-image`. Studio/Pro requests require `google/gemini-3-pro-image`; no automatic quality downgrade. Record the selected ID in server logs. Listing a model is not proof of account eligibility or successful inference; a subsequent provider 404 is exposed as `GATEWAY_MODEL_UNAVAILABLE`, not a generic outage. No model loop follows failed generation.

The zine client now rejects failed generation and non-raster output instead of manufacturing an SVG placeholder as a successful image. Thus `generateAndTreatZineImage` never sends that synthetic result into editing. Existing UI placeholders can still indicate missing images, but they are not accepted as generated image results. The separate edit-image route remains outside Gateway funding; a valid base image can still be preserved if its optional treatment pass fails.

Budget and credits are unchanged. Live model availability, generated output and visual quality must be checked on preview before merge; catalog and generation mocks cannot establish those outcomes.

## Paid Gateway-primary policy (supersedes direct-first wording above)

For supported managed routes, active Corps, Atelier and Patron accounts now start on Gateway directly, independent of email. Baseline selection stays separate: paying members retain their requested premium Gemini model and thinking configuration rather than being routed to baseline Flash. Image models retain their existing Gateway catalog selection and Pro-quality constraints. Supported embedding requests keep the same Gemini embedding model/dimensions. Zine narration already uses Gateway directly.

BYOK never enters this policy. Outside covered routes, including specialized research, native tools, realtime and remaining media capabilities, existing behavior remains unchanged. Unsupported Google Search/Maps calls on a covered workflow can use that workflow's existing disclosed local/ungrounded path; this change does not implement new grounding or discard unsupported input to force success. No automatic fallback to a direct paid key occurs when Gateway credits/budget fail.

No budget, credit purchase or auto-recharge changes: the existing $15 monthly project budget is shared by all Gateway-funded members and features, not $15 per member. In-flight requests can slightly exceed it; direct provider/BYOK charges outside these routes remain separate. Existing verified sign-in, subscription entitlements, per-user caps and concurrency controls still apply. Provider receipts identify `paid_gateway_primary` with `fallback: false`; historical `gemini_unavailable` receipts remain readable.

## Paid personal allowance policy

Default internal personal ceilings: Corps $0.50/day and $2/month; Atelier $1/day and $4/month; Patron $2/day and $6/month. UTC reset rules and existing server environment overrides apply. Patron's prior $12 monthly default and Atelier's prior $4.50 default are intentionally reduced to the approved $6/$4 table; these are not uniformly increased limits.

`MIMI_AI_PERSONAL_BUDGET_EXEMPT_EMAILS` is a server-only exact normalized address allowlist. Only verified server-authenticated Corps/Atelier/Patron callers matching it bypass personal daily/monthly dollar checks. It does not grant a subscription, bypass free-tier introductory limits, rate/daily-request/concurrency controls, emergency/model/endpoint stops, global caps or Gateway budget/credit enforcement. No Gmail plus/dot alias expansion is used. Spending continues to be recorded; the shared $15 Gateway budget is not changed or made unlimited.

Known Gateway auth/credit/model-not-found/oversize/rate rejections with no reported successful usage can refund their estimated reservation. Unknown provider failures, timeouts, generated-but-invalid output and observed usage retain conservative accounting. This is prospective reconciliation only: no historical usage is reset or rewritten. Environment changes and new defaults take effect on new deployments of this code.
