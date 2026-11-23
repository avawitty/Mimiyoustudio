import { CommencerGridSlot, CommencerSlotRole } from '../types';

export interface FilmFrameSpec {
  slotIndex: number;
  frameCode: string; // e.g. "01A"
  exposureNum: number; // e.g. 13
  frameBadge?: string;
  exposureNumber?: number;
  filmCode?: string;
  title: string;
  subtitle: string;
  roleTag: CommencerSlotRole;
  dominantHex: string;
  visionNote: string;
  justification: string;
  svgDataUri: string;
}

const createSvgDataUri = (svgContent: string): string => {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgContent.trim())}`;
};

export const FILM_FRAME_SPECS: FilmFrameSpec[] = [
  // Frame 01 (13 / 01A): Sculptural torso chiaroscuro
  {
    slotIndex: 0,
    frameCode: '01A',
    exposureNum: 13,
    title: 'LIMESTONE TORSO GESTURE',
    subtitle: 'CHIAROSCURO FORM STUDY',
    roleTag: 'Sculptural Torso Chiaroscuro',
    dominantHex: '#181716',
    visionNote: 'Classical sculpted limbs in dramatic side-light with deep charcoal negative space and chalk highlights.',
    justification: 'Classical sculpted marble limbs in raking light establishing our studio chiaroscuro and human presence.',
    svgDataUri: createSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
        <rect width="400" height="300" fill="#0E0D0C"/>
        <defs>
          <radialGradient id="torsoGlow" cx="45%" cy="50%" r="55%">
            <stop offset="0%" stop-color="#E8E4DD" stop-opacity="0.95"/>
            <stop offset="30%" stop-color="#C2BDB5" stop-opacity="0.8"/>
            <stop offset="70%" stop-color="#4A4743" stop-opacity="0.4"/>
            <stop offset="100%" stop-color="#0E0D0C" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <path d="M 110,270 C 120,200 135,160 170,120 C 195,90 230,70 280,60 C 260,110 220,135 200,165 C 180,195 190,230 170,270 Z" fill="url(#torsoGlow)"/>
        <path d="M 180,110 C 210,80 270,75 320,120 C 275,135 235,170 240,230 C 205,210 180,160 180,110 Z" fill="#D6D1C9" opacity="0.6"/>
        <path d="M 90,190 C 110,130 150,90 190,70 C 170,110 160,160 130,220 Z" fill="#FAF7F2" opacity="0.85"/>
        <g stroke="#2B2825" stroke-width="0.75" opacity="0.4">
          <line x1="120" y1="180" x2="160" y2="180"/>
          <line x1="130" y1="190" x2="170" y2="190"/>
          <line x1="140" y1="200" x2="180" y2="200"/>
          <line x1="150" y1="210" x2="190" y2="210"/>
        </g>
      </svg>
    `),
  },

  // Frame 02 (14 / 02A): Graphic layout with overlapping dark circle
  {
    slotIndex: 1,
    frameCode: '02A',
    exposureNum: 14,
    title: 'REAL PROBLEMS · PRACTICAL SOLUTIONS',
    subtitle: 'EDITORIAL ECLIPSE COMPOSITION',
    roleTag: 'Editorial Graphic Eclipse',
    dominantHex: '#F6F3EE',
    visionNote: 'Graphic monograph layout featuring dual circle eclipse, Swiss typographical balance, and ivory ground.',
    justification: 'Swiss typographical discipline and overlapping dark circles proving restraint and functional clarity.',
    svgDataUri: createSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
        <rect width="400" height="300" fill="#F4F1EA"/>
        <text x="210" y="55" font-family="sans-serif" font-size="8" font-weight="700" letter-spacing="0.5" fill="#1C1A18">Real Problems Met With</text>
        <text x="210" y="66" font-family="sans-serif" font-size="8" font-weight="700" letter-spacing="0.5" fill="#1C1A18">Practical Solutions</text>
        <text x="175" y="150" font-family="sans-serif" font-size="6" fill="#8C8780">Problem</text>
        <text x="245" y="175" font-family="sans-serif" font-size="6" fill="#8C8780">Solution</text>
        <circle cx="185" cy="170" r="50" fill="#121110"/>
        <circle cx="230" cy="170" r="42" fill="#E2DDD5" opacity="0.9"/>
        <path d="M 185,120 A 50,50 0 0,0 230,170 A 42,42 0 0,1 185,120" fill="#2E2C29" opacity="0.75"/>
        <line x1="80" y1="250" x2="320" y2="250" stroke="#D1CCC2" stroke-width="0.75"/>
      </svg>
    `),
  },

  // Frame 03 (15 / 03A): Translucent sleeve holding specimen swatches
  {
    slotIndex: 2,
    frameCode: '03A',
    exposureNum: 15,
    title: 'TRANSLUCENT SWATCH ENVELOPE',
    subtitle: 'MATERIAL ARCHIVE POUCH',
    roleTag: 'Material Specimen Sleeve',
    dominantHex: '#EAE6DD',
    visionNote: 'Studio archivist holding translucent vellum pouch with specimen inserts and catalog stamps.',
    justification: 'Archival vellum envelope with textile inserts illustrating tactile curation over digital ephemera.',
    svgDataUri: createSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
        <rect width="400" height="300" fill="#E6E2D8"/>
        <rect x="75" y="55" width="250" height="190" rx="6" fill="#C9C4B7" opacity="0.5"/>
        <rect x="70" y="50" width="250" height="190" rx="6" fill="#FAF8F3" fill-opacity="0.9" stroke="#C4BFAF" stroke-width="1"/>
        <rect x="90" y="70" width="60" height="75" fill="#D3CFC4" stroke="#B8B2A3" stroke-width="0.75"/>
        <rect x="160" y="70" width="60" height="75" fill="#242220"/>
        <rect x="230" y="70" width="70" height="100" fill="#EAE5DB" stroke="#B8B2A3" stroke-width="0.75"/>
        <rect x="135" y="42" width="55" height="16" fill="#F0E8C8" fill-opacity="0.8" stroke="#D9CFAB" stroke-width="0.5"/>
        <text x="142" y="53" font-family="monospace" font-size="6" fill="#786E4E">SPECIMEN #03</text>
        <line x1="90" y1="180" x2="210" y2="180" stroke="#A8A294" stroke-width="0.75" stroke-dasharray="2,2"/>
        <text x="90" y="195" font-family="monospace" font-size="6" fill="#6E695F">ARCHIVE REF: MIMI-ATELIER-26</text>
      </svg>
    `),
  },

  // Frame 04 (16 / 04A): Architectural window / taped handwritten note
  {
    slotIndex: 3,
    frameCode: '04A',
    exposureNum: 16,
    title: 'WINDOW FRAGMENT & MARGINALIA',
    subtitle: 'FIELD NOTE STUDY',
    roleTag: 'Architectural Window Frame',
    dominantHex: '#EAE6DF',
    visionNote: 'Architectural window photo taped onto journal page with handwritten thoughts and catalog alignment.',
    justification: 'Mullion window study with taped marginalia reflecting our dialogue between space and literature.',
    svgDataUri: createSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
        <rect width="400" height="300" fill="#EFECE6"/>
        <rect x="80" y="45" width="130" height="180" fill="#1C1A19" stroke="#C4BFB5" stroke-width="0.5"/>
        <rect x="88" y="53" width="114" height="164" fill="#383533"/>
        <line x1="145" y1="53" x2="145" y2="217" stroke="#FAF7F2" stroke-width="1.5"/>
        <line x1="88" y1="110" x2="202" y2="110" stroke="#FAF7F2" stroke-width="1.5"/>
        <line x1="88" y1="165" x2="202" y2="165" stroke="#FAF7F2" stroke-width="1.5"/>
        <polygon points="75,55 105,45 100,32 70,42" fill="#E8DEC3" opacity="0.8"/>
        <g font-family="serif" font-style="italic" font-size="8" fill="#423E3A">
          <text x="230" y="80">The light across the</text>
          <text x="230" y="98">perimeter gallery at noon,</text>
          <text x="230" y="116">measured in millimeters</text>
          <text x="230" y="134">of unyielding shadow.</text>
        </g>
        <line x1="230" y1="160" x2="330" y2="160" stroke="#BBB4A6" stroke-width="0.5"/>
        <text x="230" y="175" font-family="monospace" font-size="6" fill="#8C8577">ACCESSION: 04-A / ARCHIVE</text>
      </svg>
    `),
  },

  // Frame 05 (17 / 05A): Dark square photographic mount with silver celestial sphere
  {
    slotIndex: 4,
    frameCode: '05A',
    exposureNum: 17,
    title: 'CELESTIAL SPHERE // SPECIMEN PLATE',
    subtitle: 'OBSIDIAN POLAROID PRINT',
    roleTag: 'Obsidian Celestial Moon',
    dominantHex: '#141413',
    visionNote: 'Obsidian polaroid plate featuring glowing textured moon with handwritten scientific margin annotations.',
    justification: 'Dark photographic emulsion with glowing lunar sphere and clinical handwritten accession notes.',
    svgDataUri: createSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
        <rect width="400" height="300" fill="#F4F1EA"/>
        <rect x="90" y="30" width="220" height="240" fill="#FAF8F5" stroke="#D1CCC2" stroke-width="1" rx="2"/>
        <rect x="110" y="45" width="180" height="150" fill="#0C0B0B"/>
        <defs>
          <radialGradient id="sphereGrad" cx="40%" cy="38%" r="50%">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="45%" stop-color="#DCD7CD"/>
            <stop offset="85%" stop-color="#4A4742"/>
            <stop offset="100%" stop-color="#141413"/>
          </radialGradient>
        </defs>
        <circle cx="200" cy="120" r="46" fill="url(#sphereGrad)"/>
        <circle cx="190" cy="105" r="7" fill="#B0ABA0" opacity="0.3"/>
        <circle cx="215" cy="130" r="11" fill="#7A756D" opacity="0.25"/>
        <text x="115" y="220" font-family="serif" font-style="italic" font-size="8" fill="#4A4640">Irregular application</text>
        <text x="115" y="233" font-family="monospace" font-size="7" fill="#69645B">316-2 PBN: Smith 02 Clay</text>
      </svg>
    `),
  },

  // Frame 06 (18 / 06A): Monograph binder leaf with portrait frame & holes
  {
    slotIndex: 5,
    frameCode: '06A',
    exposureNum: 18,
    title: 'MONOGRAPH BINDER FOLIO',
    subtitle: 'TWO-HOLE ARCHIVAL CARD',
    roleTag: 'Two-Hole Monograph Binder',
    dominantHex: '#EAE5DB',
    visionNote: 'Studio monograph binder sheet with two ring-hole punches, centered editorial portrait, and colophon.',
    justification: 'Physical publication layout with ring binder punches, portrait framing, and generous margins.',
    svgDataUri: createSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
        <rect width="400" height="300" fill="#E8E4DA"/>
        <circle cx="115" cy="100" r="7" fill="#D3CEBF" stroke="#B8B2A1" stroke-width="1"/>
        <circle cx="115" cy="200" r="7" fill="#D3CEBF" stroke="#B8B2A1" stroke-width="1"/>
        <rect x="135" y="35" width="180" height="230" fill="#F8F6F0" stroke="#CCC6B6" stroke-width="0.75"/>
        <rect x="155" y="55" width="140" height="95" fill="#1C1A18"/>
        <ellipse cx="225" cy="115" rx="35" ry="32" fill="#D4CEC3"/>
        <circle cx="225" cy="85" r="16" fill="#EDE9DF"/>
        <line x1="155" y1="170" x2="295" y2="170" stroke="#C4BDB0" stroke-width="0.75"/>
        <line x1="155" y1="182" x2="280" y2="182" stroke="#D1CAC0" stroke-width="0.5"/>
        <line x1="155" y1="194" x2="260" y2="194" stroke="#D1CAC0" stroke-width="0.5"/>
        <text x="155" y="225" font-family="monospace" font-size="6" fill="#8C8578">CATALOG ENTRY · VOL 01</text>
      </svg>
    `),
  },

  // Frame 07 (19 / 07A): Experimental editorial spread with eyes crop and letter 'A'
  {
    slotIndex: 6,
    frameCode: '07A',
    exposureNum: 19,
    title: 'COLLAGE FRAGMENTS & LETTER A',
    subtitle: 'EXPERIMENTAL SPREAD PROOF',
    roleTag: 'Typography Fragment & Letter A',
    dominantHex: '#F6F3EE',
    visionNote: 'Typographic spread layout featuring macro eye crop, architectural typography, and heavy serif letter A.',
    justification: 'Collaged editorial spread with eye macro and bold serif letter A demonstrating visual tension.',
    svgDataUri: createSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
        <rect width="400" height="300" fill="#F4F1EA"/>
        <rect x="80" y="55" width="120" height="65" fill="#1A1816"/>
        <ellipse cx="115" cy="87" rx="20" ry="10" fill="#D6CFC4"/>
        <circle cx="115" cy="87" r="6" fill="#1C1A18"/>
        <circle cx="117" cy="85" r="2" fill="#FFFFFF"/>
        <ellipse cx="165" cy="87" rx="20" ry="10" fill="#D6CFC4"/>
        <circle cx="165" cy="87" r="6" fill="#1C1A18"/>
        <circle cx="167" cy="85" r="2" fill="#FFFFFF"/>
        <text x="235" y="195" font-family="serif" font-weight="bold" font-size="95" fill="#1C1A18">A</text>
        <rect x="80" y="140" width="70" height="90" fill="#EAE5DA"/>
        <g stroke="#9C9588" stroke-width="0.5">
          <line x1="88" y1="155" x2="140" y2="155"/>
          <line x1="88" y1="165" x2="135" y2="165"/>
          <line x1="88" y1="175" x2="142" y2="175"/>
          <line x1="88" y1="185" x2="130" y2="185"/>
        </g>
        <text x="88" y="215" font-family="monospace" font-size="6" fill="#756E63">PROOF 07</text>
      </svg>
    `),
  },

  // Frame 08 (20 / 08A): Price list & specimen index with botanical seedpod
  {
    slotIndex: 7,
    frameCode: '08A',
    exposureNum: 20,
    title: 'SPECIMEN CATALOGUE & PRICE LIST',
    subtitle: 'BOTANICAL AUDIT SHEET',
    roleTag: 'Catalog Price List & Seedpod',
    dominantHex: '#F6F3EE',
    visionNote: 'Specimen inventory page with botanical seed pod etching, ledger price table, and paper swatch.',
    justification: 'Etched botanical seedpod and fiscal inventory grid proving economic and biological rigor.',
    svgDataUri: createSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
        <rect width="400" height="300" fill="#F4F1EA"/>
        <g fill="#24211E">
          <ellipse cx="200" cy="80" rx="15" ry="18"/>
          <path d="M 200,98 C 205,120 195,140 200,165" stroke="#24211E" stroke-width="1.5" fill="none"/>
        </g>
        <rect x="75" y="125" width="75" height="110" fill="#FFFFFF" stroke="#D1CCC2" stroke-width="0.75"/>
        <text x="82" y="140" font-family="sans-serif" font-weight="bold" font-size="6" fill="#1C1A18">PRICE LIST</text>
        <line x1="82" y1="146" x2="142" y2="146" stroke="#D1CCC2" stroke-width="0.5"/>
        <text x="82" y="160" font-family="monospace" font-size="5" fill="#69645C">Item 01 · 240</text>
        <text x="82" y="172" font-family="monospace" font-size="5" fill="#69645C">Item 02 · 185</text>
        <text x="82" y="184" font-family="monospace" font-size="5" fill="#69645C">Item 03 · 310</text>
        <rect x="235" y="130" width="85" height="105" fill="#1E1C1A"/>
        <rect x="242" y="137" width="71" height="91" fill="#36322E" stroke="#524C46" stroke-width="0.5"/>
      </svg>
    `),
  },

  // Frame 09 (21 / 09A): Ornate black wrought-iron / botanical crest emblem
  {
    slotIndex: 8,
    frameCode: '09A',
    exposureNum: 21,
    title: 'IRONWORK INSIGNIA PROOF',
    subtitle: 'CALLIGRAPHIC CREST MONOGRAM',
    roleTag: 'Wrought-Iron Botanical Insignia',
    dominantHex: '#F6F3EE',
    visionNote: 'Ornate wrought-iron scrollwork crest and botanical monogram centered on crisp white paper ground.',
    justification: 'Symmetrical ironwork monogram on white cotton paper anchoring our sovereign seal and provenance.',
    svgDataUri: createSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
        <rect width="400" height="300" fill="#FAF8F5"/>
        <g fill="none" stroke="#161514" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="200" y1="65" x2="200" y2="235"/>
          <path d="M 200,85 C 170,60 145,95 180,120 C 195,130 200,140 200,150"/>
          <path d="M 200,85 C 230,60 255,95 220,120 C 205,130 200,140 200,150"/>
          <path d="M 200,170 C 170,160 140,200 175,225 C 190,235 200,210 200,195"/>
          <path d="M 200,170 C 230,160 260,200 225,225 C 210,235 200,210 200,195"/>
          <circle cx="200" cy="65" r="4" fill="#161514"/>
          <circle cx="200" cy="235" r="4" fill="#161514"/>
        </g>
        <text x="200" y="270" font-family="monospace" font-size="7" letter-spacing="1.5" text-anchor="middle" fill="#8C867B">MIMI ATELIER EMBLEM</text>
      </svg>
    `),
  },
];

export function createDefaultContactSheetSlots(): CommencerGridSlot[] {
  return FILM_FRAME_SPECS.map((spec) => ({
    slotIndex: spec.slotIndex,
    id: `contact_slot_${spec.slotIndex}`,
    imageUrl: spec.svgDataUri,
    roleTag: spec.roleTag,
    dominantHex: spec.dominantHex,
    fileName: `${spec.title.toLowerCase().replace(/\s+/g, '_')}.svg`,
    visionNote: spec.visionNote,
    justification: spec.justification,
  }));
}
