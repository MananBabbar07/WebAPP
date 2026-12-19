import { Maximize2, Pause, Play, RotateCcw, SkipForward, Sparkles } from 'lucide-react';
import type { TimerMode, TimerPreset } from '../types';

export const TIMER_PRESETS: TimerPreset[] = [
  { id: 'classic', label: '25 / 5', focus: 25, shortBreak: 5, longBreak: 15 },
  { id: 'deep', label: '50 / 10', focus: 50, shortBreak: 10, longBreak: 20 },
  { id: 'ultra', label: '90 / 20', focus: 90, shortBreak: 20, longBreak: 30 },
];

interface TimerCardProps {
  mode: TimerMode;
  secondsLeft: number;
  totalSeconds: number;
  isRunning: boolean;
  completedTodayCount: number;
  intention: string;
  focusMinutes: number;
  onModeChange: (mode: TimerMode) => void;
  onToggleRun: () => void;
  onReset: () => void;
  onSkip: () => void;
  onSelectPreset: (preset: TimerPreset) => void;
  onEnterZen: () => void;
  onOpenCoach: () => void;
  zenMode?: boolean;
}

const MODE_LABELS: Record<TimerMode, string> = {
  focus: 'Focus Session',
  shortBreak: 'Short Break',
  longBreak: 'Long Break',
};

function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function TimerCard({
  mode,
  secondsLeft,
  totalSeconds,
  isRunning,
  completedTodayCount,
  intention,
  focusMinutes,
  onModeChange,
  onToggleRun,
  onReset,
  onSkip,
  onSelectPreset,
  onEnterZen,
  onOpenCoach,
  zenMode = false,
}: TimerCardProps) {
  const progress = totalSeconds > 0 ? Math.min(1, Math.max(0, 1 - secondsLeft / totalSeconds)) : 0;
  const radius = zenMode ? 156 : 126;
  const size = zenMode ? 356 : 292;
  const stroke = zenMode ? 7 : 6;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const isFocus = mode === 'focus';
  const cycleCount = completedTodayCount === 0 ? 0 : ((completedTodayCount - 1) % 4) + 1;
  const accentStroke = isFocus ? '#f59e0b' : mode === 'shortBreak' ? '#34d399' : '#60a5fa';
  const glowColor = isFocus
    ? 'bg-amber-500/15 dark:bg-amber-500/12'
    : mode === 'shortBreak'
      ? 'bg-emerald-500/15 dark:bg-emerald-500/12'
      : 'bg-sky-500/15 dark:bg-sky-500/12';

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border border-stone-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] backdrop-blur-xl shadow-sm transition-all ${
        zenMode ? 'p-8 md:p-12 max-w-xl w-full mx-auto' : 'p-6 md:p-8'
      }`}
    >
      {/* Subtle breathing ambient glow */}
      <div
        className={`pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full blur-3xl transition-opacity duration-700 ${glowColor} ${
          isRunning ? 'animate-gentle-breathe opacity-100' : 'opacity-40'
        }`}
      />

      {/* Mode Switcher */}
      <div className="relative flex flex-wrap items-center justify-between gap-3 mb-6">
        <div
          className="inline-flex items-center p-1 rounded-full bg-stone-100 dark:bg-white/[0.05] border border-stone-200/70 dark:border-white/[0.06]"
          role="group"
          aria-label="Timer mode"
        >
          {(['focus', 'shortBreak', 'longBreak'] as TimerMode[]).map((m) => {
            const active = mode === m;
            return (
              <button
                key={m}
                type="button"
                aria-pressed={active}
                onClick={() => onModeChange(m)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-white/12 text-stone-900 dark:text-white shadow-sm'
                    : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
                }`}
              >
                {m === 'focus' ? 'Focus' : m === 'shortBreak' ? 'Short Break' : 'Long Break'}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {!zenMode && (
            <button
              type="button"
              onClick={onOpenCoach}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 transition cursor-pointer"
              title="Ask Groq Focus Coach (A)"
              aria-label="Open Groq Focus Coach"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Coach
            </button>
          )}
          <button
            type="button"
            onClick={onEnterZen}
            className="p-2 rounded-full text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10 transition cursor-pointer"
            title={zenMode ? 'Exit Zen Mode (Z / Esc)' : 'Enter Zen Mode (Z)'}
            aria-label={zenMode ? 'Exit Zen Mode' : 'Enter Zen Mode'}
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Timer Ring */}
      <div className="relative flex flex-col items-center justify-center my-2">
        <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
          <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth={stroke}
              className="text-stone-200/80 dark:text-white/[0.07]"
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={accentStroke}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 0.6s linear, stroke 0.3s ease' }}
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
            <span className="text-[11px] uppercase tracking-[0.2em] font-medium text-stone-500 dark:text-stone-400 mb-2">
              {MODE_LABELS[mode]}
            </span>
            <span
              className={`font-mono-timer font-semibold tracking-tight text-stone-900 dark:text-white select-none ${
                zenMode ? 'text-7xl md:text-8xl' : 'text-6xl md:text-[68px]'
              }`}
              aria-live="off"
            >
              {formatTime(secondsLeft)}
            </span>
            <div className="mt-3 flex items-center gap-1.5">
              {[0, 1, 2, 3].map((dot) => (
                <span
                  key={dot}
                  className={`w-1.5 h-1.5 rounded-full transition-colors ${
                    dot < cycleCount ? 'bg-amber-500' : 'bg-stone-300 dark:bg-white/15'
                  }`}
                />
              ))}
              <span className="ml-1.5 text-xs text-stone-500 dark:text-stone-400">
                {completedTodayCount} today
              </span>
            </div>
          </div>
        </div>

        {/* Active Intention */}
        <div className="mt-3 text-center max-w-md">
          {intention ? (
            <p className="text-sm text-stone-600 dark:text-stone-300 line-clamp-2">
              <span className="text-stone-400 dark:text-stone-500 mr-1.5">Intention:</span>
              <span className="font-medium text-stone-900 dark:text-stone-100">{intention}</span>
            </p>
          ) : (
            <p className="text-xs text-stone-400 dark:text-stone-500">
              Set your sprint intention below to lock in.
            </p>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="relative mt-6 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={onReset}
          className="p-3 rounded-full border border-stone-200 dark:border-white/10 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 transition cursor-pointer"
          title="Reset Timer (R)"
          aria-label="Reset timer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleRun}
          className={`inline-flex items-center gap-2.5 px-8 py-3.5 rounded-full font-semibold text-sm shadow-lg transition active:scale-[0.98] cursor-pointer ${
            isFocus
              ? 'bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-amber-500/20'
              : mode === 'shortBreak'
                ? 'bg-emerald-500 hover:bg-emerald-400 text-stone-950 shadow-emerald-500/20'
                : 'bg-sky-500 hover:bg-sky-400 text-stone-950 shadow-sky-500/20'
          }`}
        >
          {isRunning ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
          {isRunning ? 'Pause' : isFocus ? 'Start Focus' : 'Start Break'}
        </button>

        <button
          type="button"
          onClick={onSkip}
          className="p-3 rounded-full border border-stone-200 dark:border-white/10 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 transition cursor-pointer"
          title="Skip to next phase"
          aria-label="Skip phase"
        >
          <SkipForward className="w-4 h-4" />
        </button>
      </div>

      {/* Presets & Keyboard hints */}
      {!zenMode && (
        <div className="relative mt-6 pt-5 border-t border-stone-200/70 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" role="group" aria-label="Timer presets">
            {TIMER_PRESETS.map((preset) => {
              const selected = focusMinutes === preset.focus;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelectPreset(preset)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                    selected
                      ? 'bg-stone-900 text-white dark:bg-white/15 dark:text-white'
                      : 'text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          <div className="hidden sm:flex items-center gap-2 text-[11px] text-stone-400 dark:text-stone-500">
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-white/[0.06] border border-stone-200 dark:border-white/10 font-mono text-[10px]">
                Space
              </kbd>
              start
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-white/[0.06] border border-stone-200 dark:border-white/10 font-mono text-[10px]">
                R
              </kbd>
              reset
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-white/[0.06] border border-stone-200 dark:border-white/10 font-mono text-[10px]">
                M
              </kbd>
              mute
            </span>
          </div>
        </div>
      )}
    </div>
  );
}