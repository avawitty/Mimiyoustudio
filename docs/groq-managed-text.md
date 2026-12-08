# Managed text baseline and outage backup

When the server has `GROQ_API_KEY`, authenticated **managed** requests to these endpoints support Groq:

- `/api/gemini/zine`: final editorial composition, text-only inputs.
- `/api/gemini/chat`: text dialogue without Gemini-specific tools.
- `/api/gemini/fast-spark`: short editorial theses.

Baseline (`free_reader`) uses `openai/gpt-oss-20b` on Groq directly. Paid tiers keep their existing Gemini model and prompt first. Credit depletion (402), rate limiting (429), timeouts, selected transient network errors, and upstream 5xx availability errors activate Groq for compatible text requests. The switch lasts only for that HTTP request: the next premium request tries Gemini again.

This is not an app-wide replacement for Gemini. BYOK requests never use the platform's Groq credential. Media, image editing/generation, speech, music, embeddings, live sessions, Decisions, autonomous research, guest previews, and other text endpoints retain their existing paths. Incompatible multimodal inputs are never silently stripped. A baseline request containing media gets an explicit text-only error instead of spending on Gemini. Gemini search/Maps tool calls are not translated into fabricated Groq tool results; zine lookup retains its existing source/deterministic fallback, and chat can use its existing lighter ungrounded candidate. No verified sources are invented by this adapter.

## Zine stages and provenance

Baseline zines use the existing deterministic research-intelligence packet, reserving the shared Groq allowance for final composition. Premium research stays on Gemini; if unavailable, the existing deterministic packet supports final text backup. Premium's Gemini final-composition prompt, persona, thinking configuration, and schema are unchanged while Gemini is healthy.

Groq receives the editorial system instructions, complete text parts and chat roles, and the JSON schema translated to standard lowercase types. Best-effort structured output is validated locally before use. Empty, refused, truncated, malformed, or schema-incomplete outputs are not accepted as completed issues. A local template requires an explicit request.

Responses include `textRouting` with provider/model, baseline versus fallback, and a stable reason. Successful zines preserve it in `generationMetrics.textRouting` and report the actual `modelUsed`; Salon's existing model field reports the actual model. Logs emit a provider/model/reason event without prompts or credentials. Usage reconciliation accounts for Gemini research and Groq composition separately. Internal Groq costs are conservative list-price estimates, not a claim about the provider invoice.

## Configuration and limits

Set `GROQ_API_KEY` server-side in the intended environments. It must never have a `VITE_` prefix or be supplied in application request bodies. Deploy after changing environment variables. Without this variable, the original Gemini routing remains in use.

The key does **not** select or enforce Groq's billing plan. Keep the Groq account on its Free plan if zero provider charges are required. Quota is shared across the provider organization, not allocated per Mimi user; long prompts and long-form issues may exceed it. There is no automatic credit purchase, billing-plan upgrade, prompt truncation, context dropping, or paid Gemini fallback from baseline Groq. A Groq 429 returns `GROQ_RATE_LIMITED`; other provider failures return a sanitized error. The adapter uses a 25-second HTTP timeout and bounds output to at most 8,192 tokens (4,096 default). Existing Mimi entitlements, per-user budgets, concurrency, and rate limits still apply before dispatch.

Review Groq's data handling and whether sharing private context with it fits the application's privacy commitments before rollout. Live credential validity, free-plan status, available quota, editorial quality, and output completeness must be checked with the connected provider; mock tests and a READY deployment cannot verify them.

References:
- https://console.groq.com/docs/structured-outputs
- https://console.groq.com/docs/reasoning
- https://console.groq.com/docs/rate-limits
- https://console.groq.com/docs/your-data

## Compact Groq editions and provider-limit errors

Groq zine composition now uses its own concise editorial contract and two short Acts, with a 2,400-token completion budget. This is a compact baseline/outage edition, not equivalent to Gemini Deep research. The full Gemini request is forwarded unchanged when Gemini is selected. Original inquiry and selected calibration, references, creative intent, lenses, treatments, and verified source context are retained in the Groq request; unused optional schema fields and duplicated generated research instructions are omitted. Enabled Biosemiotics/Mirror fields remain required. The routing receipt marks `edition: compact`.

A conservative 10,000-byte UTF-8 payload guard rejects oversized Groq requests before dispatch without truncation. This is not an exact tokenizer, an account quota check, or a guarantee of fitting every provider limit. Long selected context can require shortening; no automatic paid upgrade or fallback is performed.

Groq HTTP 413 is a provider rejection, not a browser upload limit. When paired with `rate_limit_exceeded`, it is exposed as `GROQ_TOKEN_LIMIT` through HTTP 502, preserving the original provider status in sanitized detail. Browser upload recovery excludes provider-coded errors and preserves their error bodies. Genuine upload compaction retains recovery and gives its changed payload a fresh request ID; in-flight/replay protection is not weakened.
