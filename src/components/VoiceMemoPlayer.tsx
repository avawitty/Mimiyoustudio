import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, Volume2, RotateCcw } from 'lucide-react';

interface VoiceMemoPlayerProps {
  audioUrl: string;
  duration?: number;
  className?: string;
}

export const VoiceMemoPlayer: React.FC<VoiceMemoPlayerProps> = ({
  audioUrl,
  duration,
  className = '',
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(duration || 0);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onLoadedMetadata = () => {
      if (audio.duration && !isNaN(audio.duration) && isFinite(audio.duration)) {
        setTotalDuration(audio.duration);
      }
    };

    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
    };

    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };

    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
    };
  }, [audioUrl]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => {
        setIsPlaying(true);
      }).catch((err) => {
        console.warn('Voice memo playback failed:', err);
      });
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    if (!audio) return;
    const newTime = parseFloat(e.target.value);
    audio.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs) || !isFinite(secs) || secs < 0) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const progressPercent = totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0;

  return (
    <div
      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/15 ${className}`}
    >
      <audio ref={audioRef} src={audioUrl?.trim() || undefined} preload="metadata" />

      {/* Play/Pause Button */}
      <button
        type="button"
        onClick={togglePlay}
        title={isPlaying ? 'Pause voice memo' : 'Play voice memo'}
        className="w-7 h-7 rounded-full bg-[#109E6C] text-white flex items-center justify-center shrink-0 hover:bg-[#0D7A53] transition-colors cursor-pointer"
      >
        {isPlaying ? <Pause size={12} /> : <Play size={12} className="ml-0.5" />}
      </button>

      {/* Waveform / Seekbar representation */}
      <div className="flex-1 space-y-1">
        <div className="relative flex items-center h-2">
          {/* Mock subtle audio bars */}
          <div className="absolute inset-0 flex items-center justify-between gap-0.5 opacity-40 pointer-events-none">
            {[40, 70, 30, 90, 50, 80, 45, 100, 60, 35, 75, 55, 85, 30, 65, 95, 40, 70, 50, 80].map(
              (height, idx) => (
                <div
                  key={idx}
                  className={`flex-1 rounded-full ${
                    (idx / 20) * 100 <= progressPercent
                      ? 'bg-[#109E6C]'
                      : 'bg-black/30 dark:bg-white/30'
                  }`}
                  style={{ height: `${height}%` }}
                />
              )
            )}
          </div>
          <input
            type="range"
            min={0}
            max={totalDuration || 1}
            step={0.1}
            value={currentTime}
            onChange={handleSeek}
            aria-label="Seek voice memo"
            className="w-full h-2 opacity-0 cursor-pointer z-10"
          />
        </div>

        <div className="flex items-center justify-between text-[9px] font-mono tabular-nums text-nous-subtle">
          <span className="flex items-center gap-1">
            <Volume2 size={9} className="text-[#109E6C]" />
            <span>VOICE MEMO</span>
          </span>
          <span>
            {formatTime(currentTime)} / {formatTime(totalDuration)}
          </span>
        </div>
      </div>

      {currentTime > 0 && (
        <button
          type="button"
          onClick={() => {
            if (audioRef.current) {
              audioRef.current.currentTime = 0;
              setCurrentTime(0);
            }
          }}
          title="Restart voice memo"
          className="text-nous-subtle hover:text-nous-text transition-colors p-1"
        >
          <RotateCcw size={11} />
        </button>
      )}
    </div>
  );
};
