// A provider token limit is not an upload rejection. Inspect a clone so the original
// error body remains available to the generation banner.
export async function shouldCompactUpload(response: Response): Promise<boolean> {
  if (response.status !== 413) return false;
  try {
    const body = await response.clone().json();
    const code = String(body?.code || '');
    return !code.startsWith('GROQ_') && !code.startsWith('GATEWAY_') && !code.startsWith('PROVIDER_');
  } catch {
    return true; // Vercel/proxy upload-size errors may have a plain-text body.
  }
}
