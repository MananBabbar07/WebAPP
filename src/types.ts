export type TimerMode = 'focus' | 'shortBreak' | 'longBreak';

export type SoundChannelId = 'rain' | 'brown' | 'fireplace' | 'cafe' | 'lofi';

export type SoundLevels = Record<SoundChannelId, number>;

export interface TimerPreset {
  id: string;
  label: string;
  focus: number;
  shortBreak: number;
  longBreak: number;
}

export interface TaskItem {
  id: string;
  title: string;
  completed: boolean;
  estimatedPomos: number;
  completedPomos: number;
  createdAt: number;
}

export interface CheckInEntry {
  id: string;
  author: string;
  text: string;
  type: 'start' | 'done' | 'join';
  timestamp: number;
  isSelf?: boolean;
}

export interface FocusSession {
  id: string;
  date: string; // YYYY-MM-DD
  completedAt: number;
  durationMinutes: number;
  taskTitle: string;
  roomCode: string;
}

export interface RoomPeer {
  id: string;
  name: string;
  avatar: string;
  status: 'focusing' | 'break' | 'idle';
  intention: string;
  isSelf?: boolean;
  isAmbient?: boolean;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  displayName: string;
  notificationsEnabled: boolean;
  ambientPresence: boolean;
  chimeEnabled: boolean;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  dailyGoalMinutes: number;
  groqApiKey: string;
  groqModel: string;
}

export type AgentAction =
  | {
      type: 'add_tasks';
      tasks: Array<{ title: string; estimatedPomos?: number }>;
    }
  | {
      type: 'set_intention';
      intention: string;
    }
  | {
      type: 'set_timer';
      mode: TimerMode;
      focusMinutes?: number;
      shortBreakMinutes?: number;
      longBreakMinutes?: number;
      autoStart?: boolean;
    }
  | {
      type: 'set_sound_preset';
      presetId: 'deep-work' | 'rainy-cafe' | 'night-study' | 'silent';
    }
  | {
      type: 'start_timer';
    };

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  actions?: AgentAction[];
  timestamp: number;
  appliedActionKeys?: string[];
}

export interface AgentResponsePayload {
  reply: string;
  actions?: AgentAction[];
}

export interface RoomSyncMessage {
  roomCode: string;
  senderId: string;
  senderName: string;
  kind: 'timer' | 'checkin' | 'presence' | 'request_presence';
  payload?: unknown;
}

