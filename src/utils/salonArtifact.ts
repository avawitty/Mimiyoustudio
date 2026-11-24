import type { PocketItem } from '../types';

/** An explicit pin preserves a text/reference artifact, not a copy of remote media. */
export function buildSalonPocketItem(ownerId: string, item: { title: string; description?: string; url?: string }, now = Date.now()): PocketItem {
  if (!ownerId) throw new Error('A Pocket owner is required.');
  if (item.url?.startsWith('blob:')) throw new Error('This media link is temporary. Download the media before leaving this session.');
  return {
    id: `pocket_salon_${now}_${globalThis.crypto.randomUUID()}`,
    userId: ownerId,
    type: 'script',
    source: 'salon',
    approvalState: 'proposed',
    savedAt: now,
    content: {
      zineTitle: item.title,
      scriptHeadline: item.title,
      scriptBody: [item.description, item.url ? `Media reference: ${item.url}` : ''].filter(Boolean).join('\n\n'),
    },
  };
}
