import { CloudRain, Coffee, Flame, Music2, Volume2, VolumeX, Waves } from 'lucide-react';
import { SOUND_PRESETS } from '../lib/audio';
import type { SoundChannelId, SoundLevels } from '../types';

interface SoundMixerProps {
  levels: SoundLevels;
  muted: boolean;
  onChangeLevel: (id: SoundChannelId, value: number) => void;
  onApplyPreset: (presetId: 'deep-work' | 'rainy-cafe' | 'night-study' | 'silent') => void;
  onToggleMute: () => void;
}

const CHANNELS: Array<{
  id: SoundChannelId;
  label: string;
  icon: typeof CloudRain;
  color: string;
}> = [
  { id: 'rain', label: 'Rain', icon: CloudRain, color: 'text-sky-500' },
  { id: 'brown', label: 'Brown Noise', icon: Waves, color: 'text-amber-500' },
  { id: 'fireplace', label: 'Fireplace', icon: Flame, color: 'text-orange-500' },
  { id: 'cafe', label: 'Café Hum', icon: Coffee, color: 'text-emerald-500' },
  { id: 'lofi', label: 'Lo-Fi Drone', icon: Music2, color: 'text-violet-400' },
];

export function SoundMixer({
  levels,
  muted,
  onChangeLevel,
  onApplyPreset,
  onToggleMute,
}: SoundMixerProps) {
  const activeCount = Object.values(levels).filter((v) => v > 0.01).length;

  return (
    <div className="rounded-3xl border border-stone-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] backdrop-blur-xl p-5 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-sm font-semibold text-stone-900 dark:text-white flex items-center gap-2">
            Ambient Soundscape
            {activeCount > 0 && !muted && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-500/15 text-amber-700 dark:text-amber-300">
                {activeCount} on
              </span>
            )}
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Synthesized live in browser · works offline
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute ambient sound' : 'Mute ambient sound'}
          aria-pressed={muted}
          className={`p-2 rounded-xl border transition cursor-pointer ${
            muted
              ? 'bg-red-500/10 border-red-500/30 text-red-500'
              : 'border-stone-200 dark:border-white/10 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10'
          }`}
          title={muted ? 'Unmute (M)' : 'Mute (M)'}
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Presets */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mb-5">
        {SOUND_PRESETS.map((preset) => {
          const matches = (Object.keys(preset.levels) as SoundChannelId[]).every(
            (k) => Math.abs((levels[k] ?? 0) - preset.levels[k]) < 0.02
          );
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyPreset(preset.id)}
              aria-pressed={matches}
              className={`px-2.5 py-2 rounded-xl text-xs font-medium transition border text-left cursor-pointer ${
                matches
                  ? 'bg-amber-500/15 border-amber-500/35 text-amber-800 dark:text-amber-200'
                  : 'border-stone-200/70 dark:border-white/[0.06] bg-stone-50/70 dark:bg-white/[0.02] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/[0.06]'
              }`}
              title={preset.description}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Channels */}
      <div className="space-y-3.5">
        {CHANNELS.map(({ id, label, icon: Icon, color }) => {
          const val = levels[id] ?? 0;
          const pct = Math.round(val * 100);
          const displayPct = muted ? 0 : pct;
          const isActive = val > 0.02 && !muted;

          return (
            <div key={id} className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onChangeLevel(id, val > 0.02 ? 0 : 0.45)}
                aria-label={`${val > 0.02 ? 'Mute' : 'Enable'} ${label}`}
                aria-pressed={isActive}
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition cursor-pointer ${
                  isActive
                    ? 'bg-stone-900/5 dark:bg-white/10 ' + color
                    : 'bg-stone-100 dark:bg-white/[0.04] text-stone-400 dark:text-stone-500 hover:text-stone-600 dark:hover:text-stone-300'
                }`}
                title={`Toggle ${label}`}
              >
                <Icon className="w-4 h-4" />
              </button>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-stone-700 dark:text-stone-200">{label}</span>
                  <span className="text-[11px] font-mono text-stone-400 dark:text-stone-500 w-8 text-right">
                    {muted ? '0%' : `${pct}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={val}
                  onChange={(e) => onChangeLevel(id, parseFloat(e.target.value))}
                  className="mixer-slider w-full"
                  style={{
                    background: `linear-gradient(to right, #f59e0b ${displayPct}%, rgba(120,113,108,0.22) ${displayPct}%)`,
                  }}
                  aria-label={`${label} volume`}
                  aria-valuetext={muted ? 'Muted' : `${pct}%`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}