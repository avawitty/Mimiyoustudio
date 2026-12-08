// Server-only compatibility for existing deployment variable names.
// Canonical names take precedence; never expose these values to the client.
export function resolveCloudflareCredentials(env: NodeJS.ProcessEnv = process.env) {
  const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim() || env.Cloudflare_Account_ID?.trim();
  const apiToken = env.CLOUDFLARE_API_TOKEN?.trim() || env.Workers_Ai_API?.trim();
  return accountId && apiToken ? { accountId, apiToken } : null;
}
