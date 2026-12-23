import { discoveryPages } from './scripts/discovery.mjs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function siteStructuredData(): Plugin {
  let schemaFile: string;

  return {
    name: 'mimi-site-structured-data',
    configResolved(config) {
      schemaFile = path.join(config.publicDir, 'mimi-you.jsonld');
    },
    transformIndexHtml() {
      // The public artifact is the only source; invalid JSON must fail the build.
      const graph = JSON.parse(readFileSync(schemaFile, 'utf8'));
      return [{
        tag: 'script',
        attrs: { id: 'mimi-site-schema', type: 'application/ld+json' },
        // Prevent schema text from terminating the HTML script element.
        children: JSON.stringify(graph).replace(/</g, '\\u003c'),
        injectTo: 'head',
      }];
    },
  };
}

function resolveBuildCommitHash(): string {
  const envCommit = (
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.COMMIT_SHA ||
    process.env.GITHUB_SHA ||
    process.env.SOURCE_VERSION ||
    process.env.BUILD_COMMIT_SHA ||
    ''
  ).trim();
  if (envCommit) {
    return envCommit.slice(0, 12);
  }
  try {
    const gitSha = execSync('git rev-parse --short=7 HEAD', {
      stdio: ['ignore', 'pipe', 'ignore'],
      encoding: 'utf8',
      timeout: 1500,
    }).trim();
    return gitSha || '';
  } catch {
    return '';
  }
}

export default defineConfig(() => {
  const buildCommit = resolveBuildCommitHash();
  return {
    define: {
      __APP_BUILD_COMMIT__: JSON.stringify(buildCommit),
    },
    plugins: [react(), tailwindcss(), siteStructuredData(), discoveryPages()],
    resolve: {
      dedupe: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
      alias: {
        '@/src': path.resolve(__dirname, 'src'),
        '@': path.resolve(__dirname, 'src'),
      },
    },
    optimizeDeps: {
      entries: ['index.html'],
      holdUntilCrawlEnd: true,
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        '@vercel/analytics/react',
        'lucide-react',
        'motion/react',
        'firebase/app',
        'firebase/auth',
        'firebase/firestore',
        'firebase/storage',
        'recharts',
        'd3',
        'dompurify',
        'html2canvas',
        'jspdf',
        'jszip',
        'qrcode',
        '@google/genai',
      ],
      exclude: ['heic-to'],
    },
    build: {
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        onwarn(warning, defaultHandler) {
          if (
            warning.code === 'INEFFECTIVE_DYNAMIC_IMPORT' &&
            typeof warning.message === 'string' &&
            /(src\/services\/(?:firebase|commerceClient|geminiService)\.ts)/.test(warning.message)
          ) {
            return;
          }
          defaultHandler(warning);
        },
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return;
            if (id.includes('/firebase/') || id.includes('/@firebase/')) return 'vendor-firebase';
            if (id.includes('/motion/') || id.includes('/framer-motion/')) return 'vendor-motion';
            if (id.includes('/lucide-react/')) return 'vendor-icons';
            if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) {
              return 'vendor-react';
            }
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // In Vite 8, ws must also be disabled when HMR is off so port 24678 is never bound.
      ws: process.env.DISABLE_HMR === 'true' ? false : undefined,
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
