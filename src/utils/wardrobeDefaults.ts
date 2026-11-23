import { WardrobeCategory } from '../types';

export interface WardrobeDefaultAsset {
  key: string;
  code: string;
  title: string;
  categoryTag: string;
  intendedFor: string;
  description: string;
  svgDataUri: string;
}

function createOmniWardrobeSvg(params: {
  code: string;
  title: string;
  sub: string;
  accent: string;
  bgGradTop: string;
  bgGradBottom: string;
  elements: string;
}): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="600" height="800">
    <defs>
      <linearGradient id="bg_${params.code}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${params.bgGradTop}"/>
        <stop offset="100%" stop-color="${params.bgGradBottom}"/>
      </linearGradient>
      <radialGradient id="halo_${params.code}" cx="50%" cy="40%" r="45%">
        <stop offset="0%" stop-color="${params.accent}" stop-opacity="0.25"/>
        <stop offset="100%" stop-color="${params.accent}" stop-opacity="0"/>
      </radialGradient>
      <filter id="grain_${params.code}">
        <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" result="noise"/>
        <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.05 0"/>
        <feComposite in2="SourceGraphic" in="glitch" operator="in"/>
      </filter>
    </defs>
    <rect width="600" height="800" fill="url(#bg_${params.code})"/>
    <circle cx="300" cy="360" r="230" fill="url(#halo_${params.code})"/>
    
    <!-- Architectural & Specimen Framework -->
    <rect x="36" y="36" width="528" height="728" fill="none" stroke="#FAF8F5" stroke-opacity="0.12" stroke-width="1"/>
    <rect x="44" y="44" width="512" height="712" fill="none" stroke="#FAF8F5" stroke-opacity="0.06" stroke-width="0.5"/>
    <line x1="36" y1="104" x2="564" y2="104" stroke="#FAF8F5" stroke-opacity="0.12" stroke-width="0.75"/>
    <line x1="36" y1="696" x2="564" y2="696" stroke="#FAF8F5" stroke-opacity="0.12" stroke-width="0.75"/>
    
    <!-- Central Curatorial Motif -->
    ${params.elements}
    
    <!-- Archival Typography -->
    <text x="56" y="78" fill="#FAF8F5" font-family="'Space Mono', monospace" font-size="10" letter-spacing="3" opacity="0.8">OMNI LOOP // ${params.code}</text>
    <text x="544" y="78" text-anchor="end" fill="${params.accent}" font-family="'Space Mono', monospace" font-size="9" letter-spacing="2" font-weight="bold">ATELIER SPECIMEN</text>
    
    <text x="300" y="730" text-anchor="middle" fill="#FAF8F5" font-family="'Cormorant Garamond', Georgia, serif" font-style="italic" font-size="22" letter-spacing="1">${params.title}</text>
    <text x="300" y="750" text-anchor="middle" fill="#A49F9D" font-family="'Space Mono', monospace" font-size="8.5" letter-spacing="3" opacity="0.85">${params.sub.toUpperCase()}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const OMNI_WARDROBE_DEFAULTS: Record<string, WardrobeDefaultAsset> = {
  garment_placeholder: {
    key: 'garment_placeholder',
    code: '01 · GARMENT SPECIMEN',
    title: 'Antique Tailoring Dress Form',
    categoryTag: 'New Item / No Image',
    intendedFor: 'New garment without a photo',
    description: 'Object-centered antique linen mannequin torso, ivory tailoring, museum plinth.',
    svgDataUri: createOmniWardrobeSvg({
      code: '01',
      title: 'Antique Tailoring Dress Form',
      sub: 'Linen Torso · Plinth Mount · Non-Evidence Default',
      accent: '#D4AF37',
      bgGradTop: '#1E1B18',
      bgGradBottom: '#0D0C0B',
      elements: `
        <ellipse cx="300" cy="560" rx="90" ry="20" fill="#2A2421" stroke="#FAF8F5" stroke-opacity="0.2" stroke-width="1"/>
        <line x1="300" y1="560" x2="300" y2="460" stroke="#8C827A" stroke-width="3"/>
        <path d="M 260 220 Q 300 215 340 220 L 360 260 Q 370 330 340 400 L 320 460 L 280 460 L 260 400 Q 230 330 240 260 Z" fill="#F4EFEA" fill-opacity="0.9" stroke="#3D342E" stroke-width="1.5"/>
        <path d="M 300 220 L 300 460" stroke="#8C827A" stroke-width="0.75" stroke-dasharray="3 3"/>
        <path d="M 260 300 Q 300 320 340 300" stroke="#8C827A" stroke-width="0.75" stroke-opacity="0.6"/>
        <path d="M 270 370 Q 300 385 330 370" stroke="#8C827A" stroke-width="0.75" stroke-opacity="0.6"/>
        <circle cx="300" cy="195" r="16" fill="#D4AF37" fill-opacity="0.8" stroke="#1A1816" stroke-width="1"/>
        <!-- Soft Silk Ribbon Collar -->
        <path d="M 280 230 C 290 245 310 245 320 230 C 330 260 310 280 300 290 C 290 280 270 260 280 230 Z" fill="#D4AF37" fill-opacity="0.6"/>
      `,
    }),
  },

  material_detail: {
    key: 'material_detail',
    code: '02 · MATERIAL DETAIL',
    title: 'Draped Silk & Travertine Block',
    categoryTag: 'Fiber / Texture',
    intendedFor: 'Fabric, weave, and texture references',
    description: 'Draped silk habotai, chrome architectural loop, and porous Roman travertine block.',
    svgDataUri: createOmniWardrobeSvg({
      code: '02',
      title: 'Draped Silk & Travertine',
      sub: 'Textile Study · Weave Grain · Chrome Loop',
      accent: '#109E6C',
      bgGradTop: '#171B19',
      bgGradBottom: '#0A0D0C',
      elements: `
        <rect x="180" y="440" width="240" height="120" fill="#E8E2D8" stroke="#FAF8F5" stroke-opacity="0.3" stroke-width="1"/>
        <line x1="210" y1="470" x2="250" y2="470" stroke="#9A9286" stroke-width="1" stroke-linecap="round"/>
        <line x1="330" y1="510" x2="380" y2="510" stroke="#9A9286" stroke-width="1" stroke-linecap="round"/>
        <!-- Chrome Circle -->
        <circle cx="300" cy="320" r="90" fill="none" stroke="#E6EAF0" stroke-width="12" stroke-opacity="0.85"/>
        <circle cx="300" cy="320" r="90" fill="none" stroke="#109E6C" stroke-width="1.5" stroke-opacity="0.6"/>
        <!-- Fluid Cascading Silk Ribbon -->
        <path d="M 210 260 C 260 240 320 280 350 330 C 370 380 330 450 380 500 C 400 520 420 540 390 560 C 340 590 290 530 260 480 C 240 430 220 370 240 320 Z" fill="#FAF6EE" fill-opacity="0.75" stroke="#968C82" stroke-width="0.8"/>
      `,
    }),
  },

  provenance_seal: {
    key: 'provenance_seal',
    code: '03 · PROVENANCE SEAL',
    title: 'Archival Wax Seal & Ribbon',
    categoryTag: 'Archive / Source',
    intendedFor: 'Source documentation, receipts, and maker marks',
    description: 'Embossed wax signet seal with archival ribbon and deckled paper register.',
    svgDataUri: createOmniWardrobeSvg({
      code: '03',
      title: 'Archival Wax Seal & Ribbon',
      sub: 'Maker Attribution · Acquisition Proof',
      accent: '#C25953',
      bgGradTop: '#241716',
      bgGradBottom: '#0E0909',
      elements: `
        <!-- Archival Card -->
        <rect x="170" y="240" width="260" height="340" rx="4" fill="#F7F3EB" stroke="#DED6C8" stroke-width="1.5"/>
        <line x1="200" y1="280" x2="360" y2="280" stroke="#B8AEA0" stroke-width="1"/>
        <line x1="200" y1="305" x2="330" y2="305" stroke="#B8AEA0" stroke-width="1"/>
        <line x1="200" y1="330" x2="380" y2="330" stroke="#B8AEA0" stroke-width="1"/>
        <!-- Wax Seal Ribbons -->
        <path d="M 285 390 L 250 540 L 280 525 L 300 540 Z" fill="#6E1E24" fill-opacity="0.85"/>
        <path d="M 315 390 L 350 540 L 320 525 L 300 540 Z" fill="#501419" fill-opacity="0.85"/>
        <!-- Crimson Wax Medallion -->
        <circle cx="300" cy="400" r="54" fill="#8A252C" stroke="#3D0F13" stroke-width="2"/>
        <circle cx="300" cy="400" r="46" fill="#751F25" stroke="#A8323B" stroke-width="1.2"/>
        <!-- Stylized Moth / Archival Crest -->
        <path d="M 300 380 L 300 420 M 276 390 Q 300 400 324 390 M 280 412 Q 300 405 320 412" stroke="#E6A8AD" stroke-width="1.75" fill="none" stroke-linecap="round"/>
      `,
    }),
  },

  look_composition: {
    key: 'look_composition',
    code: '04 · LOOK COMPOSITION',
    title: 'Sculptural Bust & Halo',
    categoryTag: 'Outfit / Styling',
    intendedFor: 'Outfit compositions, capsule ensembles, and looks',
    description: 'Neoclassical bust silhouette enclosed within an architectural circular halo.',
    svgDataUri: createOmniWardrobeSvg({
      code: '04',
      title: 'Sculptural Bust & Halo',
      sub: 'Ensemble Balance · Silhouette Dialogue',
      accent: '#CFE1E2',
      bgGradTop: '#14181B',
      bgGradBottom: '#0A0C0E',
      elements: `
        <!-- Circular Halo Frame -->
        <circle cx="300" cy="360" r="140" fill="none" stroke="#FAF8F5" stroke-opacity="0.3" stroke-width="1"/>
        <circle cx="300" cy="360" r="130" fill="#1C2327" fill-opacity="0.6"/>
        <circle cx="300" cy="360" r="110" fill="none" stroke="#CFE1E2" stroke-width="1.5" stroke-opacity="0.7"/>
        <!-- Classical Sculpture Silhouette -->
        <path d="M 270 470 C 270 420 280 390 285 360 C 275 350 265 330 270 300 C 275 270 305 260 320 270 C 335 280 340 310 330 335 C 340 350 335 375 330 395 C 335 425 345 450 350 470 Z" fill="#E8EDEE" fill-opacity="0.9" stroke="#14181B" stroke-width="1"/>
        <ellipse cx="310" cy="480" rx="60" ry="14" fill="#0E1214"/>
      `,
    }),
  },

  wear_log: {
    key: 'wear_log',
    code: '05 · WEAR LOG',
    title: 'Preserved Botanical Bell Jar',
    categoryTag: 'Usage / Patina',
    intendedFor: 'Wear-history ledger, condition tracking, and garment patina',
    description: 'Pressed botanical specimen preserved beneath a museum bell jar with patina metrics.',
    svgDataUri: createOmniWardrobeSvg({
      code: '05',
      title: 'Preserved Botanical Specimen',
      sub: 'Cumulative Wears · Material Memory',
      accent: '#E0A96D',
      bgGradTop: '#1D1A17',
      bgGradBottom: '#0D0C0A',
      elements: `
        <!-- Wooden Specimen Base -->
        <ellipse cx="300" cy="510" rx="100" ry="24" fill="#2E231D" stroke="#FAF8F5" stroke-opacity="0.2" stroke-width="1"/>
        <rect x="220" y="510" width="160" height="16" fill="#1F1713"/>
        <ellipse cx="300" cy="526" rx="100" ry="24" fill="#1F1713"/>
        <!-- Glass Cloche / Bell Jar -->
        <path d="M 225 510 L 225 350 A 75 75 0 0 1 375 350 L 375 510 Z" fill="none" stroke="#E6D7C8" stroke-width="1.8" stroke-opacity="0.6"/>
        <circle cx="300" cy="270" r="10" fill="#E0A96D" fill-opacity="0.75"/>
        <!-- Botanical Orchid Specimen Inside -->
        <path d="M 300 500 Q 295 430 300 370" stroke="#7A9A6A" stroke-width="2.5" fill="none"/>
        <ellipse cx="288" cy="420" rx="18" ry="8" fill="#5F7B50" transform="rotate(-30 288 420)"/>
        <ellipse cx="314" cy="445" rx="18" ry="8" fill="#5F7B50" transform="rotate(30 314 445)"/>
        <circle cx="300" cy="365" r="14" fill="#F4E8D8" stroke="#E0A96D" stroke-width="1"/>
      `,
    }),
  },

  wishlist_thimble: {
    key: 'wishlist_thimble',
    code: '06 · WISHLIST (THIMBLE)',
    title: 'Monolithic Stepped Archway',
    categoryTag: 'To Acquire',
    intendedFor: 'Sourcing targets, wishlists, and unacquired pieces',
    description: 'Circular architectural portal framing an ethereal glowing ivory sphere.',
    svgDataUri: createOmniWardrobeSvg({
      code: '06',
      title: 'Monolithic Portal & Sphere',
      sub: 'Thimble Sourcing · Unacquired Target',
      accent: '#E6C687',
      bgGradTop: '#1E1916',
      bgGradBottom: '#0D0A08',
      elements: `
        <!-- Stepped Archway Monolith -->
        <rect x="180" y="240" width="240" height="320" fill="#2B231F" stroke="#FAF8F5" stroke-opacity="0.15" stroke-width="1"/>
        <path d="M 210 560 L 210 360 A 90 90 0 0 1 390 360 L 390 560 Z" fill="#140F0D" stroke="#FAF8F5" stroke-opacity="0.25" stroke-width="1.2"/>
        <path d="M 235 560 L 235 385 A 65 65 0 0 1 365 385 L 365 560 Z" fill="#0A0807"/>
        <!-- Ethereal Glowing Celestial Orb -->
        <circle cx="300" cy="385" r="38" fill="#FFF5DC" stroke="#E6C687" stroke-width="2"/>
        <circle cx="300" cy="385" r="54" fill="#E6C687" fill-opacity="0.2"/>
      `,
    }),
  },

  closet_overview: {
    key: 'closet_overview',
    code: '07 · CLOSET OVERVIEW',
    title: 'Coordinated Archival Rail',
    categoryTag: 'Collection / All Items',
    intendedFor: 'Entire wardrobe collection, capsule summaries, and rails',
    description: 'Minimal brass wardrobe rail supporting monochrome coordinated garments.',
    svgDataUri: createOmniWardrobeSvg({
      code: '07',
      title: 'Coordinated Archival Rail',
      sub: 'Capsule Overview · Coordinated Pieces',
      accent: '#D4AF37',
      bgGradTop: '#1A1817',
      bgGradBottom: '#0D0C0B',
      elements: `
        <!-- Brass Hanging Bar -->
        <line x1="140" y1="280" x2="460" y2="280" stroke="#D4AF37" stroke-width="4" stroke-linecap="round"/>
        <line x1="160" y1="280" x2="160" y2="560" stroke="#423B33" stroke-width="2"/>
        <line x1="440" y1="280" x2="440" y2="560" stroke="#423B33" stroke-width="2"/>
        <!-- 5 Hanging Garments -->
        ${[190, 240, 290, 340, 390]
          .map(
            (x, i) => `
          <line x1="${x}" y1="280" x2="${x}" y2="305" stroke="#D4AF37" stroke-width="1.5"/>
          <path d="M ${x - 22} 320 L ${x} 305 L ${x + 22} 320 Z" fill="none" stroke="#D4AF37" stroke-width="1.5"/>
          <rect x="${x - 18}" y="320" width="36" height="${160 + (i % 3) * 20}" rx="3" fill="${
              i % 2 === 0 ? '#FAF6EE' : '#332D29'
            }" fill-opacity="0.85" stroke="#FAF8F5" stroke-opacity="0.15" stroke-width="0.8"/>
        `
          )
          .join('')}
      `,
    }),
  },

  archive_orbit: {
    key: 'archive_orbit',
    code: '08 · ARCHIVE',
    title: 'Celestial Orbital Sphere',
    categoryTag: 'Retired / Reference',
    intendedFor: 'Archived garments, historic pieces, and vaulted reference works',
    description: 'Astronomical sphere enclosed in fine orbital rings under darkroom silver-halide light.',
    svgDataUri: createOmniWardrobeSvg({
      code: '08',
      title: 'Celestial Orbital Sphere',
      sub: 'Archived Vault · Enduring Lineage',
      accent: '#A7B3C6',
      bgGradTop: '#13161C',
      bgGradBottom: '#08090D',
      elements: `
        <!-- Orbital Rings -->
        <ellipse cx="300" cy="380" rx="160" ry="46" fill="none" stroke="#FAF8F5" stroke-opacity="0.25" stroke-width="1.2" transform="rotate(-20 300 380)"/>
        <ellipse cx="300" cy="380" rx="180" ry="54" fill="none" stroke="#A7B3C6" stroke-opacity="0.4" stroke-width="0.75" transform="rotate(-20 300 380)"/>
        <!-- Planet / Sphere -->
        <circle cx="300" cy="380" r="76" fill="#242B36" stroke="#FAF8F5" stroke-opacity="0.4" stroke-width="1.5"/>
        <path d="M 230 380 A 76 76 0 0 0 376 380 Z" fill="#141921"/>
        <circle cx="330" cy="340" r="14" fill="#A7B3C6" fill-opacity="0.3"/>
      `,
    }),
  },

  mimi_signature: {
    key: 'mimi_signature',
    code: '09 · MIMI SIGNATURE',
    title: 'Mimi the Archival Governess',
    categoryTag: 'Empty State / Delight',
    intendedFor: 'Chamber empty states, aesthetic guidance, and personal charm',
    description: 'Fictional archival feline portrait with ivory silk collar and golden bow.',
    svgDataUri: createOmniWardrobeSvg({
      code: '09',
      title: 'Mimi :: The Living Atelier',
      sub: 'Department of Aesthetics // Curatorial Governess',
      accent: '#E6A2B0',
      bgGradTop: '#211B1D',
      bgGradBottom: '#0D0B0C',
      elements: `
        <!-- Ornate Oval Mirror Frame -->
        <ellipse cx="300" cy="370" rx="120" ry="150" fill="#2C2326" stroke="#D4AF37" stroke-width="3"/>
        <ellipse cx="300" cy="370" rx="112" ry="142" fill="#1A1416" stroke="#FAF8F5" stroke-opacity="0.2" stroke-width="1"/>
        <!-- Soft Fluffy Cat Silhouette -->
        <circle cx="300" cy="375" r="62" fill="#FAF5F0"/>
        <!-- Ears -->
        <polygon points="255,335 240,285 280,320" fill="#FAF5F0"/>
        <polygon points="255,330 248,295 272,320" fill="#E6A2B0" fill-opacity="0.7"/>
        <polygon points="345,335 360,285 320,320" fill="#FAF5F0"/>
        <polygon points="345,330 352,295 328,320" fill="#E6A2B0" fill-opacity="0.7"/>
        <!-- Distinctive Striking Eyes -->
        <ellipse cx="278" cy="365" rx="9" ry="11" fill="#4B8B9B"/>
        <circle cx="278" cy="365" r="4" fill="#0D181C"/>
        <circle cx="280" cy="362" r="2" fill="#FFFFFF"/>
        <ellipse cx="322" cy="365" rx="9" ry="11" fill="#4B8B9B"/>
        <circle cx="322" cy="365" r="4" fill="#0D181C"/>
        <circle cx="324" cy="362" r="2" fill="#FFFFFF"/>
        <!-- Tiny Pink Nose -->
        <polygon points="296,382 304,382 300,387" fill="#E6A2B0"/>
        <!-- Luxury Silk Bow -->
        <path d="M 270 425 Q 300 415 300 435 Q 300 415 330 425 Q 300 445 270 425 Z" fill="#E6A2B0" stroke="#FAF8F5" stroke-width="0.8"/>
        <circle cx="300" cy="430" r="6" fill="#D4AF37"/>
        <path d="M 296 434 L 285 465 L 298 460 Z" fill="#E6A2B0"/>
        <path d="M 304 434 L 315 465 L 302 460 Z" fill="#E6A2B0"/>
      `,
    }),
  },
};

/**
 * Maps a garment category to the appropriate illustrated fallback placeholder.
 */
export function getCategoryPlaceholder(category?: WardrobeCategory | string): string {
  switch (category) {
    case 'Tailoring':
    case 'Outerwear':
      return OMNI_WARDROBE_DEFAULTS.garment_placeholder.svgDataUri;
    case 'Tops':
    case 'Bottoms':
      return OMNI_WARDROBE_DEFAULTS.material_detail.svgDataUri;
    case 'Footwear':
    case 'Objects & Accessories':
      return OMNI_WARDROBE_DEFAULTS.provenance_seal.svgDataUri;
    default:
      return OMNI_WARDROBE_DEFAULTS.garment_placeholder.svgDataUri;
  }
}

/**
 * Checks whether an image URL is a decorative default asset rather than user evidence.
 */
export function isWardrobeDefaultUrl(url?: string | null): boolean {
  if (!url) return true;
  if (url.startsWith('data:image/svg+xml')) return true;
  return Object.values(OMNI_WARDROBE_DEFAULTS).some((def) => url === def.svgDataUri);
}
