import test from 'node:test';
import assert from 'node:assert/strict';
import { detectBrowserEnvironment } from './browserDetection';

test('detectBrowserEnvironment identifies Instagram in-app WebView', () => {
  const instagramUA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 Instagram 324.0.0.18.109 (iPhone14,2; iOS 17_4; en_US; en-US; scale=3.00; 1170x2532; 576426315)';
  const result = detectBrowserEnvironment(instagramUA);
  assert.equal(result.isInAppBrowser, true);
  assert.equal(result.appName, 'Instagram');
  assert.ok(result.verifiedRestrictions.length > 0);
});

test('detectBrowserEnvironment identifies LinkedIn in-app WebView', () => {
  const linkedInUA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]';
  const result = detectBrowserEnvironment(linkedInUA);
  assert.equal(result.isInAppBrowser, true);
  assert.equal(result.appName, 'LinkedIn');
});

test('detectBrowserEnvironment does NOT flag standard Safari or Chrome as in-app browser', () => {
  const desktopChrome =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';
  const resultChrome = detectBrowserEnvironment(desktopChrome);
  assert.equal(resultChrome.isInAppBrowser, false);
  assert.equal(resultChrome.appName, undefined);

  const mobileSafari =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
  const resultSafari = detectBrowserEnvironment(mobileSafari);
  assert.equal(resultSafari.isInAppBrowser, false);
  assert.equal(resultSafari.appName, undefined);
});
