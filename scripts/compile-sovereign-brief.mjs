import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const check = process.argv.includes('--check');
if (process.argv.slice(2).some(arg => arg !== '--check')) throw new Error('Usage: node scripts/compile-sovereign-brief.mjs [--check]');
const source = read('docs/architecture/sovereign-handoff.jsonld');
const observations = JSON.parse(read('docs/architecture/sovereign-observations.json'));
const digest = createHash('sha256').update(source).digest('hex');
if (digest !== observations.handoffSha256) throw new Error('Handoff digest differs from the reviewed source. Reconcile it explicitly.');
const graph = JSON.parse(source)['@graph'];
if (!Array.isArray(graph) || !graph.length) throw new Error('Expected a JSON-LD @graph.');
const ids = new Set(graph.map(node => node['@id']));
if (ids.size !== graph.length || ids.has(undefined)) throw new Error('Every source node needs a unique @id.');
const ofType = type => graph.filter(node => [node['@type']].flat().includes(`mimi:${type}`));
const shortId = node => node['@id'].split(':').at(-1);
const slug = node => shortId(node).split('/').at(-1);
const tickets = ofType('ImplementationTicket');
const proposals = ofType('ProposedCapability');
if (JSON.stringify(tickets.map(slug).sort()) !== JSON.stringify(Object.keys(observations.tickets).sort())) throw new Error('Reconcile every ticket exactly once.');
if (JSON.stringify(proposals.map(slug).sort()) !== JSON.stringify(Object.keys(observations.capabilities).sort())) throw new Error('Reconcile every proposed capability exactly once.');
if (!/^[a-f0-9]{40}$/.test(observations.mainSha)) throw new Error('Use a full immutable main SHA.');
const fetchedMain = git('rev-parse', 'refs/remotes/origin/main');
if (fetchedMain !== observations.mainSha) {
  git('merge-base', '--is-ancestor', observations.mainSha, fetchedMain);
  const changed = git('diff', '--name-only', observations.mainSha, fetchedMain).split('\n').filter(Boolean);
  if (changed.some(file => !file.startsWith('docs/') && file !== 'scripts/compile-sovereign-brief.mjs')) {
    throw new Error('Observed runtime baseline is stale. Fetch origin/main, reconcile observations, then regenerate.');
  }
}
const statuses = new Set(['RECONCILED_SNAPSHOT', 'PARTIAL_LIVE', 'PATCHED_STAGED_NOT_LIVE', 'TECHNICALLY_GATED', 'WAITING_FOR_P0_BOUNDARIES', 'AUDIT_PENDING', 'PROPOSED', 'IMPLEMENTED_IN_THIS_CANDIDATE', 'OPTIONAL_AFTER_CORE_TRUST']);
for (const [id, observation] of Object.entries(observations.tickets)) {
  if (!statuses.has(observation.status) || !observation.finding || !observation.next || !observation.sources?.length) throw new Error(`Incomplete observation: ${id}`);
  for (const source of observation.sources) {
    if (!/^[a-f0-9]{40}$/.test(source.commit) || !/^[\w./-]+$/.test(source.path) || source.path.split('/').includes('..')) throw new Error(`Invalid immutable source: ${id}`);
    if (git('cat-file', '-t', `${source.commit}:${source.path}`) !== 'blob') throw new Error(`Missing source blob: ${id}`);
  }
}
for (const target of Object.values(observations.capabilities)) if (!observations.tickets[target]) throw new Error(`Missing capability ticket: ${target}`);
for (const ticket of tickets) for (const dep of ticket.dependsOn || []) if (!ids.has(dep)) throw new Error(`Unknown dependency: ${dep}`);
const text = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('|', '\\|').replaceAll('\n', ' ');
const link = source => `[${text(source.path)} @ ${source.commit.slice(0, 7)}](https://github.com/${observations.repository}/blob/${source.commit}/${source.path.split('/').map(encodeURIComponent).join('/')})`;
const brief = {
  schemaVersion: '1.0', sourceSha256: digest, asOf: observations.asOf,
  repository: observations.repository, verifiedMainSha: observations.mainSha,
  verificationBoundary: 'Pinned source existence and reproducible extraction are checked mechanically. Observation semantics and runtime claims remain reviewed evidence, not inferred from file existence.',
  authorization: observations.authorization, production: observations.production,
  branchHeads: observations.branchHeads, releaseDependencies: observations.releaseDependencies,
  capabilities: proposals.map(node => {
    const ticketId = observations.capabilities[slug(node)];
    const record = observations.tickets[ticketId];
    return { nodeId: node['@id'], name: node.name, ticketId,
      status: observations.capabilityStatusOverrides?.[slug(node)] || record.status,
      remainingBoundary: observations.capabilityCaveats[slug(node)] || record.next };
  }),
  items: tickets.map(ticket => ({
    nodeId: ticket['@id'], name: ticket.name, priority: ticket.priority,
    historicalStatus: ticket.status, ...observations.tickets[slug(ticket)],
    dependsOn: ticket.dependsOn || [], taskSteps: ticket['mimi:taskSteps'] || [],
    acceptanceCriteria: ticket.acceptanceCriteria || [],
  })),
  sourceIndex: graph.map(node => ({ nodeId: node['@id'], type: node['@type'], name: node.name || node.headline || '', historicalStatus: node.status || null })),
};
const lines = [
  '# Sovereign architecture — implementation memory', '',
  'Generated by `node scripts/compile-sovereign-brief.mjs`; edit the pinned handoff/observations and regenerate. This is a readable extraction plus explicitly attributed repository observations, not separate design authority.', '',
  `Snapshot: **${observations.asOf}** · main **${observations.mainSha}** · source SHA-256 **${digest}**.`, '',
  '**Verification boundary:** immutable source paths and handoff digest are checked mechanically. Their existence does not prove the observation semantics, a runtime behavior, or a deployment. `--check` compares generated files and the locally fetched main runtime baseline (later documentation-only commits are allowed); it does not contact GitHub or run the application.', '',
  observations.authorization, '',
  '## Observed release and dependencies', '',
  `Production observation: ${observations.production.domain}, deployment \`${observations.production.deploymentId}\`, source \`${observations.production.commit}\`. ${observations.production.observed}`, '',
  ...observations.releaseDependencies.map(item => `- ${item}`), '',
  '## Five primary connective capabilities and related proposals', '',
  '| Capability | Current assessment | Remaining boundary |', '|---|---|---|',
  ...brief.capabilities.map(item => `| ${text(item.name)} | ${item.status} | ${text(item.remainingBoundary)} |`), '',
  '## Complete implementation queue', '',
  '| Ticket | Priority | Current status | Next bounded step |', '|---|---|---|---|',
  ...brief.items.map(item => `| ${text(item.name)} | ${item.priority} | ${item.status} | ${text(item.next)} |`), '',
  '## First three P0 briefs', '',
];
for (const item of brief.items.filter(item => item.priority === 'P0').slice(0, 3)) {
  lines.push(`### ${item.name}`, '', `Source node: \`${item.nodeId}\`. Historical status: \`${item.historicalStatus}\`. Current assessment: **${item.status}**.`, '',
    item.finding, '', 'Dependencies: ' + (item.dependsOn.map(id => `\`${id.split(':').at(-1)}\``).join(', ') || 'none') + '.', '',
    'Original task steps:', '', ...item.taskSteps.map(step => `- ${step}`), '',
    'Original acceptance criteria:', '', ...item.acceptanceCriteria.map(criterion => `- ${criterion}`), '',
    `Next bounded step: ${item.next}`, '', 'Evidence:', '', ...item.sources.map(source => `- ${link(source)}`), '');
}
lines.push('## Full source-node index', '', 'All source nodes are retained, including the 19 contracts, 12 invariants, 10 acceptance journeys, 10 risks and historical release/execution policies. These names index the preserved JSON-LD; listing a contract does not implement it.', '', '| Node | Type | Name | Historical status |', '|---|---|---|---|',
 ...brief.sourceIndex.map(node => `| ${text(node.nodeId.split(':').at(-1))} | ${text([node.type].flat().join(', '))} | ${text(node.name)} | ${text(node.historicalStatus || '—')} |`), '');
const outputs = new Map([
  ['docs/architecture/sovereign-build-brief.json', JSON.stringify(brief, null, 2) + '\n'],
  ['docs/architecture/sovereign-build-brief.md', lines.join('\n')],
]);
for (const [file, contents] of outputs) {
  if (check) {
    if (!fs.existsSync(path.join(root, file)) || read(file) !== contents) throw new Error(`Generated file is stale: ${file}`);
  } else fs.writeFileSync(path.join(root, file), contents);
}
console.log(`${check ? 'Verified' : 'Generated'} ${tickets.length} tickets, ${proposals.length} proposals, ${graph.length} source nodes; main ${observations.mainSha.slice(0, 7)}.`);
