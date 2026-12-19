import { Eye, EyeOff, KeyRound, Settings, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AppSettings } from '../types';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  hasServerKey: boolean;
  onUpdate: (next: AppSettings) => void;
}

const GROQ_MODELS = [
  { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile (Recommended)' },
  { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant (Fastest)' },
  { id: 'qwen/qwen3-32b', label: 'Qwen 3 32B' },
];

export function SettingsModal({
  open,
  onClose,
  settings,
  hasServerKey,
  onUpdate,
}: SettingsModalProps) {
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    if (!open) {
      setShowKey(false);
    }
  }, [open]);

  if (!open) return null;

  const setField = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    onUpdate({ ...settings, [key]: value });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Workspace Settings"
        className="relative w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-3xl bg-[#faf8f4] dark:bg-[#101318] border border-stone-200 dark:border-white/[0.08] shadow-2xl p-6 animate-fade-up"
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-stone-900 dark:text-white">Workspace Settings</h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">Timer, room & Groq AI agent</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-xl text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-5">
          {/* Groq Agent Section */}
          <section className="p-4 rounded-2xl bg-white dark:bg-white/[0.03] border border-stone-200/70 dark:border-white/[0.06] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-white">
                <KeyRound className="w-4 h-4 text-amber-500" />
                Groq API Agent
              </div>
              <span
                className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                  hasServerKey || settings.groqApiKey.trim()
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                }`}
              >
                {hasServerKey
                  ? 'Server .env active'
                  : settings.groqApiKey.trim()
                    ? 'Browser key set'
                    : 'Not configured'}
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-300">
                  Groq API Key {hasServerKey ? '(optional override)' : '(saved only in this browser)'}
                </label>
                {settings.groqApiKey && (
                  <button
                    type="button"
                    onClick={() => setField('groqApiKey', '')}
                    className="text-[11px] text-stone-400 hover:text-red-500 dark:hover:text-red-400 transition cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={settings.groqApiKey}
                  onChange={(e) => setField('groqApiKey', e.target.value)}
                  placeholder="gsk_..."
                  autoComplete="off"
                  className="w-full pr-10 px-3 py-2 rounded-xl text-sm font-mono bg-stone-50 dark:bg-white/[0.04] border border-stone-200 dark:border-white/[0.09] focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:hover:text-white cursor-pointer"
                  aria-label="Toggle key visibility"
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-stone-400 dark:text-stone-500 mt-1">
                Tip: For team/local security, set <code className="font-mono">GROQ_API_KEY</code> in{' '}
                <code className="font-mono">.env</code> and restart <code className="font-mono">npm run dev</code>.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                Model
              </label>
              <select
                value={settings.groqModel}
                onChange={(e) => setField('groqModel', e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-stone-50 dark:bg-white/[0.04] border border-stone-200 dark:border-white/[0.09] cursor-pointer"
              >
                {GROQ_MODELS.map((m) => (
                  <option key={m.id} value={m.id} className="dark:bg-stone-900">
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </section>

          {/* Timer Durations */}
          <section className="p-4 rounded-2xl bg-white dark:bg-white/[0.03] border border-stone-200/70 dark:border-white/[0.06] space-y-3">
            <h3 className="text-sm font-semibold text-stone-900 dark:text-white">Timer & Goals</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { key: 'focusMinutes' as const, label: 'Focus (m)', min: 5, max: 120 },
                { key: 'shortBreakMinutes' as const, label: 'Short (m)', min: 1, max: 30 },
                { key: 'longBreakMinutes' as const, label: 'Long (m)', min: 5, max: 60 },
                { key: 'dailyGoalMinutes' as const, label: 'Goal (m)', min: 15, max: 600 },
              ].map((item) => (
                <div key={item.key}>
                  <label className="block text-[11px] text-stone-500 dark:text-stone-400 mb-1">
                    {item.label}
                  </label>
                  <input
                    type="number"
                    min={item.min}
                    max={item.max}
                    value={settings[item.key]}
                    onChange={(e) =>
                      setField(
                        item.key,
                        Math.max(item.min, Math.min(item.max, Number(e.target.value) || item.min))
                      )
                    }
                    className="w-full px-2.5 py-2 rounded-xl text-sm font-mono bg-stone-50 dark:bg-white/[0.04] border border-stone-200 dark:border-white/[0.09]"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Profile & Preferences */}
          <section className="p-4 rounded-2xl bg-white dark:bg-white/[0.03] border border-stone-200/70 dark:border-white/[0.06] space-y-3">
            <h3 className="text-sm font-semibold text-stone-900 dark:text-white">Preferences</h3>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                Display Name in Room
              </label>
              <input
                type="text"
                value={settings.displayName}
                onChange={(e) => setField('displayName', e.target.value.slice(0, 24))}
                placeholder="Your name"
                className="w-full px-3 py-2 rounded-xl text-sm bg-stone-50 dark:bg-white/[0.04] border border-stone-200 dark:border-white/[0.09]"
              />
            </div>

            <div className="space-y-2.5 pt-1">
              {[
                {
                  key: 'chimeEnabled' as const,
                  label: 'Completion chime',
                  desc: 'Play a gentle bell when a focus or break ends',
                },
                {
                  key: 'ambientPresence' as const,
                  label: 'Ambient co-workers',
                  desc: 'Show calm sample peers alongside synced tabs',
                },
                {
                  key: 'notificationsEnabled' as const,
                  label: 'Browser notifications',
                  desc: 'Notify when a phase completes while tab is hidden',
                },
              ].map((toggle) => (
                <label
                  key={toggle.key}
                  className="flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-medium text-stone-800 dark:text-stone-200">
                      {toggle.label}
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-stone-400">
                      {toggle.desc}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings[toggle.key]}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      if (toggle.key === 'notificationsEnabled' && checked && 'Notification' in window) {
                        if (Notification.permission === 'denied') {
                          setField('notificationsEnabled', false);
                          return;
                        }
                        if (Notification.permission === 'default') {
                          void Notification.requestPermission().then((perm) => {
                            if (perm !== 'granted') {
                              setField('notificationsEnabled', false);
                            }
                          });
                        }
                      }
                      setField(toggle.key, checked);
                    }}
                    className="w-4 h-4 accent-amber-500 cursor-pointer"
                  />
                </label>
              ))}
            </div>
          </section>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-sm font-semibold transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}