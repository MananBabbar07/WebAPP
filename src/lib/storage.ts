import type { AppSettings, CheckInEntry, FocusSession, SoundLevels, TaskItem } from '../types';
import { DEFAULT_SOUND_LEVELS } from './audio';

const KEYS = {
  settings: 'focusroom.settings.v1',
  tasks: 'focusroom.tasks.v1',
  sessions: 'focusroom.sessions.v1',
  checkins: 'focusroom.checkins.v1',
  sounds: 'focusroom.sounds.v1',
  intention: 'focusroom.intention.v1',
};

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
  return { ...DEFAULT_SETTINGS, ...loadJson<Partial<AppSettings>>(KEYS.settings, {}) };
}

export function saveSettings(settings: AppSettings) {
  saveJson(KEYS.settings, settings);
}

export function loadTasks(): TaskItem[] {
  return loadJson<TaskItem[]>(KEYS.tasks, [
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
  ]);
}

export function saveTasks(tasks: TaskItem[]) {
  saveJson(KEYS.tasks, tasks);
}

export function loadSessions(): FocusSession[] {
  return loadJson<FocusSession[]>(KEYS.sessions, []);
}

export function saveSessions(sessions: FocusSession[]) {
  saveJson(KEYS.sessions, sessions);
}

export function loadCheckIns(): CheckInEntry[] {
  return loadJson<CheckInEntry[]>(KEYS.checkins, []);
}

export function saveCheckIns(checkins: CheckInEntry[]) {
  saveJson(KEYS.checkins, checkins.slice(0, 40));
}

export function loadSoundLevels(): SoundLevels {
  return { ...DEFAULT_SOUND_LEVELS, ...loadJson<Partial<SoundLevels>>(KEYS.sounds, {}) };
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
    // ignore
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
  const words = ['amber', 'cedar', 'ember', 'linen', 'mist', 'pine', 'quiet', 'river', 'sage', 'still'];
  const word = words[Math.floor(Math.random() * words.length)];
  const num = Math.floor(100 + Math.random() * 899);
  return `${word}-${num}`;
}

