import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildZineExecutiveSummary } from '../src/utils/zineExecutiveSummary';
import type { ZineMetadata } from '../src/types';

test('buildZineExecutiveSummary compiles thesis, act outline, metrics, and plain-text brief', () => {
  const sampleZine = {
    id: 'zine-velvet-gag',
    userId: 'u-1',
    userHandle: 'ava',
    title: 'Velvet Gag',
    subtitle: 'Applause and the Architecture of Restraint',
    tone: 'Chic',
    timestamp: 1765843200000,
    likes: 0,
    tags: ['restraint', 'stagecraft', 'Restraint', 'velvet'],
    content: {
      title: 'Velvet Gag',
      editorialRegister: 'Clinical glamour',
      tombstone: {
        materials: 'travertine, velvet',
      } as any,
      oracular_mirror: 'Do you hear that? The applause? Restraint is often louder than spectacle.',
      expanded_reflection:
        'A stage empties before the curtain falls, proving that the room remembers tension longer than noise.',
      structuralConclusion: 'End where the audience expects an answer and let the silence stay.',
      provocation: 'What happens when the pause outlasts the performance?',
      editorialThesis: {
        conceptualTension:
          'Quiet architectural framing turns hesitation into an intentional visual instrument.',
      } as any,
      coverComposite: {
        issueNumeral: '07',
      } as any,
      pages: [
        {
          pageNumber: 1,
          layoutType: 'editorial',
          headline: 'Curtain Weight',
          bodyCopy: 'Heavy wool absorbs the echo before a single line is spoken aloud.',
          imagePrompt: 'dark velvet curtain',
        },
        {
          pageNumber: 2,
          layoutType: 'editorial',
          headline: 'The Second Question',
          bodyCopy: 'Doubling back on the opening question reframes every assumption in the room.',
          imagePrompt: 'travertine hall',
        },
      ],
      voiceoverScript: 'Whisper the opening cue.',
      ambientDirection: 'Low room tone',
    },
  } as unknown as ZineMetadata;

  const summary = buildZineExecutiveSummary(sampleZine);

  assert.equal(summary.title, 'Velvet Gag');
  assert.equal(summary.issueNumeral, '07');
  assert.match(summary.coreThesis, /Quiet architectural framing/);
  assert.equal(summary.actOutline.length, 2);
  assert.equal(summary.actOutline[0].actNumber, '01');
  assert.equal(summary.actOutline[0].headline, 'Curtain Weight');
  assert.equal(summary.metrics.plateCount, 2);
  assert.ok(summary.metrics.wordCount >= 30);
  assert.equal(summary.metrics.hasAudioScore, true);
  assert.equal(summary.closingProvocation, 'What happens when the pause outlasts the performance?');
  assert.deepEqual(summary.motifsAndTags, ['restraint', 'stagecraft', 'velvet', 'travertine']);
  assert.match(summary.plainTextBrief, /Velvet Gag/);
  assert.match(summary.plainTextBrief, /01\. Curtain Weight/);
});

test('AnalysisDisplay and PublishedZineReader both mount the expandable ZineExecutiveSummaryDrawer', () => {
  const analysisSrc = fs.readFileSync(path.resolve('src/components/AnalysisDisplay.tsx'), 'utf8');
  const readerSrc = fs.readFileSync(path.resolve('src/components/PublishedZineReader.tsx'), 'utf8');
  const drawerSrc = fs.readFileSync(
    path.resolve('src/components/ZineExecutiveSummaryDrawer.tsx'),
    'utf8'
  );

  assert.match(analysisSrc, /data-testid="zine-header-summary-toggle"/);
  assert.match(analysisSrc, /<ZineExecutiveSummaryDrawer/);
  assert.match(readerSrc, /data-testid="reader-header-summary-toggle"/);
  assert.match(readerSrc, /data-testid="reader-mobile-summary-toggle"/);
  assert.match(readerSrc, /<ZineExecutiveSummaryDrawer/);
  assert.match(drawerSrc, /height:\s*\{\s*duration:\s*0\.38/);
  assert.match(drawerSrc, /height:\s*\{\s*duration:\s*0\.3/);
  assert.match(drawerSrc, /overflow-hidden/);
});
