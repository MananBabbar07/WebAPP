import {
  ArrowRight,
  Bot,
  Check,
  ListPlus,
  Play,
  Send,
  Settings,
  Sparkles,
  Target,
  Trash2,
  Volume2,
  X,
  Clock,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AgentAction, AgentMessage } from '../types';

interface AgentPanelProps {
  open: boolean;
  onClose: () => void;
  messages: AgentMessage[];
  loading: boolean;
  error: string | null;
  hasKeyConfigured: boolean;
  modelLabel: string;
  onSend: (prompt: string) => void;
  onApplyAction: (messageId: string, actionKey: string, action: AgentAction) => void;
  onClearChat: () => void;
  onOpenSettings: () => void;
}

const QUICK_PROMPTS = [
  { label: 'Plan my next 2 hours', prompt: 'Plan a realistic focused 2-hour sprint based on my current queue and set the best timer and soundscape.' },
  { label: "I'm stuck / distracted", prompt: "I'm feeling distracted and stuck starting. Give me a crisp 60-second reset and a tiny first step." },
  { label: 'Break down my intention', prompt: 'Break down my current sprint intention into concrete 1-2 pomodoro subtasks I can add to my queue.' },
  { label: 'Analyze my stats', prompt: 'Review my recent focus sessions, today’s progress, and streak. Give me one actionable tip to improve consistency.' },
];

function describeAction(action: AgentAction): { label: string; icon: typeof ListPlus } {
  switch (action.type) {
    case 'add_tasks':
      return {
        label: `Add ${action.tasks.length} task${action.tasks.length === 1 ? '' : 's'} to queue`,
        icon: ListPlus,
      };
    case 'set_intention':
      return {
        label: `Pin intention: "${action.intention.slice(0, 34)}${action.intention.length > 34 ? '…' : ''}"`,
        icon: Target,
      };
    case 'set_timer':
      return {
        label: `Set ${action.focusMinutes ?? 25}m ${action.mode === 'focus' ? 'focus' : 'break'}${action.autoStart ? ' & start' : ''}`,
        icon: Clock,
      };
    case 'set_sound_preset':
      return {
        label: `Soundscape: ${action.presetId.replace('-', ' ')}`,
        icon: Volume2,
      };
    case 'start_timer':
      return { label: 'Start timer now', icon: Play };
  }
}

export function AgentPanel({
  open,
  onClose,
  messages,
  loading,
  error,
  hasKeyConfigured,
  modelLabel,
  onSend,
  onApplyAction,
  onClearChat,
  onOpenSettings,
}: AgentPanelProps) {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    onSend(trimmed);
    setInput('');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-xs" onClick={onClose} />

      <aside className="relative w-full max-w-md h-full bg-[#faf8f4] dark:bg-[#101318] border-l border-stone-200 dark:border-white/[0.08] shadow-2xl flex flex-col animate-fade-up">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200/80 dark:border-white/[0.07] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-stone-950 flex items-center justify-center shadow-sm shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-stone-900 dark:text-white">FocusCoach AI</h2>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-stone-200/80 dark:bg-white/[0.07] text-stone-600 dark:text-stone-300">
                  Groq
                </span>
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                {hasKeyConfigured ? modelLabel : 'API key required · click Settings'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearChat}
                className="p-2 rounded-xl text-stone-400 hover:text-stone-800 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-white/10 transition cursor-pointer"
                title="Clear conversation"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSettings}
              className="p-2 rounded-xl text-stone-400 hover:text-stone-800 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-white/10 transition cursor-pointer"
              title="Groq API Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-stone-400 hover:text-stone-800 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-white/10 transition cursor-pointer"
              aria-label="Close coach"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Missing Key Banner */}
        {!hasKeyConfigured && (
          <div className="mx-4 mt-4 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start justify-between gap-3">
            <div className="text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
              <strong className="font-semibold">Connect Groq to activate the agent.</strong> Add{' '}
              <code className="px-1 py-0.5 rounded bg-amber-500/15 font-mono text-[11px]">
                GROQ_API_KEY
              </code>{' '}
              in <code className="font-mono text-[11px]">.env</code> or paste it in Settings.
            </div>
            <button
              type="button"
              onClick={onOpenSettings}
              className="shrink-0 px-2.5 py-1.5 rounded-lg bg-amber-500 text-stone-950 text-[11px] font-semibold hover:bg-amber-400 transition cursor-pointer"
            >
              Configure
            </button>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {messages.length === 0 && (
            <div className="pt-4">
              <div className="p-4 rounded-2xl bg-stone-100/80 dark:bg-white/[0.03] border border-stone-200/70 dark:border-white/[0.06] mb-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-stone-800 dark:text-stone-100 mb-1.5">
                  <Bot className="w-4 h-4 text-amber-500" />
                  Your AI co-working agent
                </div>
                <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                  Powered by Groq for ultra-fast coaching. I can break goals into Pomodoro tasks,
                  pick your timer & soundscape, unblock procrastination, and analyze your streak.
                </p>
              </div>

              <div className="text-[11px] uppercase tracking-wider text-stone-400 dark:text-stone-500 mb-2 px-1">
                Quick actions
              </div>
              <div className="grid gap-2">
                {QUICK_PROMPTS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    disabled={loading}
                    onClick={() => onSend(item.prompt)}
                    className="group flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-left text-xs font-medium bg-white dark:bg-white/[0.035] border border-stone-200/80 dark:border-white/[0.07] hover:border-amber-500/40 hover:bg-amber-500/5 transition cursor-pointer disabled:opacity-50"
                  >
                    <span className="text-stone-700 dark:text-stone-200">{item.label}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-amber-500 transition-transform group-hover:translate-x-0.5" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-amber-500 text-stone-950 font-medium rounded-br-md'
                    : 'bg-white dark:bg-white/[0.05] border border-stone-200/80 dark:border-white/[0.07] text-stone-800 dark:text-stone-100 rounded-bl-md'
                }`}
              >
                {msg.content}
              </div>

              {/* Agent Executable Action Chips */}
              {msg.actions && msg.actions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5 max-w-[95%]">
                  {msg.actions.map((action, idx) => {
                    const actionKey = `${idx}-${action.type}`;
                    const applied = msg.appliedActionKeys?.includes(actionKey);
                    const { label, icon: Icon } = describeAction(action);
                    return (
                      <button
                        key={actionKey}
                        type="button"
                        disabled={applied}
                        onClick={() => onApplyAction(msg.id, actionKey, action)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-medium border transition cursor-pointer ${
                          applied
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 cursor-default'
                            : 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30 text-amber-800 dark:text-amber-200'
                        }`}
                      >
                        {applied ? <Check className="w-3 h-3" /> : <Icon className="w-3 h-3" />}
                        {applied ? `Applied · ${label}` : label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/[0.06] w-fit text-xs text-stone-500 dark:text-stone-400">
              <span className="flex gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-bounce [animation-delay:-0.2s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-bounce [animation-delay:-0.1s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-bounce" />
              </span>
              Thinking with Groq...
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-stone-200/80 dark:border-white/[0.07] bg-white/60 dark:bg-black/20"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Coach to plan, unblock, or tune your room..."
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl text-sm bg-white dark:bg-white/[0.05] border border-stone-200 dark:border-white/[0.09] focus:outline-none focus:ring-2 focus:ring-amber-500/40 placeholder:text-stone-400 dark:placeholder:text-stone-500"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="p-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-stone-950 transition cursor-pointer"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}

