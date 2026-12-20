import React, { useMemo, useState } from 'react';
import { ChevronDown, Sun } from 'lucide-react';
import type { CelestialProfile } from '../types';
import {
  hasConfiguredCelestialProfile,
  synthesizeInformedCosmicReading,
} from '../utils/celestialReadingEngine';
import { computeSolarSeasonNote } from '../data/astrologyReadingReference';
import { FortuneFishSeal, OracleSelfWritingText } from './OracleReveal';

interface DossierCelestialCardProps {
  celestialProfile?: CelestialProfile | null;
  dossierStatement?: string;
}

function formatShortUtcDate(iso?: string): string {
  if (!iso) return '';
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return '';
  return new Date(parsed).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatSourceLabel(source: 'user_entry' | 'chart_import' | 'calculation'): string {
  if (source === 'user_entry') return 'User entry';
  if (source === 'chart_import') return 'Chart import';
  return 'Ephemeris calculation';
}

export const DossierCelestialCard: React.FC<DossierCelestialCardProps> = ({
  celestialProfile,
  dossierStatement,
}) => {
  const [showWhyTrace, setShowWhyTrace] = useState(false);

  const hasBigThree = useMemo(
    () => hasConfiguredCelestialProfile(celestialProfile),
    [celestialProfile]
  );

  const synthesis = useMemo(() => {
    if (!hasBigThree || !celestialProfile) return null;
    const isManual = celestialProfile.inputMode === 'manual_big_three';
    return synthesizeInformedCosmicReading({
      sunSign: celestialProfile.sunSign,
      moonSign: celestialProfile.moonSign,
      risingSign: celestialProfile.risingSign,
      ephemeris: isManual ? null : celestialProfile.astronomical || null,
      sourceKind: isManual ? 'personal_manual' : 'personal_natal',
      seedPrompt: dossierStatement || undefined,
      situationContext: 'editorial',
    });
  }, [celestialProfile, dossierStatement, hasBigThree]);

  const fallbackSolarSeason = useMemo(() => {
    if (synthesis?.solarSeason) return synthesis.solarSeason;
    return computeSolarSeasonNote();
  }, [synthesis?.solarSeason]);

  const solarSeason = synthesis?.solarSeason || fallbackSolarSeason;
  const personalTransit = synthesis?.personalSolarTransit || null;
  const why = synthesis?.whyThisReading;

  const bigThreeLine = useMemo(() => {
    if (!celestialProfile) return '';
    return [
      celestialProfile.sunSign ? `Sun ${celestialProfile.sunSign}` : null,
      celestialProfile.moonSign ? `Moon ${celestialProfile.moonSign}` : null,
      celestialProfile.risingSign ? `Rising ${celestialProfile.risingSign}` : null,
    ]
      .filter(Boolean)
      .join(' · ');
  }, [celestialProfile]);

  const datedTransitLabel = formatShortUtcDate(solarSeason.transitInstantUtc);

  return (
    <section
      data-testid="dossier-celestial-reading-card"
      aria-label="Big Three Orientation and Solar Transit"
      className="p-5 sm:p-6 rounded-2xl border border-nous-border/80 bg-nous-surface space-y-4 shadow-2xs"
    >
      {/* Hairline Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border/60 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <FortuneFishSeal size={13} className="text-[#8B1E24] dark:text-[#E89494]" />
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-nous-subtle font-semibold">
            01.2 · ORACLE PROVENANCE · FORTUNE READING
          </span>
          {bigThreeLine && (
            <>
              <span aria-hidden="true" className="text-nous-border text-xs">
                ·
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-text">
                {bigThreeLine}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle tabular-nums">
          <Sun size={12} className="text-amber-600 dark:text-amber-400 shrink-0" />
          <span>
            Sun in {solarSeason.transitingSunSign}
            {datedTransitLabel ? ` · ${datedTransitLabel}` : ''}
          </span>
        </div>
      </div>

      {/* Main Big Three Situational Reading */}
      {hasBigThree && synthesis ? (
        <div className="space-y-3.5">
          {synthesis.situationalReading && (
            <OracleSelfWritingText
              as="p"
              data-testid="dossier-celestial-situational-reading"
              revealKey={`dossier-fortune-${bigThreeLine}`}
              text={synthesis.situationalReading}
              baseWordDelayMs={30}
              maxDurationMs={2100}
              className="font-serif text-[15.5px] sm:text-base leading-[1.7] text-nous-text max-w-[74ch]"
            />
          )}

          {synthesis.reflectionQuestion && (
            <p className="border-l-2 border-[#0D7A53]/45 pl-3.5 font-serif italic text-[14.5px] leading-relaxed text-nous-subtle max-w-[70ch]">
              {synthesis.reflectionQuestion}
            </p>
          )}

          {/* Solar Season & Optional Personal Solar Transit Strip */}
          <div
            data-testid="dossier-solar-transit-note"
            className="rounded-xl border border-nous-border/70 bg-nous-base/80 px-4 py-3 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
              <span>Current Solar Season</span>
              <span className="tabular-nums">
                {solarSeason.transitingSunSign}
                {typeof solarSeason.transitingSunLongitude === 'number'
                  ? ` · ${(solarSeason.transitingSunLongitude % 30).toFixed(1)}°`
                  : ''}
                {datedTransitLabel ? ` · ${datedTransitLabel}` : ''}
              </span>
            </div>
            <p className="font-sans text-[12.5px] leading-relaxed text-nous-text/90">
              {solarSeason.seasonalNote}
            </p>

            {personalTransit && (
              <div
                data-testid="dossier-personal-solar-transit"
                className="pt-2 border-t border-nous-border/60 space-y-1"
              >
                <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-300 font-semibold block">
                  Active Personal Solar Contact · {personalTransit.aspect} {personalTransit.natalTargetLabel} ({personalTransit.orbDegrees.toFixed(2)}° orb)
                </span>
                <p className="font-sans text-[12px] leading-relaxed text-nous-text">
                  {personalTransit.summary}
                </p>
                {personalTransit.reflectionPrompt && (
                  <p className="font-serif italic text-[12.5px] text-nous-subtle">
                    {personalTransit.reflectionPrompt}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Traceable "Why this reading?" Disclosure */}
          {why && why.entries.length > 0 && (
            <div className="pt-0.5">
              <button
                type="button"
                data-testid="dossier-why-this-reading-toggle"
                aria-expanded={showWhyTrace}
                onClick={() => setShowWhyTrace((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-nous-border/80 bg-nous-base px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-nous-text hover:border-[#0D7A53] transition-colors cursor-pointer"
              >
                <span>Why this reading?</span>
                <ChevronDown
                  size={12}
                  className={`transition-transform duration-150 ${
                    showWhyTrace ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showWhyTrace && (
                <div
                  data-testid="dossier-why-this-reading-panel"
                  className="mt-3 rounded-xl border border-nous-border/80 bg-nous-base p-4 space-y-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border/60 pb-2">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle font-semibold">
                      Placement Trace · Big Three Reference
                    </span>
                    <span className="font-mono text-[9.5px] text-nous-subtle tabular-nums">
                      v{why.referenceVersion}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {why.entries.map((entry) => (
                      <div
                        key={entry.placementId}
                        className="rounded-xl border border-nous-border/70 bg-nous-surface p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] uppercase tracking-[0.14em] font-semibold text-nous-text">
                            {entry.label}
                          </span>
                          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-nous-subtle">
                            {formatSourceLabel(entry.source)}
                          </span>
                        </div>
                        <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#0D7A53] dark:text-emerald-300">
                          {entry.element} · {entry.modality} · Ruler: {entry.traditionalRuler}
                        </p>
                        <p className="font-sans text-[11.5px] leading-snug text-nous-subtle">
                          {entry.roleQuestion}
                        </p>
                        <p className="font-serif text-[12.5px] leading-snug text-nous-text pt-0.5">
                          {entry.promptText}
                        </p>
                      </div>
                    ))}
                  </div>

                  {why.sharedSignNotes.length > 0 && (
                    <div className="rounded-xl border border-nous-border/70 bg-nous-surface px-3.5 py-2.5 space-y-1">
                      <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-300 font-semibold block">
                        Shared Sign Distinction
                      </span>
                      {why.sharedSignNotes.map((note, idx) => (
                        <p
                          key={`shared-sign-${idx}`}
                          className="font-sans text-[11.5px] leading-relaxed text-nous-text"
                        >
                          {note}
                        </p>
                      ))}
                    </div>
                  )}

                  <p className="font-sans text-[11px] leading-relaxed text-nous-subtle border-t border-nous-border/50 pt-2.5">
                    {why.epistemicNote}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div
            data-testid="dossier-solar-transit-note"
            className="rounded-xl border border-nous-border/70 bg-nous-base/80 px-4 py-3 space-y-1.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
              <span>Current Solar Season</span>
              <span className="tabular-nums">
                Sun in {solarSeason.transitingSunSign}
                {datedTransitLabel ? ` · ${datedTransitLabel}` : ''}
              </span>
            </div>
            <p className="font-sans text-[12.5px] leading-relaxed text-nous-text/90">
              {solarSeason.seasonalNote}
            </p>
          </div>
          <p className="font-sans text-[12px] leading-relaxed text-nous-subtle">
            Add your Sun, Moon, or Rising signs in Account Profile to unlock your traceable Big Three reading and “Why this reading?” breakdown here.
          </p>
        </div>
      )}
    </section>
  );
};
