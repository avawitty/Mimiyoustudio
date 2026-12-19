import React from 'react';
import {
  TRANSMISSION_CHANNELS,
  type TransmissionChannelKey,
  type TransmissionPreferences,
  playMeowCue,
} from '../utils/transmissionPreferences';
import { triggerHaptic } from '../utils/haptics';

interface TransmissionsPreferencesPanelProps {
  value: TransmissionPreferences;
  onChange: (next: TransmissionPreferences) => void;
}

export const TransmissionsPreferencesPanel: React.FC<TransmissionsPreferencesPanelProps> = ({
  value,
  onChange,
}) => {
  const handleToggle = (key: TransmissionChannelKey) => {
    const nextValue = !value[key];
    const nextPrefs: TransmissionPreferences = {
      ...value,
      [key]: nextValue,
      updatedAt: Date.now(),
    };
    onChange(nextPrefs);

    if (key === 'purrs' && nextValue && !nextPrefs.doNotDisturb) {
      window.setTimeout(() => triggerHaptic('selection'), 0);
    }
    if (key === 'meows' && nextValue && !nextPrefs.doNotDisturb) {
      playMeowCue();
    }
  };

  return (
    <section
      data-testid="profile-transmissions-section"
      className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card p-6 sm:p-8 space-y-6 shadow-xs"
    >
      <div className="border-b border-nous-border/60 pb-4 space-y-1.5">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-[#109E6C]">
          Correspondence &amp; Notifications
        </p>
        <h2 className="font-serif text-2xl tracking-[0.04em] text-nous-text">TRANSMISSIONS</h2>
        <p className="font-sans text-sm text-nous-subtle">
          Manage your correspondence with Mimi.
        </p>
      </div>

      {value.doNotDisturb && (
        <div className="rounded-2xl border border-nous-border/80 bg-nous-base/60 px-4 py-3 font-sans text-xs text-nous-subtle">
          Mimi is sleeping — dispatches, audible meows, and haptic purrs are paused until Do Not
          Disturb is turned off.
        </div>
      )}

      <div className="divide-y divide-nous-border/60">
        {TRANSMISSION_CHANNELS.map((channel) => {
          const isChecked = Boolean(value[channel.key]);
          const isSilenced = value.doNotDisturb && !channel.isSleepMode;

          return (
            <div
              key={channel.key}
              className={`py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4 transition-opacity ${
                isSilenced ? 'opacity-55' : ''
              }`}
            >
              <div className="min-w-0 space-y-0.5">
                <label
                  htmlFor={`transmission-toggle-${channel.key}`}
                  className="block font-sans text-sm font-medium text-nous-text cursor-pointer"
                >
                  {channel.label}
                </label>
                <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                  {channel.description}
                </p>
              </div>

              <button
                id={`transmission-toggle-${channel.key}`}
                data-testid={`transmission-toggle-${channel.key}`}
                type="button"
                role="switch"
                aria-checked={isChecked}
                aria-label={`${channel.label} — ${channel.description}`}
                onClick={() => handleToggle(channel.key)}
                className="min-h-[44px] min-w-[52px] inline-flex items-center justify-end shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] rounded-xl"
              >
                <span
                  className={`relative inline-flex h-6 w-11 items-center rounded-full border transition-colors duration-200 ${
                    isChecked
                      ? channel.isSleepMode
                        ? 'bg-nous-text border-nous-text'
                        : 'bg-[#109E6C] border-[#109E6C]'
                      : 'bg-nous-base border-nous-border'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full transition-transform duration-200 ${
                      isChecked
                        ? channel.isSleepMode
                          ? 'translate-x-6 bg-nous-base'
                          : 'translate-x-6 bg-white'
                        : 'translate-x-1 bg-nous-subtle/60'
                    }`}
                  />
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
};
