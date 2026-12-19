import { BarChart3, Clock, Download, Flame, Sparkles, Trophy, X } from 'lucide-react';
import { calculateStreak, getMinutesByDate, todayKey } from '../lib/storage';
import type { FocusSession } from '../types';

interface StatsModalProps {
  open: boolean;
  onClose: () => void;
  sessions: FocusSession[];
  dailyGoalMinutes: number;
  onAskInsights: () => void;
}

export function StatsModal({
  open,
  onClose,
  sessions,
  dailyGoalMinutes,
  onAskInsights,
}: StatsModalProps) {
  if (!open) return null;

  const byDate = getMinutesByDate(sessions);
  const today = todayKey();
  const todayMinutes = byDate.get(today) ?? 0;
  const totalMinutes = sessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const streak = calculateStreak(sessions);
  const goalPct = Math.min(100, Math.round((todayMinutes / Math.max(1, dailyGoalMinutes)) * 100));

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(sessions, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `focusroom-sessions-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Last 7 days bar chart
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = todayKey(d);
    return {
      key,
      label: d.toLocaleDateString(undefined, { weekday: 'short' }),
      minutes: byDate.get(key) ?? 0,
    };
  });
  const maxDayMin = Math.max(60, ...last7.map((d) => d.minutes));

  // Last 12 weeks (84 days) heatmap
  const heatmapDays = Array.from({ length: 84 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (83 - i));
    const key = todayKey(d);
    const mins = byDate.get(key) ?? 0;
    return { key, mins };
  });

  const heatColor = (mins: number) => {
    if (mins === 0) return 'bg-stone-200/70 dark:bg-white/[0.06]';
    if (mins < 30) return 'bg-amber-300/70 dark:bg-amber-500/30';
    if (mins < 60) return 'bg-amber-400 dark:bg-amber-500/55';
    if (mins < 120) return 'bg-amber-500 dark:bg-amber-500/80';
    return 'bg-orange-500 dark:bg-amber-400';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Focus Stats and Streaks"
        className="relative w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-3xl bg-[#faf8f4] dark:bg-[#101318] border border-stone-200 dark:border-white/[0.08] shadow-2xl p-6 animate-fade-up"
      >
        <div className="flex items-center justify-between mb-6 gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-stone-900 dark:text-white">Focus Stats & Streaks</h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">Stored locally in your browser</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {sessions.length > 0 && (
              <button
                type="button"
                onClick={handleExport}
                aria-label="Export focus sessions as JSON"
                title="Export JSON backup"
                className="p-2 rounded-xl border border-stone-200 dark:border-white/10 text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-white/10 transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onAskInsights();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI Insights
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close stats"
              className="p-2 rounded-xl text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-white/10 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="p-4 rounded-2xl bg-white dark:bg-white/[0.03] border border-stone-200/70 dark:border-white/[0.06]">
            <Clock className="w-4 h-4 text-amber-500 mb-2" />
            <div className="text-2xl font-semibold font-mono text-stone-900 dark:text-white">
              {todayMinutes}m
            </div>
            <div className="text-[11px] text-stone-500 dark:text-stone-400">Today ({goalPct}% goal)</div>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-white/[0.03] border border-stone-200/70 dark:border-white/[0.06]">
            <Flame className="w-4 h-4 text-orange-500 mb-2" />
            <div className="text-2xl font-semibold font-mono text-stone-900 dark:text-white">
              {streak}d
            </div>
            <div className="text-[11px] text-stone-500 dark:text-stone-400">Current streak</div>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-white/[0.03] border border-stone-200/70 dark:border-white/[0.06]">
            <Trophy className="w-4 h-4 text-emerald-500 mb-2" />
            <div className="text-2xl font-semibold font-mono text-stone-900 dark:text-white">
              {sessions.length}
            </div>
            <div className="text-[11px] text-stone-500 dark:text-stone-400">Total sessions</div>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-white/[0.03] border border-stone-200/70 dark:border-white/[0.06]">
            <BarChart3 className="w-4 h-4 text-sky-400 mb-2" />
            <div className="text-2xl font-semibold font-mono text-stone-900 dark:text-white">
              {(totalMinutes / 60).toFixed(1)}h
            </div>
            <div className="text-[11px] text-stone-500 dark:text-stone-400">All-time focus</div>
          </div>
        </div>

        {/* 7-Day Bar Chart */}
        <div className="p-4 rounded-2xl bg-white dark:bg-white/[0.03] border border-stone-200/70 dark:border-white/[0.06] mb-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Last 7 Days
            </h3>
            <span className="text-xs text-stone-500 dark:text-stone-400">
              Daily goal: {dailyGoalMinutes}m
            </span>
          </div>
          <div className="grid grid-cols-7 gap-2 h-32">
            {last7.map((d) => {
              const heightPct = d.minutes > 0 ? Math.max(10, Math.round((d.minutes / maxDayMin) * 100)) : 4;
              return (
                <div key={d.key} className="flex flex-col items-center gap-1.5 h-full">
                  <span className="text-[10px] font-mono text-stone-400 dark:text-stone-500 h-3.5">
                    {d.minutes > 0 ? `${d.minutes}m` : ''}
                  </span>
                  <div className="flex-1 w-full flex items-end justify-center">
                    <div
                      className={`w-full max-w-9 rounded-t-lg transition-all ${
                        d.minutes > 0
                          ? 'bg-amber-500 dark:bg-amber-400'
                          : 'bg-stone-200/70 dark:bg-white/[0.06]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                      aria-label={`${d.label}: ${d.minutes} minutes`}
                    />
                  </div>
                  <span className="text-[11px] text-stone-500 dark:text-stone-400">{d.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 12-Week Heatmap */}
        <div className="p-4 rounded-2xl bg-white dark:bg-white/[0.03] border border-stone-200/70 dark:border-white/[0.06] mb-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              12-Week Focus Heatmap
            </h3>
            <div className="flex items-center gap-1 text-[10px] text-stone-400">
              <span>Less</span>
              <span className="w-2.5 h-2.5 rounded-xs bg-stone-200/70 dark:bg-white/[0.06]" />
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-300/70 dark:bg-amber-500/30" />
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 dark:bg-amber-500/80" />
              <span className="w-2.5 h-2.5 rounded-xs bg-orange-500 dark:bg-amber-400" />
              <span>More</span>
            </div>
          </div>
          <div className="grid grid-flow-col grid-rows-7 gap-1.5 overflow-x-auto pb-1">
            {heatmapDays.map((day) => (
              <div
                key={day.key}
                title={`${day.key}: ${day.mins} min`}
                aria-label={`${day.key}: ${day.mins} minutes`}
                className={`w-3.5 h-3.5 rounded-[4px] ${heatColor(day.mins)}`}
              />
            ))}
          </div>
        </div>

        {/* Recent Sessions */}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-2">
            Recent Sessions
          </h3>
          {sessions.length === 0 ? (
            <p className="text-xs text-stone-400 dark:text-stone-500 py-4 text-center">
              Complete your first focus timer to start building your streak.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {sessions.slice(0, 12).map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white dark:bg-white/[0.03] border border-stone-200/60 dark:border-white/[0.05] text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-stone-800 dark:text-stone-100 truncate">
                      {s.taskTitle || 'Deep focus session'}
                    </div>
                    <div className="text-[11px] text-stone-400">
                      {s.date} · #{s.roomCode}
                    </div>
                  </div>
                  <span className="font-mono font-semibold text-amber-600 dark:text-amber-300 shrink-0">
                    +{s.durationMinutes}m
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}