import { useCallback, useEffect, useState } from 'react';
import type {
  DollRecord,
  EditReport,
  TreatmentRecipe,
  WardrobeCapsule,
  WardrobeItem,
} from '../types';
import {
  getLocalAnchors,
  getLocalDolls,
  getLocalPocket,
  getLocalSavedEdits,
  getLocalSpecimens,
  getLocalTreatmentRecipes,
  getLocalWardrobeCapsules,
  getLocalWardrobeItems,
} from '../services/localArchive';
import {
  fetchCompleteSemioticSlips,
  getLocalSemioticSlips,
} from '../services/semioticSlips';
import {
  fetchCompleteDolls,
  fetchCompletePocket,
  fetchCompleteTreatmentRecipes,
  workspaceRecords,
} from '../services/workspaceRecords';
import {
  collectStandaloneReferenceCatalog,
  type StandaloneReferenceItem,
} from '../utils/standaloneImageCompiler';

export interface ArchiveReferenceCatalogState {
  catalog: StandaloneReferenceItem[];
  dolls: DollRecord[];
  treatments: TreatmentRecipe[];
  isLoading: boolean;
  refresh: (syncCloud?: boolean) => Promise<void>;
  prependUploadedItem: (item: StandaloneReferenceItem) => void;
}

/**
 * Shared local + cloud archive hydrator used by both Darkroom Synthesis Pipeline
 * and Curatorial Salon (Matrix & Correlation + Standalone Plate Synthesizer).
 */
export function useArchiveReferenceCatalog(uid: string): ArchiveReferenceCatalogState {
  const [catalog, setCatalog] = useState<StandaloneReferenceItem[]>([]);
  const [dolls, setDolls] = useState<DollRecord[]>([]);
  const [treatments, setTreatments] = useState<TreatmentRecipe[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const refresh = useCallback(
    async (syncCloud = true) => {
      const localDolls = getLocalDolls(uid);
      const localSpecimens = getLocalSpecimens(uid);
      const localSlips = getLocalSemioticSlips(uid);
      const localAnchors = getLocalAnchors(uid);
      const localWardrobe = getLocalWardrobeItems(uid);
      const localCapsules = getLocalWardrobeCapsules(uid);
      const localEdits = getLocalSavedEdits(uid);
      const localPocket = getLocalPocket(uid);
      const localTreatments = getLocalTreatmentRecipes(uid);

      setDolls(localDolls);
      setTreatments(localTreatments);
      setCatalog((prev) => {
        const uploads = prev.filter((item) => item.category === 'upload');
        const fresh = collectStandaloneReferenceCatalog({
          dolls: localDolls,
          specimens: localSpecimens,
          semioticSlips: localSlips,
          anchors: localAnchors,
          wardrobeItems: localWardrobe,
          wardrobeCapsules: localCapsules,
          edits: localEdits,
          pocketItems: localPocket,
        });
        return [...uploads, ...fresh];
      });

      if (!syncCloud) return;

      setIsLoading(true);
      try {
        const [
          cloudDolls,
          cloudSlips,
          cloudPocket,
          cloudTreatments,
          cloudWardrobe,
          cloudCapsules,
          cloudEdits,
        ] = await Promise.all([
          fetchCompleteDolls(uid).catch(() => localDolls),
          fetchCompleteSemioticSlips(uid).catch(() => localSlips),
          fetchCompletePocket(uid).catch(() => localPocket),
          fetchCompleteTreatmentRecipes(uid).catch(() => localTreatments),
          workspaceRecords
            .list<WardrobeItem>(uid, 'wardrobe', localWardrobe)
            .catch(() => localWardrobe),
          workspaceRecords
            .list<WardrobeCapsule>(uid, 'capsules', localCapsules)
            .catch(() => localCapsules),
          workspaceRecords
            .list<EditReport>(uid, 'editReports', localEdits)
            .catch(() => localEdits),
        ]);

        setDolls(cloudDolls);
        setTreatments(cloudTreatments);
        setCatalog((prev) => {
          const uploads = prev.filter((item) => item.category === 'upload');
          const fresh = collectStandaloneReferenceCatalog({
            dolls: cloudDolls,
            specimens: localSpecimens,
            semioticSlips: cloudSlips,
            anchors: localAnchors,
            wardrobeItems: cloudWardrobe,
            wardrobeCapsules: cloudCapsules,
            edits: cloudEdits,
            pocketItems: cloudPocket,
          });
          return [...uploads, ...fresh];
        });
      } finally {
        setIsLoading(false);
      }
    },
    [uid]
  );

  useEffect(() => {
    void refresh(true);
  }, [refresh]);

  const prependUploadedItem = useCallback((item: StandaloneReferenceItem) => {
    setCatalog((prev) => [item, ...prev]);
  }, []);

  return {
    catalog,
    dolls,
    treatments,
    isLoading,
    refresh,
    prependUploadedItem,
  };
}
