import React from 'react';
import { Smartphone, Monitor } from 'lucide-react';

interface DevicePreviewToggleProps {
  mode: 'mobile' | 'desktop';
  onChange: (mode: 'mobile' | 'desktop') => void;
}

export const DevicePreviewToggle: React.FC<DevicePreviewToggleProps> = ({
  mode,
  onChange,
}) => {
  return (
    <div className="inline-flex items-center gap-1 p-1 rounded-full border border-nous-border bg-nous-panel shadow-2xs">
      <button
        type="button"
        onClick={() => onChange('mobile')}
        className={`px-3 py-1 rounded-full font-mono text-[9.5px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all ${
          mode === 'mobile'
            ? 'bg-nous-text text-nous-base shadow-2xs'
            : 'text-nous-subtle hover:text-nous-text'
        }`}
      >
        <Smartphone size={11} />
        <span>MOBILE</span>
      </button>

      <button
        type="button"
        onClick={() => onChange('desktop')}
        className={`px-3 py-1 rounded-full font-mono text-[9.5px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all ${
          mode === 'desktop'
            ? 'bg-nous-text text-nous-base shadow-2xs'
            : 'text-nous-subtle hover:text-nous-text'
        }`}
      >
        <Monitor size={11} />
        <span>DESKTOP</span>
      </button>
    </div>
  );
};
