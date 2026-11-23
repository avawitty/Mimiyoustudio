import React, { createContext, useContext, useEffect, useState } from 'react';
import { SystemEra } from '../types';

export interface EraMetadata {
  id: SystemEra;
  title: string;
  tagline: string;
  description: string;
  version: string;
  typography: string;
  surfaces: string;
}

export const ERAS_CATALOG: Record<SystemEra, EraMetadata> = {
  genesis: {
    id: 'genesis',
    title: 'Genesis',
    tagline: 'Raw Computational Brutalism',
    description: 'High-contrast monospace typography, zero surface textures, 0px border radius, and stark black/white geometry. The system in its most unrefined, sovereign computational state.',
    version: 'v1.0',
    typography: 'JetBrains Mono / Space Mono',
    surfaces: 'Stark 1px solid hairlines, zero blur',
  },
  editorial: {
    id: 'editorial',
    title: 'Editorial',
    tagline: 'Monograph & Curatorial Discipline',
    description: 'Typographic focus, Public Sans with Cormorant Garamond italic display. Focus on legibility and editorial rhythm without atmospheric interference.',
    version: 'v2.0',
    typography: 'Cormorant Garamond & Public Sans',
    surfaces: 'Refined warm limestone, quiet hairlines',
  },
  ethereal: {
    id: 'ethereal',
    title: 'Ethereal',
    tagline: 'Luminescent Paper & Digital Atmosphere',
    description: 'Luminescent ink, delicate paper textures, and responsive neo-grotesque type. A synthesis of tactile editorial monograph and sovereign digital intelligence.',
    version: 'v3.0',
    typography: 'Plus Jakarta Sans & Cormorant Garamond',
    surfaces: 'Subtle paper grain, soft luminescent accents',
  },
};

interface EraContextType {
  era: SystemEra;
  setEra: (era: SystemEra) => void;
  eraMetadata: EraMetadata;
  cycleEra: () => void;
}

const EraContext = createContext<EraContextType | undefined>(undefined);

export const EraProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [era, setEraState] = useState<SystemEra>(() => {
    try {
      const saved = localStorage.getItem('mimi_lineage_era') as SystemEra;
      if (saved && (saved === 'genesis' || saved === 'editorial' || saved === 'ethereal')) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'ethereal';
  });

  const setEra = (nextEra: SystemEra) => {
    setEraState(nextEra);
    try {
      localStorage.setItem('mimi_lineage_era', nextEra);
    } catch {
      // ignore
    }
  };

  const cycleEra = () => {
    const sequence: SystemEra[] = ['ethereal', 'editorial', 'genesis'];
    const nextIdx = (sequence.indexOf(era) + 1) % sequence.length;
    setEra(sequence[nextIdx]);
  };

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-era', era);
    root.classList.remove('era-genesis', 'era-editorial', 'era-ethereal');
    root.classList.add(`era-${era}`);
  }, [era]);

  return (
    <EraContext.Provider
      value={{
        era,
        setEra,
        eraMetadata: ERAS_CATALOG[era],
        cycleEra,
      }}
    >
      {children}
    </EraContext.Provider>
  );
};

export const useEra = () => {
  const context = useContext(EraContext);
  if (!context) {
    throw new Error('useEra must be used within an EraProvider');
  }
  return context;
};
