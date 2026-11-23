import test from 'node:test';
import assert from 'node:assert/strict';
import { validateMediaPermissions, createExecutionReceipt } from './mediaCapabilityContract';

test('validateMediaPermissions permits valid provider calls within cost ceiling and consent', () => {
  const result = validateMediaPermissions(
    {
      provider: 'google_gemini',
      intent: 'revise_selection',
      acceptedRoles: [],
      lockedElements: ['travertine_column'],
      maxCostUsd: 0.10,
      allowTraining: false,
      requiresPermissionCheck: true,
    },
    { allowAnalysis: true, allowSharing: true }
  );

  assert.equal(result.isPermitted, true);
  assert.equal(result.violationReason, undefined);
});

test('validateMediaPermissions blocks external provider calls if cost exceeds ceiling or consent revoked', () => {
  const costBlocked = validateMediaPermissions(
    {
      provider: 'runway_mcp',
      intent: 'animate',
      acceptedRoles: [],
      lockedElements: [],
      maxCostUsd: 0.10, // Cost is $0.60
      allowTraining: false,
      requiresPermissionCheck: true,
    },
    { allowAnalysis: true, allowSharing: true }
  );

  assert.equal(costBlocked.isPermitted, false);
  assert.match(costBlocked.violationReason || '', /exceeds max cost ceiling/);

  const consentBlocked = validateMediaPermissions(
    {
      provider: 'openai_images',
      intent: 'create',
      acceptedRoles: [],
      lockedElements: [],
      maxCostUsd: 1.0,
      allowTraining: false,
      requiresPermissionCheck: true,
    },
    { allowAnalysis: false, allowSharing: false }
  );

  assert.equal(consentBlocked.isPermitted, false);
  assert.match(consentBlocked.violationReason || '', /revoked automated AI analysis/);
});

test('createExecutionReceipt tracks costs and generates provenance receipt', () => {
  const receipt = createExecutionReceipt(
    {
      provider: 'google_gemini',
      intent: 'animate',
      acceptedRoles: [],
      lockedElements: [],
      maxCostUsd: 1.0,
      allowTraining: false,
      requiresPermissionCheck: false,
    },
    false
  );

  assert.equal(receipt.provider, 'google_gemini');
  assert.equal(receipt.costUsd, 0.35);
  assert.equal(receipt.isLocalFallback, false);
  assert.ok(receipt.receiptId.startsWith('rcpt_'));
});
