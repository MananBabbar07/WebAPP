import {
  BarChart3,
  Flame,
  Moon,
  Settings,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AgentPanel } from './components/AgentPanel';
import { RoomBar } from './components/RoomBar';
import { SettingsModal } from './components/SettingsModal';
import { SoundMixer } from './components/SoundMixer';
import { StatsModal } from './components/StatsModal';
import { TaskPanel } from './components/TaskPanel';
import { TimerCard } from './components/TimerCard';
import { ambientAudio, SOUND_PRESETS } from './lib/audio';
import { fetchAgentStatus, runGroqAgent } from './lib/groqAgent';
import {
  calculateStreak,
  generateRoomCode,
  loadCheckIns,
  loadIntention,
  loadSessions,
  loadSettings,
  loadSoundLevels,
  loadTasks,
  saveCheckIns,
  saveIntention,
  saveSessions,
  saveSettings,
  saveSoundLevels,
  saveTasks,
  todayKey,
} from './lib/storage';
import type {
  AgentAction,
  AgentMessage,
  AppSettings,
  CheckInEntry,
  FocusSession,
  RoomPeer,
  RoomSyncMessage,
  SoundChannelId,
  SoundLevels,
  TaskItem,
  TimerMode,
  TimerPreset,
} from './types';

const AMBIENT_PEERS: RoomPeer[] = [
  { id: 'amb-maya', name: 'Maya', avatar: 'M', status: 'focusing', intention: 'Deep reading & notes', isAmbient: true },
  { id: 'amb-liam', name: 'Liam', avatar: 'L', status: 'focusing', intention: 'API refactor sprint', isAmbient: true },
  { id: 'amb-noa', name: 'Noa', avatar: 'N', status: 'break', intention: 'Coffee break', isAmbient: true },
];

function getInitialRoomCode(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('room')?.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '');
    return fromUrl || 'quiet-desk';
  } catch {
    return 'quiet-desk';
  }
}

function durationForMode(mode: TimerMode, settings: AppSettings): number {
  if (mode === 'focus') return settings.focusMinutes * 60;
  if (mode === 'shortBreak') return settings.shortBreakMinutes * 60;
  return settings.longBreakMinutes * 60;
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [tasks, setTasks] = useState<TaskItem[]>(() => loadTasks());
  const [sessions, setSessions] = useState<FocusSession[]>(() => loadSessions());
  const [checkIns, setCheckIns] = useState<CheckInEntry[]>(() => loadCheckIns());
  const [soundLevels, setSoundLevels] = useState<SoundLevels>(() => loadSoundLevels());
  const [muted, setMuted] = useState(false);
  const [intention, setIntention] = useState<string>(() => loadIntention());
  const [roomCode, setRoomCode] = useState<string>(() => getInitialRoomCode());

  // Timer state
  const [mode, setMode] = useState<TimerMode>('focus');
  const [secondsLeft, setSecondsLeft] = useState<number>(() => durationForMode('focus', settings));
  const [isRunning, setIsRunning] = useState(false);

  // Panels & modals
  const [zenMode, setZenMode] = useState(false);
  const [agentOpen, setAgentOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Groq Agent state
  const [hasServerKey, setHasServerKey] = useState(false);
  const [agentMessages, setAgentMessages] = useState<AgentMessage[]>([]);
  const [agentLoading, setAgentLoading] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  // Real cross-tab peers
  const clientIdRef = useRef<string>(`tab-${Math.random().toString(36).slice(2, 9)}`);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const [remotePeers, setRemotePeers] = useState>(new Map());

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => {
      setToast(null);
      toastTimer.current = null;
    }, 2600);
  }, []);

  // Cleanup toast timer & audio context on unmount
  useEffect(() => {
    return () => {
      if (toastTimer.current !== null) {
        window.clearTimeout(toastTimer.current);
      }
      ambientAudio.dispose();
    };
  }, []);

  // Apply theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [settings.theme]);

  // Persistence effects
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveTasks(tasks), [tasks]);
  useEffect(() => saveSessions(sessions), [sessions]);
  useEffect(() => saveCheckIns(checkIns), [checkIns]);
  useEffect(() => saveSoundLevels(soundLevels), [soundLevels]);
  useEffect(() => saveIntention(intention), [intention]);

  // Audio sync
  useEffect(() => {
    ambientAudio.syncLevels(soundLevels, muted);
  }, [soundLevels, muted]);

  // Check Groq server key status on mount
  useEffect(() => {
    void fetchAgentStatus().then((status) => {
      setHasServerKey(status.hasServerKey);
    });
  }, []);

  // Update URL when room changes
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('room', roomCode);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  }, [roomCode]);

  const broadcast = useCallback(
    (kind: RoomSyncMessage['kind'], payload?: unknown) => {
      if (!channelRef.current) return;
      const msg: RoomSyncMessage = {
        roomCode,
        senderId: clientIdRef.current,
        senderName: settings.displayName || 'You',
        kind,
        payload,
      };
      channelRef.current.postMessage(msg);
    },
    [roomCode, settings.displayName]
  );

  // Real cross-tab BroadcastChannel sync
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('focusroom-sync-v1');
    channelRef.current = ch;
    setRemotePeers(new Map());

    ch.onmessage = (event: MessageEvent<RoomSyncMessage>) => {
      const msg = event.data;
      if (!msg || msg.roomCode !== roomCode || msg.senderId === clientIdRef.current) return;

      if (msg.kind === 'checkin' && msg.payload) {
        const entry = msg.payload as CheckInEntry;
        setCheckIns((prev) => [entry, ...prev].slice(0, 40));
      } else if (msg.kind === 'presence' && msg.payload) {
        const peer = msg.payload as RoomPeer;
        setRemotePeers((prev) => {
          const next = new Map(prev);
          next.set(msg.senderId, { ...peer, isSelf: false, isAmbient: false });
          return next;
        });
      } else if (msg.kind === 'timer' && msg.payload) {
        const t = msg.payload as { mode: TimerMode; secondsLeft: number; isRunning: boolean };
        setMode(t.mode);
        setSecondsLeft(t.secondsLeft);
        setIsRunning(t.isRunning);
      } else if (msg.kind === 'request_presence') {
        ch.postMessage({
          roomCode,
          senderId: clientIdRef.current,
          senderName: settings.displayName || 'You',
          kind: 'presence',
          payload: {
            id: clientIdRef.current,
            name: settings.displayName || 'Guest',
            avatar: (settings.displayName || 'Y').slice(0, 1).toUpperCase(),
            status: isRunning ? (mode === 'focus' ? 'focusing' : 'break') : 'idle',
            intention,
          },
        } satisfies RoomSyncMessage);
      }
    };

    ch.postMessage({
      roomCode,
      senderId: clientIdRef.current,
      senderName: settings.displayName || 'You',
      kind: 'request_presence',
    } satisfies RoomSyncMessage);

    return () => {
      ch.close();
      channelRef.current = null;
    };
  }, [roomCode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Broadcast presence updates
  useEffect(() => {
    broadcast('presence', {
      id: clientIdRef.current,
      name: settings.displayName || 'You',
      avatar: (settings.displayName || 'Y').slice(0, 1).toUpperCase(),
      status: isRunning ? (mode === 'focus' ? 'focusing' : 'break') : 'idle',
      intention,
    } satisfies RoomPeer);
  }, [broadcast, isRunning, mode, intention, settings.displayName]);

  const addCheckIn = useCallback(
    (text: string, type: CheckInEntry['type']) => {
      const entry: CheckInEntry = {
        id: `ci-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        author: settings.displayName || 'You',
        text,
        type,
        timestamp: Date.now(),
        isSelf: true,
      };
      setCheckIns((prev) => [entry, ...prev].slice(0, 40));
      broadcast('checkin', entry);
    },
    [settings.displayName, broadcast]
  );

  // Handle phase completion
  const handlePhaseComplete = useCallback(
    (completedMode: TimerMode) => {
      if (settings.chimeEnabled) {
        ambientAudio.playChime(completedMode === 'focus' ? 'focusEnd' : 'breakEnd');
      }

      if (
        settings.notificationsEnabled &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted' &&
        document.hidden
      ) {
        new Notification('FocusRoom', {
          body:
            completedMode === 'focus'
              ? 'Focus session complete! Time for a short break.'
              : 'Break is over — ready for your next sprint?',
        });
      }

      if (completedMode === 'focus') {
        const newSession: FocusSession = {
          id: `s-${Date.now()}`,
          date: todayKey(),
          completedAt: Date.now(),
          durationMinutes: settings.focusMinutes,
          taskTitle: intention.trim() || 'Focus session',
          roomCode,
        };
        setSessions((prev) => [newSession, ...prev]);

        // Increment completed pomodoros if intention matches a queued task
        if (intention.trim()) {
          setTasks((prev) =>
            prev.map((t) =>
              t.title.trim().toLowerCase() === intention.trim().toLowerCase()
                ? { ...t, completedPomos: t.completedPomos + 1 }
                : t
            )
          );
        }

        addCheckIn(
          `Completed ${settings.focusMinutes}m on "${intention.trim() || 'focus sprint'}"`,
          'done'
        );
        showToast(`+${settings.focusMinutes}m logged! Take a breather.`);

        const nextMode: TimerMode = 'shortBreak';
        const nextSec = durationForMode(nextMode, settings);
        setMode(nextMode);
        setSecondsLeft(nextSec);
        setIsRunning(false);
      } else {
        showToast('Break complete — ready to focus again.');
        const nextMode: TimerMode = 'focus';
        const nextSec = durationForMode(nextMode, settings);
        setMode(nextMode);
        setSecondsLeft(nextSec);
        setIsRunning(false);
      }
    },
    [settings, intention, roomCode, addCheckIn, showToast]
  );

  // Countdown tick
  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.setTimeout(() => handlePhaseComplete(mode), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, mode, handlePhaseComplete]);

  // Dynamic document title
  useEffect(() => {
    if (!isRunning) {
      document.title = 'FocusRoom — Ambient Co-Working & AI Focus Coach';
      return;
    }
    const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
    const ss = String(secondsLeft % 60).padStart(2, '0');
    const label = mode === 'focus' ? 'Focus' : 'Break';
    document.title = `${mm}:${ss} · ${label} · FocusRoom`;
  }, [secondsLeft, isRunning, mode]);

  // Timer handlers
  const handleModeChange = useCallback(
    (nextMode: TimerMode) => {
      const nextSec = durationForMode(nextMode, settings);
      setMode(nextMode);
      setSecondsLeft(nextSec);
      setIsRunning(false);
      broadcast('timer', { mode: nextMode, secondsLeft: nextSec, isRunning: false });
    },
    [settings, broadcast]
  );

  const handleToggleRun = useCallback(() => {
    setIsRunning((prev) => {
      const next = !prev;
      if (next && mode === 'focus' && secondsLeft === durationForMode('focus', settings) && intention.trim()) {
        addCheckIn(`Started ${settings.focusMinutes}m on "${intention.trim()}"`, 'start');
      }
      broadcast('timer', { mode, secondsLeft, isRunning: next });
      return next;
    });
  }, [mode, secondsLeft, settings, intention, addCheckIn, broadcast]);

  const handleReset = useCallback(() => {
    const resetSec = durationForMode(mode, settings);
    setIsRunning(false);
    setSecondsLeft(resetSec);
    broadcast('timer', { mode, secondsLeft: resetSec, isRunning: false });
  }, [mode, settings, broadcast]);

  const handleSkip = useCallback(() => {
    const nextMode: TimerMode = mode === 'focus' ? 'shortBreak' : 'focus';
    handleModeChange(nextMode);
  }, [mode, handleModeChange]);

  const handleSelectPreset = useCallback(
    (preset: TimerPreset) => {
      const nextSettings: AppSettings = {
        ...settings,
        focusMinutes: preset.focus,
        shortBreakMinutes: preset.shortBreak,
        longBreakMinutes: preset.longBreak,
      };
      setSettings(nextSettings);
      const nextSec = durationForMode(mode, nextSettings);
      setSecondsLeft(nextSec);
      setIsRunning(false);
      showToast(`Preset set: ${preset.label}`);
    },
    [settings, mode, showToast]
  );

  // Sound handlers
  const handleChangeSoundLevel = useCallback((id: SoundChannelId, value: number) => {
    setMuted(false);
    setSoundLevels((prev) => ({ ...prev, [id]: value }));
  }, []);

  const handleApplySoundPreset = useCallback(
    (presetId: 'deep-work' | 'rainy-cafe' | 'night-study' | 'silent') => {
      const preset = SOUND_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setMuted(false);
      setSoundLevels({ ...preset.levels });
      showToast(`Soundscape: ${preset.label}`);
    },
    [showToast]
  );

  // Task handlers
  const handleAddTask = useCallback((title: string, estimatedPomos = 1) => {
    const task: TaskItem = {
      id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      completed: false,
      estimatedPomos,
      completedPomos: 0,
      createdAt: Date.now(),
    };
    setTasks((prev) => [task, ...prev]);
  }, []);

  const handleToggleTask = useCallback(
    (id: string) => {
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t;
          const completed = !t.completed;
          if (completed) {
            addCheckIn(`Finished task: "${t.title}"`, 'done');
          }
          return { ...t, completed };
        })
      );
    },
    [addCheckIn]
  );

  const handleDeleteTask = useCallback((id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handlePinTask = useCallback(
    (task: TaskItem) => {
      setIntention(task.title);
      showToast(`Pinned: ${task.title}`);
    },
    [showToast]
  );

  // Groq Agent handlers
  const handleSendToAgent = useCallback(
    async (prompt: string) => {
      const userMsg: AgentMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: prompt,
        timestamp: Date.now(),
      };
      setAgentMessages((prev) => [...prev, userMsg]);
      setAgentError(null);
      setAgentLoading(true);

      try {
        const result = await runGroqAgent({
          history: agentMessages,
          userPrompt: prompt,
          model: settings.groqModel,
          apiKey: settings.groqApiKey,
          context: {
            mode,
            isRunning,
            secondsLeft,
            focusMinutes: settings.focusMinutes,
            intention,
            tasks,
            sessions,
            roomCode,
            dailyGoalMinutes: settings.dailyGoalMinutes,
          },
        });

        const assistantMsg: AgentMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: result.reply,
          actions: result.actions,
          timestamp: Date.now(),
          appliedActionKeys: [],
        };
        setAgentMessages((prev) => [...prev, assistantMsg]);
      } catch (err) {
        setAgentError(err instanceof Error ? err.message : 'Unable to reach Groq API.');
      } finally {
        setAgentLoading(false);
      }
    },
    [agentMessages, settings, mode, isRunning, secondsLeft, intention, tasks, sessions, roomCode]
  );

  const handleApplyAgentAction = useCallback(
    (messageId: string, actionKey: string, action: AgentAction) => {
      if (action.type === 'add_tasks') {
        const newTasks: TaskItem[] = action.tasks.map((t, idx) => ({
          id: `t-ai-${Date.now()}-${idx}`,
          title: t.title,
          completed: false,
          estimatedPomos: t.estimatedPomos ?? 1,
          completedPomos: 0,
          createdAt: Date.now() + idx,
        }));
        setTasks((prev) => [...newTasks, ...prev]);
        showToast(`Added ${newTasks.length} task(s) from Coach`);
      } else if (action.type === 'set_intention') {
        setIntention(action.intention);
        showToast('Intention updated');
      } else if (action.type === 'set_timer') {
        const nextSettings: AppSettings = {
          ...settings,
          focusMinutes: action.focusMinutes ?? settings.focusMinutes,
          shortBreakMinutes: action.shortBreakMinutes ?? settings.shortBreakMinutes,
          longBreakMinutes: action.longBreakMinutes ?? settings.longBreakMinutes,
        };
        setSettings(nextSettings);
        const nextSec = durationForMode(action.mode, nextSettings);
        setMode(action.mode);
        setSecondsLeft(nextSec);
        setIsRunning(Boolean(action.autoStart));
        showToast(`Timer updated (${nextSettings.focusMinutes}m focus)`);
      } else if (action.type === 'set_sound_preset') {
        handleApplySoundPreset(action.presetId);
      } else if (action.type === 'start_timer') {
        setIsRunning(true);
        showToast('Timer started');
      }

      setAgentMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, appliedActionKeys: [...(m.appliedActionKeys ?? []), actionKey] }
            : m
        )
      );
    },
    [settings, handleApplySoundPreset, showToast]
  );

  const handleBreakdownWithAgent = useCallback(
    (goal: string) => {
      setAgentOpen(true);
      void handleSendToAgent(
        `Break down this goal into 3-5 concrete 1-2 pomodoro subtasks, suggest the best intention and soundscape: "${goal}"`
      );
    },
    [handleSendToAgent]
  );

  // Room helpers
  const handleCopyInvite = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomCode);
    void navigator.clipboard?.writeText(url.toString());
    showToast('Room invite link copied!');
  }, [roomCode, showToast]);

  const handleNewRoom = useCallback(() => {
    const code = generateRoomCode();
    setRoomCode(code);
    showToast(`Joined #${code}`);
  }, [showToast]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        setZenMode(false);
        setAgentOpen(false);
        setStatsOpen(false);
        setSettingsOpen(false);
        return;
      }

      if (inInput || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleToggleRun();
      } else if (e.key.toLowerCase() === 'r') {
        handleReset();
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((m) => !m);
      } else if (e.key.toLowerCase() === 'z') {
        setZenMode((z) => !z);
      } else if (e.key.toLowerCase() === 'a') {
        setAgentOpen((a) => !a);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleToggleRun, handleReset]);

  // Derived metrics
  const today = todayKey();
  const completedTodayCount = useMemo(
    () => sessions.filter((s) => s.date === today).length,
    [sessions, today]
  );
  const todayMinutes = useMemo(
    () => sessions.filter((s) => s.date === today).reduce((sum, s) => sum + s.durationMinutes, 0),
    [sessions, today]
  );
  const streak = useMemo(() => calculateStreak(sessions), [sessions]);
  const totalSeconds = durationForMode(mode, settings);
  const hasKeyConfigured = hasServerKey || Boolean(settings.groqApiKey.trim());

  const selfPeer: RoomPeer = {
    id: clientIdRef.current,
    name: settings.displayName || 'You',
    avatar: (settings.displayName || 'Y').slice(0, 1).toUpperCase(),
    status: isRunning ? (mode === 'focus' ? 'focusing' : 'break') : 'idle',
    intention,
    isSelf: true,
  };

  const peers: RoomPeer[] = [
    selfPeer,
    ...Array.from(remotePeers.values()),
    ...(settings.ambientPresence ? AMBIENT_PEERS : []),
  ];

  // Zen Mode full view
  if (zenMode) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-[#f6f4ef] dark:bg-[#080a0d] transition-colors">
        <TimerCard
          mode={mode}
          secondsLeft={secondsLeft}
          totalSeconds={totalSeconds}
          isRunning={isRunning}
          completedTodayCount={completedTodayCount}
          intention={intention}
          focusMinutes={settings.focusMinutes}
          onModeChange={handleModeChange}
          onToggleRun={handleToggleRun}
          onReset={handleReset}
          onSkip={handleSkip}
          onSelectPreset={handleSelectPreset}
          onEnterZen={() => setZenMode(false)}
          onOpenCoach={() => {
            setZenMode(false);
            setAgentOpen(true);
          }}
          zenMode
        />
        <p className="mt-6 text-xs text-stone-400 dark:text-stone-500">
          Press <kbd className="px-1.5 py-0.5 rounded bg-stone-200/70 dark:bg-white/10 font-mono">Esc</kbd> or{' '}
          <kbd className="px-1.5 py-0.5 rounded bg-stone-200/70 dark:bg-white/10 font-mono">Z</kbd> to exit Zen Mode
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative overflow-x-hidden">
      {/* Subtle atmospheric background gradients */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-32 w-[520px] h-[520px] rounded-full bg-amber-500/[0.06] dark:bg-amber-500/[0.05] blur-3xl" />
        <div className="absolute bottom-0 right-0 w-[480px] h-[480px] rounded-full bg-emerald-500/[0.05] dark:bg-sky-500/[0.04] blur-3xl" />
      </div>

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
        {/* Top Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-stone-950 flex items-center justify-center shadow-lg shadow-amber-500/20">
              <div className="w-4 h-4 rounded-full border-[2.5px] border-stone-950" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-stone-900 dark:text-white leading-none">
                FocusRoom
              </h1>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Ambient co-working · Groq AI Coach
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStatsOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium bg-white/80 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/[0.08] hover:border-amber-500/30 transition cursor-pointer"
              title="Open Focus Stats"
            >
              <Flame className="w-3.5 h-3.5 text-orange-500" />
              <span className="font-mono">{streak}d</span>
              <span className="text-stone-300 dark:text-white/15">|</span>
              <span className="font-mono text-stone-600 dark:text-stone-300">{todayMinutes}m</span>
            </button>

            <button
              type="button"
              onClick={() => setAgentOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-sm transition cursor-pointer"
              title="Open Groq AI Focus Coach (A)"
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI Coach
            </button>

            <button
              type="button"
              onClick={() => setStatsOpen(true)}
              className="sm:hidden p-2 rounded-xl bg-white/80 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/[0.08] text-stone-600 dark:text-stone-300 cursor-pointer"
              aria-label="Stats"
            >
              <BarChart3 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() =>
                setSettings((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }))
              }
              className="p-2 rounded-xl bg-white/80 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/[0.08] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 transition cursor-pointer"
              title="Toggle theme"
              aria-label="Toggle theme"
            >
              {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="p-2 rounded-xl bg-white/80 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/[0.08] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 transition cursor-pointer"
              title="Settings"
              aria-label="Open settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Room Bar */}
        <div className="mb-5">
          <RoomBar
            roomCode={roomCode}
            peers={peers}
            ambientPresence={settings.ambientPresence}
            onChangeRoom={(code) => {
              setRoomCode(code);
              showToast(`Joined #${code}`);
            }}
            onNewRoom={handleNewRoom}
            onCopyInvite={handleCopyInvite}
          />
        </div>

        {/* Main Workspace Grid */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className="lg:col-span-7 space-y-5">
            <TimerCard
              mode={mode}
              secondsLeft={secondsLeft}
              totalSeconds={totalSeconds}
              isRunning={isRunning}
              completedTodayCount={completedTodayCount}
              intention={intention}
              focusMinutes={settings.focusMinutes}
              onModeChange={handleModeChange}
              onToggleRun={handleToggleRun}
              onReset={handleReset}
              onSkip={handleSkip}
              onSelectPreset={handleSelectPreset}
              onEnterZen={() => setZenMode(true)}
              onOpenCoach={() => setAgentOpen(true)}
            />
          </section>

          <section className="lg:col-span-5 space-y-5">
            <TaskPanel
              intention={intention}
              tasks={tasks}
              checkIns={checkIns}
              onSetIntention={setIntention}
              onAddTask={handleAddTask}
              onToggleTask={handleToggleTask}
              onDeleteTask={handleDeleteTask}
              onPinTask={handlePinTask}
              onBreakdownWithAgent={handleBreakdownWithAgent}
              onPostCheckIn={addCheckIn}
            />

            <SoundMixer
              levels={soundLevels}
              muted={muted}
              onChangeLevel={handleChangeSoundLevel}
              onApplyPreset={handleApplySoundPreset}
              onToggleMute={() => setMuted((m) => !m)}
            />
          </section>
        </main>
      </div>

      {/* Drawers & Modals */}
      <AgentPanel
        open={agentOpen}
        onClose={() => setAgentOpen(false)}
        messages={agentMessages}
        loading={agentLoading}
        error={agentError}
        hasKeyConfigured={hasKeyConfigured}
        modelLabel={settings.groqModel}
        onSend={(p) => void handleSendToAgent(p)}
        onApplyAction={handleApplyAgentAction}
        onClearChat={() => {
          setAgentMessages([]);
          setAgentError(null);
        }}
        onOpenSettings={() => {
          setAgentOpen(false);
          setSettingsOpen(true);
        }}
      />

      <StatsModal
        open={statsOpen}
        onClose={() => setStatsOpen(false)}
        sessions={sessions}
        dailyGoalMinutes={settings.dailyGoalMinutes}
        onAskInsights={() => {
          setAgentOpen(true);
          void handleSendToAgent(
            'Analyze my focus history, today’s progress, and streak. Give me one concrete tip and suggest a timer preset.'
          );
        }}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        hasServerKey={hasServerKey}
        onUpdate={(next) => {
          setSettings(next);
          if (!isRunning) {
            setSecondsLeft(durationForMode(mode, next));
          }
        }}
      />

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-stone-900 dark:bg-white text-white dark:text-stone-950 text-xs font-medium shadow-xl animate-fade-up pointer-events-none"
        >
          {toast}
        </div>
      )}
    </div>
  );
}