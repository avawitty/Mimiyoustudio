import React, { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { MimiWordmark } from './MimiWordmark';
import type { MimiMintPublicEditionView } from '../types/mimiMint';
import {
  fetchPublicMintEdition,
  recordMintDiscoveryEvent,
} from '../services/mimiMintClient';

interface MimiMintEmbedViewProps {
  editionSlug: string;
}

export const MimiMintEmbedView: React.FC<MimiMintEmbedViewProps> = ({ editionSlug }) => {
  const [edition, setEdition] = useState<MimiMintPublicEditionView | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void fetchPublicMintEdition(editionSlug)
      .then((view) => {
        if (!active) return;
        setEdition(view);
        if (view) {
          void recordMintDiscoveryEvent(view.editionId, 'embed_view', {
            componentRevision: view.componentRevision,
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [editionSlug]);

  if (loading) {
    return (
      <div className="min-h-[320px] bg-[#F7F4ED] text-[#6E6A63] flex items-center justify-center p-6 font-mono text-xs">
        Loading credited edition embed…
      </div>
    );
  }

  if (!edition) {
    return (
      <div className="min-h-[260px] bg-[#F7F4ED] text-[#141413] flex items-center justify-center p-6 text-center border border-[#D8D3CA]">
        <p className="text-xs text-[#524E48]">This credited Mimi Mint embed is unavailable.</p>
      </div>
    );
  }

  const handleTrackClick = (kind: 'embed_click' | 'studio_open') => {
    void recordMintDiscoveryEvent(edition.editionId, kind, {
      componentRevision: edition.componentRevision,
    });
  };

  return (
    <div
      data-testid="mimi-mint-embed-view"
      className="min-h-screen bg-[#F7F4ED] text-[#141413] p-4 flex items-center justify-center"
    >
      <article className="w-full max-w-md border border-[#D8D3CA] bg-[#FAF8F5] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-[#E5E0D7] pb-3">
          <MimiWordmark height={16} title={null} className="text-[#141413]" />
          <span className="font-mono text-[10px] text-[#6E6A63]">
            {edition.verifiedPublishingDomain}
          </span>
        </div>

        <div className="bg-white border border-[#E5E0D7] p-4 flex items-center justify-center h-64">
          {edition.approvedPreviewDataUri && (
            <img
              src={edition.approvedPreviewDataUri}
              alt={`${edition.editionLabel} — ${edition.componentLabel}`}
              referrerPolicy="no-referrer"
              className="max-h-full object-contain"
            />
          )}
        </div>

        <div className="space-y-1">
          <div className="text-xs text-[#6E6A63]">
            {edition.componentLabel} · {edition.componentId} {edition.componentRevision}
          </div>
          <h1 className="font-serif italic text-2xl text-[#141413]">{edition.editionLabel}</h1>
          <div className="text-xs text-[#524E48]">
            Credit: <span className="font-medium text-[#141413]">{edition.creatorCredit}</span>
          </div>
        </div>

        <div className="pt-2 border-t border-[#E5E0D7] flex flex-wrap items-center justify-between gap-2">
          <a
            href={edition.useInStudioPath}
            target="_top"
            data-testid="embed-use-in-studio-link"
            onClick={() => handleTrackClick('studio_open')}
            className="px-4 py-2 bg-[#0D7A53] text-white text-xs font-medium hover:opacity-90 whitespace-nowrap"
          >
            Use in Studio
          </a>
          <div className="flex items-center gap-3 text-xs">
            <a
              href={edition.creatorCatalogPath}
              target="_top"
              onClick={() => handleTrackClick('embed_click')}
              className="text-[#524E48] hover:text-[#141413] underline decoration-[#D8D3CA]"
            >
              More by this creator
            </a>
            <a
              href={edition.canonicalEditionPath}
              target="_top"
              onClick={() => handleTrackClick('embed_click')}
              className="text-[#524E48] hover:text-[#141413] inline-flex items-center gap-1"
            >
              <span>Record</span>
              <ExternalLink size={11} />
            </a>
          </div>
        </div>
      </article>
    </div>
  );
};
