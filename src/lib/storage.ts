import type { AppSettings, CheckInEntry, FocusSession, SoundLevels, TaskItem } from '../types';
import { DEFAULT_SOUND_LEVELS } from './audio';

const KEYS = {
  settings: 'focusroom.settings.v1',
  tasks: 'focusroom.tasks.v1',
  sessions: 'focusroom.sessions.v1',
  checkins: 'focusroom.checkins.v1',
  sounds: 'focusroom.sounds.v1',
  intention: 'focusroom.intention.v1',
} as const;

const ROOM_WORDS = [
  'amber',
  'cedar',
  'ember',
  'linen',
  'mist',
  'pine',
  'quiet',
  'river',
  'sage',
  'still',
] as const;

const DEFAULT_TASKS: TaskItem[] = [
  {
    id: 'welcome-1',
    title: 'Pick your single focus intention for this sprint',
    completed: false,
    estimatedPomos: 1,
    completedPomos: 0,
    createdAt: Date.now(),
  },
  {
    id: 'welcome-2',
    title: 'Try the Groq Coach to break down a bigger goal',
    completed: false,
    estimatedPomos: 1,
    completedPomos: 0,
    createdAt: Date.now(),
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  displayName: 'You',
  notificationsEnabled: false,
  ambientPresence: true,
  chimeEnabled: true,
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  dailyGoalMinutes: 120,
  groqApiKey: '',
  groqModel: 'llama-3.3-70b-versatile',
};

export function todayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadSettings(): AppSettings {
  const saved = loadJson<unknown>(KEYS.settings, {});
  const partial = saved && typeof saved === 'object' && !Array.isArray(saved)
    ? (saved as Partial<AppSettings>)
    : {};
  return { ...DEFAULT_SETTINGS, ...partial };
}

export function saveSettings(settings: AppSettings) {
  saveJson(KEYS.settings, settings);
}

export function loadTasks(): TaskItem[] {
  const saved = loadJson<unknown>(KEYS.tasks, DEFAULT_TASKS);
  return Array.isArray(saved) ? (saved as TaskItem[]) : DEFAULT_TASKS;
}

export function saveTasks(tasks: TaskItem[]) {
  saveJson(KEYS.tasks, tasks);
}

export function loadSessions(): FocusSession[] {
  const saved = loadJson<unknown>(KEYS.sessions, []);
  return Array.isArray(saved) ? (saved as FocusSession[]) : [];
}

export function saveSessions(sessions: FocusSession[]) {
  saveJson(KEYS.sessions, sessions);
}

export function loadCheckIns(): CheckInEntry[] {
  const saved = loadJson<unknown>(KEYS.checkins, []);
  return Array.isArray(saved) ? (saved as CheckInEntry[]) : [];
}

export function saveCheckIns(checkins: CheckInEntry[]) {
  saveJson(KEYS.checkins, checkins.slice(0, 40));
}

export function loadSoundLevels(): SoundLevels {
  const saved = loadJson<unknown>(KEYS.sounds, {});
  const partial = saved && typeof saved === 'object' && !Array.isArray(saved)
    ? (saved as Partial<SoundLevels>)
    : {};
  return { ...DEFAULT_SOUND_LEVELS, ...partial };
}

export function saveSoundLevels(levels: SoundLevels) {
  saveJson(KEYS.sounds, levels);
}

export function loadIntention(): string {
  try {
    return localStorage.getItem(KEYS.intention) ?? '';
  } catch {
    return '';
  }
}

export function saveIntention(intention: string) {
  try {
    localStorage.setItem(KEYS.intention, intention);
  } catch {
    // Ignore storage quota issues
  }
}

export function calculateStreak(sessions: FocusSession[]): number {
  if (sessions.length === 0) return 0;
  const days = new Set(sessions.map((s) => s.date));
  let streak = 0;
  const cursor = new Date();

  // If no session completed today yet, allow streak from yesterday
  if (!days.has(todayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (days.has(todayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function getMinutesByDate(sessions: FocusSession[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const s of sessions) {
    map.set(s.date, (map.get(s.date) ?? 0) + s.durationMinutes);
  }
  return map;
}

export function generateRoomCode(): string {
  const word = ROOM_WORDS[Math.floor(Math.random() * ROOM_WORDS.length)];
  const num = Math.floor(100 + Math.random() * 900);
  return `${word}-${num}`;
}