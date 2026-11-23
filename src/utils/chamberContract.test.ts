import test from 'node:test';
import assert from 'node:assert/strict';
import { getChamberContract, formatChamberActionTooltip, auditChamberContracts } from './chamberContract';

test('auditChamberContracts audits all 5 shared actions across Studio, Pocket, and Darkroom', () => {
  const result = auditChamberContracts();
  assert.equal(result.totalActionsAudited, 15);
  assert.equal(result.isValid, true);
  assert.equal(result.issues.length, 0);
});

test('getChamberContract maintains invariant meaning while updating contextual action', () => {
  const studioAttachments = getChamberContract('attachments', 'studio');
  const darkroomAttachments = getChamberContract('attachments', 'darkroom');
  const pocketAttachments = getChamberContract('attachments', 'pocket');

  assert.equal(studioAttachments.invariantMeaning, darkroomAttachments.invariantMeaning);
  assert.equal(darkroomAttachments.invariantMeaning, pocketAttachments.invariantMeaning);

  assert.notEqual(studioAttachments.contextualAction, darkroomAttachments.contextualAction);
  assert.notEqual(studioAttachments.resultingState, darkroomAttachments.resultingState);
});

test('formatChamberActionTooltip generates formatted multiline tooltip string', () => {
  const tooltip = formatChamberActionTooltip('treatments', 'darkroom');
  assert.match(tooltip, /◇ Optical Shader Calibration \[DARKROOM\]/);
  assert.match(tooltip, /• Core: Approved visual or structural transformation configuration/);
  assert.match(tooltip, /• Action: Extract, calibrate/);
});
