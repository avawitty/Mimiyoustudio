import React, { type CSSProperties, type HTMLAttributes } from 'react';
import { CHAMBER_ARCHITECTURE, INTERIOR_TYPOLOGIES, type InteriorChamberId } from '../data/chamberArchitecture';

/** Keeps each chamber's working components and state intact; owns only spatial grammar. */
export function ChamberInterior({ chamber, className = '', style, children, ...props }: HTMLAttributes<HTMLElement> & { chamber: InteriorChamberId }) {
  const architecture = CHAMBER_ARCHITECTURE[chamber];
  return (
    <section
      {...props}
      aria-label={props['aria-label'] || architecture.operation}
      data-chamber={chamber}
      data-interior={architecture.typology}
      className={`chamber-interior ${className}`}
      style={{ '--interior-measure': INTERIOR_TYPOLOGIES[architecture.typology].measure, ...style } as CSSProperties}
    >
      {children}
    </section>
  );
}

/** Native disclosure: keyboard operable, no focus trap, no JS or provider required. */
export function ChamberInstruments({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <details className={`chamber-instruments ${className}`}>
      <summary>{label}</summary>
      <div className="chamber-instruments-content">{children}</div>
    </details>
  );
}
