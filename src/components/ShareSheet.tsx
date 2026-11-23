import React from 'react';
import { ZineMetadata } from '../types';
import { ExportChamber } from './ExportChamber';

interface ShareSheetProps {
  zine: ZineMetadata | null;
  isOpen: boolean;
  onClose: () => void;
}

export const ShareSheet: React.FC<ShareSheetProps> = ({
  zine,
  isOpen,
  onClose,
}) => {
  if (!isOpen || !zine) return null;

  return <ExportChamber zine={zine} isOpen={isOpen} onClose={onClose} />;
};
