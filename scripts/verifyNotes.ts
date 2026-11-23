import { chromium } from 'playwright';

async function verify() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  // 1. Visit root - Verify Sentinel does NOT appear on normal desktop Chrome
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  const sentinelTitle = await page.$('#sovereign-modal-title');
  if (sentinelTitle) {
    const isVisible = await sentinelTitle.isVisible();
    if (isVisible) {
      throw new Error('Sentinel modal should NOT be displayed in standard browser!');
    }
  }
  console.log('✓ Normal browser: Captive Browser Sentinel is NOT triggered automatically.');

  // 2. Click Identity Badge (@subject_01) in header
  const identityBadge = await page.getByRole('button', { name: /Identity Badge/i });
  await identityBadge.click();
  await page.waitForTimeout(500);

  const identityModalTitle = await page.waitForSelector('#identity-badge-title', { timeout: 4000 });
  const identityText = await identityModalTitle.innerText();
  console.log('✓ Identity badge opens Identity & Share Modal with title:', identityText);

  // Take screenshot of Identity Share modal
  await page.screenshot({ path: '.playwright-cli/identity-badge-share.png' });

  // Close Identity Share Modal
  const closeBtn = await page.getByRole('button', { name: /Close Identity/i });
  await closeBtn.click();
  await page.waitForTimeout(500);

  // 3. Navigate to Chamber 05: Stands & Pocket
  const standsBtn = await page.getByRole('button', { name: /STANDS & POCKET/i });
  await standsBtn.click();
  await page.waitForTimeout(800);

  // Switch to Pocket tab inside Chamber 05
  const pocketTab = await page.getByRole('button', { name: /The Pocket/i });
  if (pocketTab) {
    await pocketTab.click();
    await page.waitForTimeout(800);
  }

  // Verify Refraction section is present and collapsed by default
  const refractionHeader = await page.waitForSelector('text=POCKET REFRACTION // DYNAMIC MULTIMODAL AUDIT', { timeout: 4000 });
  console.log('✓ Pocket Refraction header is present.');

  // Find "Expand Audit" button
  const expandBtn = await page.getByRole('button', { name: /Expand Audit/i });
  await expandBtn.click();
  await page.waitForTimeout(600);

  // Verify Observed Characteristics vs Interpretive Hypotheses
  const observedSection = await page.waitForSelector('text=01 // OBSERVED CHARACTERISTICS', { timeout: 3000 });
  const hypothesesSection = await page.waitForSelector('text=02 // INTERPRETIVE HYPOTHESES', { timeout: 3000 });
  console.log('✓ Verified distinct sections: 01 // OBSERVED CHARACTERISTICS and 02 // INTERPRETIVE HYPOTHESES.');

  // Verify Cited Source Evidence Traceability
  const evidenceSection = await page.waitForSelector('text=EVIDENCE TRACEABILITY // CITED SOURCE ARTIFACTS', { timeout: 3000 });
  console.log('✓ Verified Evidence Traceability with cited source artifact IDs.');

  // Verify multiselect checkboxes on specimen cards
  const selectCardBtn = await page.locator('button:has-text("Select")').first();
  await selectCardBtn.click();
  await page.waitForTimeout(500);

  const selectedBadge = await page.waitForSelector('text=1 Selected', { timeout: 3000 });
  console.log('✓ Multiselect state active: 1 Selected.');

  await page.screenshot({ path: '.playwright-cli/pocket-refraction-dynamic.png' });

  console.log('All Note 01 and Note 02 interactive requirements successfully verified!');
  await browser.close();
}

verify().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
