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

Mimiyoustudio's approved Gateway project budget is **$10 monthly**. It is a spending control, not a credit purchase. Existing eligible Gateway credit can fund requests; Google AI Studio/provider balances and general Vercel credits are not automatically interchangeable. Model availability depends on Gateway free/paid tier and usable balance. No credit purchase or auto-recharge is enabled by this change. Direct Gemini spend is outside the Gateway budget.

Budgets are checked when a request starts: in-flight requests can finish after the threshold is crossed, so the total can slightly exceed $10. Further requests are rejected after the budget is reached. Provider BYOK charges are separate from Gateway budgets; review existing team-wide Gateway BYOK configuration before relying on Gateway credits alone. The app does not send provider BYOK credentials to Gateway.

## Verification still required

Tests use mocked upstream responses. A READY build does not verify OIDC authentication, eligible Gateway balance, model access, real structured-output compatibility or content quality. Check a representative long text, image and PDF request on a preview with a signed-in test account, including premium direct-Gemini-depleted backup. Verify the actual model, sources, completeness, spend and no context loss. Do not purchase credits to make a test pass without explicit approval.

References:
- https://vercel.com/docs/ai-gateway/authentication-and-byok/oidc
- https://vercel.com/docs/ai-gateway/sdks-and-apis/openai-chat-completions/chat-completions
- https://vercel.com/docs/ai-gateway/inputs-and-tools/file-input
- https://vercel.com/docs/ai-gateway/observability-and-spend/budgets
- https://vercel.com/docs/ai-gateway/pricing

## Gateway-funded generated plates

Managed `/api/gemini/generate-image` and `/api/zines/regenerate-image` now share the same project OIDC identity and **same $10 monthly Gateway project budget** as text. Baseline managed plate generation uses Gateway directly. Premium keeps its direct Gemini image request first; depletion/rate-limit/transient availability failures use Gateway. BYOK stays direct and is never funded by Gateway.

Gateway maps ordinary Nano Banana/lite image calls to `google/gemini-3.1-flash-image-preview`, and Pro/Studio image calls to `google/gemini-3-pro-image`. These are explicit catalog mappings, not a claim that every direct-provider alias is the same model. Prepared translation prompts and reference image bytes are preserved; aspect ratio and image size are forwarded as Google/Vertex image configuration. The existing direct lite request does not specify a resolution, so Gateway uses that model's default there.

Images are read from Chat Completions `message.images`, validated as inline image data, and returned through the existing image response contract. Text-only replies, missing/invalid images, quota failures, and exhausted credits are explicit errors. Gateway failures stop without trying Cloudflare or another paid credential. Existing Cloudflare paths remain only outside the Gateway-enabled runner; this PR does not repair Cloudflare's unsupported width/height payload or alter unrelated image editing/doll/music routes.

`imageRouting` and `X-Mimi-Image-Provider` identify Gateway output, and usage records the mapped model. Internal per-image accounting floors are conservative application limits, not exact provider image prices; actual Gateway charges and resolution-dependent costs should be checked in Gateway usage. Image and text charges share the existing project budget; direct Gemini and BYOK charges remain outside it.

Live image acceptance, model access, reference fidelity and output dimensions must still be verified with a signed-in app account after preview deployment. Passing mock tests does not establish a real generated image.
