import React, { useEffect, useState, useMemo } from 'react';
import { fetchCommunityZines } from '../services/firebase';
import { generateSeasonReport } from '../services/geminiService';
import { ZineMetadata, SeasonReport, CliqueRole } from '../types';
import { Loader2 } from 'lucide-react';
import { ZineCard } from './ZineCard';
import { useUser } from '../contexts/UserContext';
import { computeCliqueRole, createEditorialSvgDataUri } from '../utils/zineLogic';

export const CliqueRadar: React.FC<{ onSelectZine: (zine: ZineMetadata) => void }> = ({
  onSelectZine,
}) => {
  const { profile } = useUser();
  const [zines, setZines] = useState<ZineMetadata[]>([]);
  const [report, setReport] = useState<SeasonReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);

  const myRole: CliqueRole = useMemo(
    () => computeCliqueRole(profile?.handle || 'Ghost', new Date().getDate()),
    [profile?.handle]
  );

  useEffect(() => {
    const loadRadar = async () => {
      setLoading(true);
      try {
        const data = await fetchCommunityZines(20);
        setZines(data);
        if (data.length > 0) {
          const r = await generateSeasonReport(data.slice(0, 8));
          setReport(r);
        }
      } finally {
        setLoading(false);
      }
    };
    loadRadar();
  }, []);

  const activeZine = zines[activeIndex];
  const queue = zines.filter((_, i) => i !== activeIndex).slice(0, 6);

  if (loading) {
    return (
      <div className="w-full py-32 flex items-center justify-center">
        <Loader2 className="animate-spin text-nous-subtle" size={28} />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-6 md:px-12 py-8 space-y-16">
      {/* Header & Seasonal Report Strip */}
      <header className="grid lg:grid-cols-12 gap-8 items-end border-b border-nous-border pb-8">
        <div className="lg:col-span-8 space-y-2">
          <p className="font-sans text-xs uppercase tracking-widest text-nous-subtle">
            Collective Exhibition · Seasonal Index
          </p>
          <h1 className="font-serif text-4xl md:text-6xl italic text-nous-text">
            The Social Floor
          </h1>
        </div>

        <div className="lg:col-span-4 border border-nous-border bg-nous-surface/50 p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-sans uppercase tracking-wider text-nous-subtle">
            <span>Assigned Curatorial Role</span>
            <span className="font-mono text-nous-text">{myRole}</span>
          </div>
          <p className="font-serif italic text-base text-nous-subtle">
            {myRole === 'Editor'
              ? 'Full editorial annotation and issue curation enabled.'
              : myRole === 'Witness'
              ? 'Resonance logging and archival observation active.'
              : 'Observing the seasonal exhibition in quietude.'}
          </p>
        </div>
      </header>

      {/* AI Seasonal Trend Synthesis */}
      {report && (
        <section className="grid md:grid-cols-3 gap-6 p-6 border border-nous-border bg-nous-surface/30">
          <div className="space-y-1">
            <span className="font-sans text-xs uppercase tracking-widest text-nous-subtle">
              01 · Active Seasonal Vibe
            </span>
            <p className="font-serif italic text-xl text-nous-text">{report.currentVibe}</p>
          </div>
          <div className="space-y-1">
            <span className="font-sans text-xs uppercase tracking-widest text-nous-subtle">
              02 · Editorial Critique
            </span>
            <p className="font-serif italic text-xl text-nous-text">
              {report.topScandal.headline}
            </p>
            <p className="font-sans text-xs text-nous-subtle">{report.topScandal.summary}</p>
          </div>
          <div className="space-y-1">
            <span className="font-sans text-xs uppercase tracking-widest text-nous-subtle">
              03 · Curatorial Mandate
            </span>
            <p className="font-serif italic text-xl text-nous-text">{report.cliqueLogic}</p>
          </div>
        </section>
      )}

      {/* Lead Featured Zine (Tier 1 Salience) */}
      {activeZine && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-sans text-xs uppercase tracking-widest text-nous-subtle">
              Lead Exhibition Issue
            </h2>
            <span className="font-mono text-xs text-nous-subtle tabular-nums">
              {activeZine.likes || 0} / 5 Resonance Slots
            </span>
          </div>
          <ZineCard
            zine={activeZine}
            onClick={() => onSelectZine(activeZine)}
            currentUserId={profile?.uid}
            isSocialFloor
          />
        </section>
      )}

      {/* Secondary Reading Room Queue */}
      <section className="space-y-6 pt-8 border-t border-nous-border">
        <h2 className="font-sans text-xs uppercase tracking-widest text-nous-subtle">
          Reading Room Queue
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {queue.map((zine, i) => {
            const thumb =
              zine.coverImageUrl ||
              zine.content.pages?.[0]?.originalMediaUrl ||
              createEditorialSvgDataUri(zine.title, zine.tone);
            return (
              <div
                key={zine.id}
                className="border border-nous-border bg-nous-surface/30 p-6 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-4">
                  <div className="aspect-[4/3] bg-nous-base border border-nous-border overflow-hidden">
                    <img
                      src={thumb}
                      alt={zine.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs font-sans text-nous-subtle">
                    <span>@{zine.userHandle}</span>
                    <span className="font-mono tabular-nums">0{i + 2}</span>
                  </div>
                  <h3 className="font-serif italic text-2xl text-nous-text">{zine.title}</h3>
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-nous-border">
                  <button
                    type="button"
                    onClick={() => setActiveIndex(zines.indexOf(zine))}
                    className="px-3 py-1.5 border border-nous-border text-xs font-sans uppercase tracking-wider hover:border-nous-text transition-colors"
                  >
                    Feature
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectZine(zine)}
                    className="px-3 py-1.5 bg-nous-text text-nous-base text-xs font-sans uppercase tracking-wider"
                  >
                    Open Issue
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
