import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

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
  logLevel: 'info',
});
