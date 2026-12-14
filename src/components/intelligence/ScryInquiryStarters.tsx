import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { ScryInquiryStarter } from '../../types/aestheticIntelligence';

interface ScryInquiryStartersProps {
  starters: ScryInquiryStarter[];
  isPersonalized: boolean;
  onSelectStarter: (starter: ScryInquiryStarter) => void;
}

/**
 * Contextual Scry Inquiry Starters (up to 4 personalized threads or
 * clearly labeled general editorial prompts when no eligible history exists).
 */
export const ScryInquiryStarters: React.FC<ScryInquiryStartersProps> = ({
  starters,
  isPersonalized,
  onSelectStarter,
}) => {
  if (!starters || starters.length === 0) return null;

  return (
    <section
      data-testid="scry-inquiry-starters"
      aria-label={isPersonalized ? 'Suggested inquiry starters' : 'General editorial prompts'}
      className="border border-current/15 p-4 space-y-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-current/10">
        <span className="text-[10px] font-mono uppercase tracking-[0.18em] opacity-65">
          {isPersonalized
            ? 'Inquiry starters · Grounded in your archive'
            : 'General editorial prompts · Not personalized'}
        </span>
        <span className="text-[10px] font-mono opacity-50">
          Select to populate inquiry
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {starters.slice(0, 4).map((starter) => (
          <button
            key={starter.id}
            type="button"
            onClick={() => onSelectStarter(starter)}
            className="text-left border border-current/15 hover:border-current/50 p-3 transition-colors group"
          >
            <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.15em] opacity-60">
              <span>{starter.eyebrow}</span>
              <ArrowUpRight
                size={12}
                className="opacity-45 group-hover:opacity-100 transition-opacity"
              />
            </div>
            <p className="mt-1.5 text-sm font-serif leading-snug">{starter.prompt}</p>
            <p className="mt-1 text-[11px] opacity-70 leading-relaxed line-clamp-2">
              {starter.rationale}
            </p>
          </button>
        ))}
      </div>
    </section>
  );
};
