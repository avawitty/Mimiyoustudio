import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

/**
 * Browser-only client modules (Firebase Web SDK, browser fetch wrappers, HEIC canvas decoder)
 * can be transitively referenced by shared utilities (e.g. inside `typeof window !== 'undefined'`
 * branches of idiolectService / sonicSignatureService / localArchive / wardrobeBatchImport).
 * Stubbing them during the Node server bundle keeps `server.js` lean and prevents serverless
 * bundlers from tracing ~175 MB of browser-only `firebase` and `heic-to` packages into runtime.
 */
const BROWSER_ONLY_SERVER_STUB_PATTERN =
  /(?:^|[\\/])src[\\/](?:services[\\/](?:firebase|geminiService|commerceClient|sharedPublicationStore|recordCloudStore|foundryStore)|utils[\\/](?:imageNormalization|firebaseMediaPipeline|byokVault))(?:\.ts)?$/;

const browserOnlyStubPlugin = {
  name: 'mimi-server-browser-only-stub',
  setup(buildApi) {
    buildApi.onResolve({ filter: /.*/ }, (args) => {
      if (!args.importer) return null;
      if (args.path === 'firebase' || args.path.startsWith('firebase/') || args.path === 'heic-to') {
        return { path: args.path, namespace: 'browser-stub' };
      }
      return null;
    });
    buildApi.onLoad({ filter: BROWSER_ONLY_SERVER_STUB_PATTERN }, (args) => ({
      contents: `
        const noop = () => undefined;
        const asyncNoop = async () => undefined;
        const proxy = new Proxy(noop, {
          get(_t, prop) {
            if (prop === '__esModule') return true;
            if (prop === 'default') return proxy;
            return asyncNoop;
          },
          apply() { return undefined; },
        });
        export default proxy;
        export const readIsolatedGeminiByokKey = () => '';
        export const buildAuthenticatedAiHeaders = async () => ({});
        export const generateAmbientMusic = async () => { throw new Error('Browser-only module: ${args.path.replace(/\\/g, '/')}'); };
        export const isCloudUser = () => false;
        export const uploadMediaToStorage = asyncNoop;
        export const recordCloudStore = proxy;
        export const createFirestoreSafeImageDataUrl = asyncNoop;
        export const isHeicOrHeifCandidate = () => false;
        export const normalizeUploadedImageFile = asyncNoop;
      `,
      loader: 'js',
    }));
    buildApi.onLoad({ filter: /.*/, namespace: 'browser-stub' }, () => ({
      contents: 'export default {};',
      loader: 'js',
    }));
  },
};

// Vercel executes the emitted API with native Node ESM. Bundle application modules so
// extensionless TypeScript imports cannot survive as unresolved runtime imports.
// Dependencies remain normal package imports; no environment values are embedded.
await build({
  absWorkingDir: root,
  entryPoints: ['server.ts'],
  outfile: 'server.js',
  bundle: true,
  packages: 'external',
  platform: 'node',
  format: 'esm',
  target: 'node24',
  plugins: [browserOnlyStubPlugin],
  logLevel: 'info',
});
