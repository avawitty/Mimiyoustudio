export type LicenseCategoryId =
  | 'all'
  | 'interface'
  | 'server_ai'
  | 'cloud_data'
  | 'media_export';

export interface OpenSourceLicenseEntry {
  name: string;
  version: string;
  spdx: string;
  /** Which option applies when the package offers a dual license. */
  selectedLicense?: string;
  category: Exclude<LicenseCategoryId, 'all'>;
  categoryLabel: string;
  role: string;
  url: string;
  /** Subtle notice flag for copyleft or dual-license packages worth reviewing before broad commercial launch. */
  reviewFlag?: 'lgpl' | 'dual';
  note?: string;
}

export const LICENSE_CATEGORIES: readonly { id: LicenseCategoryId; label: string }[] = [
  { id: 'all', label: 'All Notices' },
  { id: 'interface', label: 'Interface & Graphics' },
  { id: 'server_ai', label: 'Server & AI' },
  { id: 'cloud_data', label: 'Cloud & Payments' },
  { id: 'media_export', label: 'Media & Export' },
];

export const LEGAL_METADATA = {
  serviceName: 'Mimi.you',
  domain: 'https://mimi.you',
  lastUpdated: 'December 29, 2026',
  contactEmail: 'mimiyou@dotmail.com',
  jurisdiction: 'the State of California, USA',
} as const;

export const SPECIAL_LICENSE_NOTICES: readonly {
  packageName: string;
  spdx: string;
  election: string;
  summary: string;
}[] = [
  {
    packageName: 'heic-to',
    spdx: 'LGPL-3.0',
    election: 'LGPL-3.0 (Dynamic client-side image decoder)',
    summary:
      'Used to decode HEIC/HEIF photo uploads directly in the browser. Under LGPL-3.0, preserve license attribution and ensure users can receive corresponding library source or relinkable access as required by the license.',
  },
  {
    packageName: 'dompurify',
    spdx: 'MPL-2.0 OR Apache-2.0',
    election: 'Elected under Apache-2.0',
    summary:
      'Dual-licensed HTML sanitization library. This application relies on the permissive Apache-2.0 option and retains the upstream copyright and license notice.',
  },
  {
    packageName: 'jszip',
    spdx: 'MIT OR GPL-3.0-or-later',
    election: 'Elected under MIT',
    summary:
      'Dual-licensed ZIP archive utility used for client-side archive exports. This application relies on the permissive MIT option and retains the upstream copyright and license notice.',
  },
];

/**
 * Verified runtime & bundled third-party open-source package notices
 * drawn directly from installed package manifests (package.json).
 */
export const OPEN_SOURCE_LICENSES: readonly OpenSourceLicenseEntry[] = [
  // Interface & Graphics
  {
    name: 'react',
    version: '19.3.1',
    spdx: 'MIT',
    category: 'interface',
    categoryLabel: 'Interface & Graphics',
    role: 'Declarative user interface runtime and component model.',
    url: 'https://react.dev/',
  },
  {
    name: 'react-dom',
    version: '19.3.1',
    spdx: 'MIT',
    category: 'interface',
    categoryLabel: 'Interface & Graphics',
    role: 'Browser DOM renderer for React components.',
    url: 'https://react.dev/',
  },
  {
    name: 'tailwindcss',
    version: '4.3.3',
    spdx: 'MIT',
    category: 'interface',
    categoryLabel: 'Interface & Graphics',
    role: 'Utility-first styling and design token compilation.',
    url: 'https://tailwindcss.com',
  },
  {
    name: 'motion',
    version: '12.43.0',
    spdx: 'MIT',
    category: 'interface',
    categoryLabel: 'Interface & Graphics',
    role: 'UI transition and compositor-safe animation primitives.',
    url: 'https://github.com/motiondivision/motion',
  },
  {
    name: 'lucide-react',
    version: '0.546.0',
    spdx: 'ISC',
    category: 'interface',
    categoryLabel: 'Interface & Graphics',
    role: 'Minimalist SVG interface iconography.',
    url: 'https://lucide.dev',
  },
  {
    name: 'd3',
    version: '7.9.2',
    spdx: 'ISC',
    category: 'interface',
    categoryLabel: 'Interface & Graphics',
    role: 'Graph layouts, scales, and visual data geometry.',
    url: 'https://d3js.org',
  },
  {
    name: 'recharts',
    version: '3.10.1',
    spdx: 'MIT',
    category: 'interface',
    categoryLabel: 'Interface & Graphics',
    role: 'Analytical charts and editorial data figures.',
    url: 'https://github.com/recharts/recharts',
  },
  {
    name: 'dompurify',
    version: '3.5.1',
    spdx: 'MPL-2.0 OR Apache-2.0',
    selectedLicense: 'Apache-2.0',
    category: 'interface',
    categoryLabel: 'Interface & Graphics',
    role: 'Strict HTML sanitization for rendered user and embed content.',
    url: 'https://github.com/cure53/DOMPurify',
    reviewFlag: 'dual',
    note: 'Used under the Apache-2.0 option of its dual license.',
  },

  // Server & AI
  {
    name: '@google/genai',
    version: '3.9.0',
    spdx: 'Apache-2.0',
    category: 'server_ai',
    categoryLabel: 'Server & AI',
    role: 'Server-side SDK for multimodal generation and editorial synthesis.',
    url: 'https://github.com/googleapis/js-genai',
  },
  {
    name: 'express',
    version: '4.22.3',
    spdx: 'MIT',
    category: 'server_ai',
    categoryLabel: 'Server & AI',
    role: 'HTTP server, API routing, and static asset serving.',
    url: 'https://expressjs.com/',
  },
  {
    name: 'compression',
    version: '1.8.2',
    spdx: 'MIT',
    category: 'server_ai',
    categoryLabel: 'Server & AI',
    role: 'HTTP response compression middleware.',
    url: 'https://github.com/expressjs/compression',
  },
  {
    name: 'dotenv',
    version: '17.4.2',
    spdx: 'BSD-2-Clause',
    category: 'server_ai',
    categoryLabel: 'Server & AI',
    role: 'Server-side environment variable configuration loader.',
    url: 'https://github.com/motdotla/dotenv',
  },
  {
    name: 'ws',
    version: '8.22.0',
    spdx: 'MIT',
    category: 'server_ai',
    categoryLabel: 'Server & AI',
    role: 'WebSocket client and server transport library.',
    url: 'https://github.com/websockets/ws',
  },

  // Cloud & Payments
  {
    name: 'firebase',
    version: '13.4.0',
    spdx: 'Apache-2.0',
    category: 'cloud_data',
    categoryLabel: 'Cloud & Payments',
    role: 'Authentication, Cloud Firestore sync, and cloud object storage SDK.',
    url: 'https://firebase.google.com/',
  },
  {
    name: 'stripe',
    version: '23.1.0',
    spdx: 'MIT',
    category: 'cloud_data',
    categoryLabel: 'Cloud & Payments',
    role: 'Server-side billing, checkout sessions, and webhook verification.',
    url: 'https://github.com/stripe/stripe-node',
  },
  {
    name: '@vercel/analytics',
    version: '2.0.1',
    spdx: 'MIT',
    category: 'cloud_data',
    categoryLabel: 'Cloud & Payments',
    role: 'Lightweight web traffic analytics integration.',
    url: 'https://github.com/vercel/analytics',
  },

  // Media & Export
  {
    name: 'sharp',
    version: '0.35.6',
    spdx: 'Apache-2.0',
    category: 'media_export',
    categoryLabel: 'Media & Export',
    role: 'Server-side raster image resizing, format conversion, and compression.',
    url: 'https://sharp.pixelplumbing.com',
  },
  {
    name: 'heic-to',
    version: '1.6.7',
    spdx: 'LGPL-3.0',
    category: 'media_export',
    categoryLabel: 'Media & Export',
    role: 'Client-side HEIC/HEIF photograph decoder for browser uploads.',
    url: 'https://github.com/hoppergee/heic-to',
    reviewFlag: 'lgpl',
    note: 'LGPL-3.0 notice: review distribution obligations prior to broad commercial launch.',
  },
  {
    name: 'html2canvas',
    version: '1.4.1',
    spdx: 'MIT',
    category: 'media_export',
    categoryLabel: 'Media & Export',
    role: 'DOM-to-canvas snapshot rendering for downloadable plates and cards.',
    url: 'https://html2canvas.hertzen.com',
  },
  {
    name: 'jspdf',
    version: '4.2.1',
    spdx: 'MIT',
    category: 'media_export',
    categoryLabel: 'Media & Export',
    role: 'Client-side PDF zine and monograph booklet generation.',
    url: 'https://github.com/parallax/jsPDF',
  },
  {
    name: 'jszip',
    version: '3.10.2',
    spdx: 'MIT OR GPL-3.0-or-later',
    selectedLicense: 'MIT',
    category: 'media_export',
    categoryLabel: 'Media & Export',
    role: 'Bundled ZIP archive creation for local exports and backups.',
    url: 'https://github.com/Stuk/jszip',
    reviewFlag: 'dual',
    note: 'Used under the MIT option of its dual license.',
  },
  {
    name: 'qrcode',
    version: '1.5.4',
    spdx: 'MIT',
    category: 'media_export',
    categoryLabel: 'Media & Export',
    role: 'QR code generation for shareable edition links and print cards.',
    url: 'https://github.com/soldair/node-qrcode',
  },
];

export function filterOpenSourceLicenses(
  entries: readonly OpenSourceLicenseEntry[],
  category: LicenseCategoryId,
  query: string
): OpenSourceLicenseEntry[] {
  const normalizedQuery = query.trim().toLowerCase();
  return entries.filter((entry) => {
    if (category !== 'all' && entry.category !== category) return false;
    if (!normalizedQuery) return true;
    return (
      entry.name.toLowerCase().includes(normalizedQuery) ||
      entry.spdx.toLowerCase().includes(normalizedQuery) ||
      entry.role.toLowerCase().includes(normalizedQuery) ||
      entry.categoryLabel.toLowerCase().includes(normalizedQuery)
    );
  });
}
