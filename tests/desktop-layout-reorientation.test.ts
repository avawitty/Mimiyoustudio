import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (relPath: string) => fs.readFileSync(path.join(root, relPath), 'utf8');

test('Shared desktop chamber layout primitives exist in ChamberInterior.tsx', () => {
  const src = read('src/components/ChamberInterior.tsx');
  assert.match(src, /export function ChamberTopStrip/);
  assert.match(src, /export function ChamberContinuityTray/);
  assert.match(src, /export function ChamberInterior/);
  assert.match(src, /export function ChamberInstruments/);
});

test('Studio desktop layout includes STUDIO / CURRENT EDITION strip, live Edition Preview Specimen, and full-width REFERENCES bottom tray', () => {
  const src = read('src/components/InputStudio.tsx');
  assert.match(src, /STUDIO \/ CURRENT EDITION/);
  assert.match(src, /data-testid="studio-edition-preview-card"/);
  assert.match(src, /data-testid="studio-bottom-references-tray"/);
  assert.match(src, /REFERENCES/);
  // Preserves existing vertical slice contracts
  assert.match(src, /data-testid="studio-operational-sequence"/);
  assert.match(src, /data-testid="studio-generate-submit-btn"/);
});

test('Darkroom desktop layout provides 3-column Active Image workbench (2/7/3) and bottom Original · Variations · History · Save to Pocket tray', () => {
  const src = read('src/components/DarkroomView.tsx');
  assert.match(src, /DARKROOM \/ ACTIVE IMAGE/);
  assert.match(src, /data-testid="darkroom-3col-workbench"/);
  assert.match(src, /data-testid="darkroom-specimen-rail"/);
  assert.match(src, /data-testid="darkroom-treatments-rail"/);
  assert.match(src, /data-testid="darkroom-apply-edit-btn"/);
  assert.match(src, /data-testid="darkroom-continuity-bar"/);
  assert.match(src, /data-testid="darkroom-save-to-pocket-btn"/);
  assert.match(src, /Save to Pocket/);
  assert.match(src, /lg:col-span-2/);
  assert.match(src, /lg:col-span-7/);
  assert.match(src, /lg:col-span-3/);
});

test('Pocket desktop layout provides sticky left sidebar rail, unified Search/Filter/Sort bar, 4-col desktop grid, bottom selection bar, and 5-row Contextual Object Menu', () => {
  const src = read('src/components/Pocket.tsx');
  assert.match(src, /POCKET \/ ALL REFERENCES/);
  assert.match(src, /data-testid="pocket-desktop-sidebar"/);
  assert.match(src, /data-testid="pocket-search-filter-sort-bar"/);
  assert.match(src, /data-testid="pocket-artifact-grid"/);
  assert.match(src, /xl:grid-cols-4/);
  assert.match(src, /data-testid="pocket-bottom-selection-bar"/);
  assert.match(src, /data-testid="pocket-send-to-studio-btn"/);
  assert.match(src, /Send to Studio/);
  // Contextual Object Menu rows
  assert.match(src, /data-testid="pocket-contextual-object-menu"/);
  assert.match(src, /Compose in Studio/);
  assert.match(src, /Develop in Darkroom/);
  assert.match(src, /Inspect relationships/);
  assert.match(src, /Calibrate with Tailor/);
  assert.match(src, /Inspect provenance/);
  // Preserves mobile keyboard-accessible folders disclosure & inspector contract
  assert.match(src, /aria-controls="pocket-folders"/);
  assert.match(src, /data-testid="pocket-artifact-inspector"/);
});

test('Taste Graph desktop layout uses 8/4 observatory split, SEARCH GRAPH bar, and SELECTED NODE Inspect evidence + Create brief actions', () => {
  const src = read('src/components/TasteGraphChamber.tsx');
  assert.match(src, /data-testid="taste-graph-search-bar"/);
  assert.match(src, /Search graph \/ filter relationships/i);
  assert.match(src, /lg:col-span-8/);
  assert.match(src, /lg:col-span-4/);
  assert.match(src, /SELECTED NODE/);
  assert.match(src, /data-testid="taste-graph-inspect-evidence-btn"/);
  assert.match(src, /data-testid="taste-graph-create-brief-btn"/);
  // Preserves inspector before relationship editor ordering invariant
  const inspectorIdx = src.indexOf('data-testid="taste-graph-inspector"');
  const relIdx = src.indexOf('data-testid="taste-graph-relationship-editor"');
  assert.ok(inspectorIdx > -1 && relIdx > -1 && inspectorIdx < relIdx);
});

test('The Edit Stage 03 uses 8/4 THE EDIT / EDITION PROOF spread + sticky RELEASE CHECKLIST + bottom continuity actions without faking hosted publication', () => {
  const src = read('src/components/TheEditChamber.tsx');
  assert.match(src, /THE EDIT \/ EDITION PROOF/);
  assert.match(src, /data-testid="edit-edition-proof-layout"/);
  assert.match(src, /data-testid="edit-proof-spread"/);
  assert.match(src, /data-testid="edit-release-checklist"/);
  assert.match(src, /RELEASE CHECKLIST/);
  assert.match(src, /Content & sequence/);
  assert.match(src, /Source credits/);
  assert.match(src, /Edition integrity/);
  assert.match(src, /Private draft/);
  assert.match(src, /data-testid="edit-bottom-action-bar"/);
  assert.match(src, /data-testid="edit-save-draft-btn"/);
  assert.match(src, /data-testid="edit-export-proof-btn"/);
  assert.match(src, /data-testid="edit-stage-in-studio-btn"/);
  // Preserves truthful non-publication boundary
  assert.match(src, /data-testid="edit-circulation-gate"/);
  assert.doesNotMatch(src, /\/api\/edit\/publish/);
});

test('App.tsx and ArchiveView.tsx wire cross-chamber navigation callbacks cleanly', () => {
  const appSrc = read('src/App.tsx');
  const archiveSrc = read('src/components/ArchiveView.tsx');
  assert.match(appSrc, /onCreateBriefInStudio/);
  assert.match(appSrc, /onDevelopInDarkroom/);
  assert.match(appSrc, /onInspectInTasteGraph/);
  assert.match(appSrc, /onCalibrateInTailor/);
  assert.match(archiveSrc, /onDevelopInDarkroom/);
  assert.match(archiveSrc, /onInspectInTasteGraph/);
  assert.match(archiveSrc, /onCalibrateInTailor/);
});

test('Mobile translation contracts provide bottom sheets, thumb-zone sticky trays, image-first Darkroom, 2-col Pocket grid, and swipeable Edit spread', () => {
  const interiorSrc = read('src/components/ChamberInterior.tsx');
  assert.match(interiorSrc, /export function MobileBottomSheet/);
  assert.match(interiorSrc, /stickyMobile/);

  const studioSrc = read('src/components/InputStudio.tsx');
  assert.match(studioSrc, /data-testid="studio-mobile-preview-trigger"/);
  assert.match(studioSrc, /testId="studio-mobile-preview-sheet"/);
  assert.match(studioSrc, /sticky bottom-3 z-30/);

  const darkroomSrc = read('src/components/DarkroomView.tsx');
  assert.match(darkroomSrc, /order-1 lg:order-2 lg:col-span-7/);
  assert.match(darkroomSrc, /order-2 lg:order-1 lg:col-span-2/);
  assert.match(darkroomSrc, /flex lg:grid lg:grid-cols-1 overflow-x-auto/);
  assert.match(darkroomSrc, /stickyMobile/);

  const pocketSrc = read('src/components/Pocket.tsx');
  assert.match(pocketSrc, /grid grid-cols-2/);
  assert.match(pocketSrc, /data-testid="pocket-mobile-inspector-sheet"/);
  assert.match(pocketSrc, /rounded-t-3xl/);
  assert.match(pocketSrc, /stickyMobile/);

  const tasteSrc = read('src/components/TasteGraphChamber.tsx');
  assert.match(tasteSrc, /data-testid="taste-graph-mobile-node-bar"/);
  assert.match(tasteSrc, /testId="taste-graph-mobile-node-sheet"/);

  const editSrc = read('src/components/TheEditChamber.tsx');
  assert.match(editSrc, /data-testid="edit-swipeable-spread-track"/);
  assert.match(editSrc, /snap-x snap-mandatory/);
  assert.match(editSrc, /data-testid="edit-mobile-checklist-toggle"/);
  assert.match(editSrc, /stickyMobile/);
});
