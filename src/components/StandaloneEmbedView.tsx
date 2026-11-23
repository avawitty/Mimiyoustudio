import React, { useState, useEffect } from 'react';
import { PublicEmbedCard } from './PublicEmbedCard';
import { EditReport } from '../types';
import { ShieldAlert, Loader2 } from 'lucide-react';

interface StandaloneEmbedViewProps {
  token: string;
}

export const StandaloneEmbedView: React.FC<StandaloneEmbedViewProps> = ({ token }) => {
  const [report, setReport] = useState<EditReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const fetchEmbed = async () => {
      try {
        setLoading(true);
        const res = await fetch(`/api/embed/${token}`);
        if (!res.ok) {
          // If demo token or network 404, check for demo fallback
          if (token === 'austere-summer-review' || token === 'demo-embed' || token === 'sample') {
            const fallbackDemo: EditReport = {
              id: 'edit_demo_01',
              ownerId: 'subject_01',
              sourceSnapshotIds: ['art_01', 'art_02', 'art_03'],
              title: 'A Study in Tactile Restraint',
              subtitle: 'Reconciling Heavy Boiled Wool with Architectural Negative Space',
              inquiryQuestion: 'Synthesize this collection into an authoritative product review and sovereign retail thesis.',
              editorialThesis:
                'Aesthetic authority is not demonstrated by decorative excess, but by the quiet certainty of material proportions. In this study, raw unhemmed virgin wool meets the monastic geometry of travertine and water. The result is an uncompromising silhouette that commands attention through absence rather than noise.\n\nFor modern curators and retailers, the lesson is clear: customers do not want louder marketing; they desire verifiable provenance and objects with distinct structural discipline.',
              motifs: [
                {
                  id: 'm_1',
                  label: 'Monastic Brutalism',
                  confidenceBand: 'established',
                  evidenceArtifactIds: ['art_01', 'art_03'],
                  editorialCommentary: 'Repeated presence of raw-edged unornamented surfaces juxtaposed with refined handwork.',
                },
                {
                  id: 'm_2',
                  label: 'Alabaster Chalk Ground',
                  confidenceBand: 'emergent',
                  evidenceArtifactIds: ['art_02'],
                  editorialCommentary: 'Controlled off-white leather grounds the dark heavy wool without high-contrast visual shock.',
                },
              ],
              tensions: ['Unlined Heavy Wool vs Bare Ankle Footwear', 'Architectural Monolith vs Fluid Walking Silhouette'],
              recommendations: [
                {
                  id: 'r_1',
                  action: 'Frame the duster as an investment centerpiece',
                  rationale: 'Observed textile weight justifies a multi-season outerwear position in Shopify merchandising.',
                  category: 'positioning',
                  evidenceArtifactIds: ['art_01'],
                },
                {
                  id: 'r_2',
                  action: 'Prioritize unboxing photography showing raw selvage seams',
                  rationale: 'Digital buyers require tactile proof of authentic craftsmanship to justify premium valuation.',
                  category: 'content',
                  evidenceArtifactIds: ['art_01', 'art_03'],
                },
              ],
              productMentions: [
                {
                  productId: 'prod_1',
                  productTitle: 'Structured Raw Wool Duster',
                  brandOrMaker: 'Atelier Scarpa',
                  observedFacts: ['100% boiled Italian virgin wool', 'Raw unhemmed cuffs', 'Unlined single-breasted closure'],
                  curatorialOpinion: 'An exacting masterclass in volume control that translates gallery restraint into everyday movement.',
                  affiliateDisclosure: 'Independent review. No commercial endorsement.',
                  sourceUrl: 'https://example.com/products/scarpa-duster',
                },
              ],
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              status: 'published',
              visibility: 'public',
              version: 1,
              embedToken: token,
            };
            if (isMounted) {
              setReport(fallbackDemo);
              return;
            }
          }
          throw new Error('Embed report not found or has been revoked by author.');
        }
        const data = await res.json();
        if (isMounted) {
          setReport(data);
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err.message || 'Could not load embed.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchEmbed();
    return () => {
      isMounted = false;
    };
  }, [token]);

  if (loading) {
    return (
      <div className="w-full min-h-[400px] flex flex-col items-center justify-center p-8 bg-nous-surface text-nous-subtle font-sans">
        <Loader2 size={24} className="animate-spin text-[#109E6C] mb-3" />
        <span className="font-mono text-xs uppercase tracking-widest">
          Authenticating Mimi Provenance...
        </span>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="w-full min-h-[300px] flex flex-col items-center justify-center p-8 text-center bg-nous-surface text-nous-text font-sans border border-nous-border rounded-xl m-4">
        <ShieldAlert size={28} className="text-amber-600 mb-2" />
        <h3 className="font-serif italic text-lg font-medium mb-1">
          Editorial Embed Unavailable
        </h3>
        <p className="text-xs text-nous-subtle max-w-sm">
          {error || 'This report may have been archived or revoked by its sovereign curator.'}
        </p>
      </div>
    );
  }

  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const tplParam = params?.get('template') as any;

  return (
    <div className="w-full min-h-screen bg-transparent p-2 sm:p-4 font-sans flex justify-center">
      <div className="w-full max-w-3xl">
        <PublicEmbedCard report={report} templateOverride={tplParam || undefined} />
      </div>
    </div>
  );
};
