import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  renderLlmsFullTxt,
  renderLlmsTxt,
} from '../src/utils/publicKnowledgeRenderer.ts';
import { PUBLIC_KNOWLEDGE_ORIGIN } from '../src/data/publicKnowledgeRegistry.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'public');

fs.writeFileSync(path.join(publicDir, 'llms.txt'), renderLlmsTxt(PUBLIC_KNOWLEDGE_ORIGIN), 'utf8');
fs.writeFileSync(
  path.join(publicDir, 'llms-full.txt'),
  renderLlmsFullTxt(PUBLIC_KNOWLEDGE_ORIGIN),
  'utf8'
);

console.log('Generated public/llms.txt and public/llms-full.txt from canonical registry.');
