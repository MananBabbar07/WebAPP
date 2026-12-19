import type {
  AgentAction,
  AgentMessage,
  AgentResponsePayload,
  FocusSession,
  TaskItem,
  TimerMode,
} from '../types';
import { calculateStreak, todayKey } from './storage';

const DEFAULT_MODEL = 'llama-3.3-70b-versatile';
const REQUEST_TIMEOUT_MS = 30_000;

export interface AgentContextSnapshot {
  mode: TimerMode;
  isRunning: boolean;
  secondsLeft: number;
  focusMinutes: number;
  intention: string;
  tasks: TaskItem[];
  sessions: FocusSession[];
  roomCode: string;
  dailyGoalMinutes: number;
}

export interface AgentStatus {
  hasServerKey: boolean;
  defaultModel: string;
}

export async function fetchAgentStatus(): Promise<AgentStatus> {
  try {
    const res = await fetch('/api/agent/status', {
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) return { hasServerKey: false, defaultModel: DEFAULT_MODEL };
    return (await res.json()) as AgentStatus;
  } catch {
    return { hasServerKey: false, defaultModel: DEFAULT_MODEL };
  }
}

function buildSystemPrompt(ctx: AgentContextSnapshot): string {
  const today = todayKey();
  const todayMinutes = ctx.sessions
    .filter((s) => s.date === today)
    .reduce((sum, s) => sum + s.durationMinutes, 0);
  const streak = calculateStreak(ctx.sessions);
  const openTasks = ctx.tasks
    .filter((t) => !t.completed)
    .slice(0, 8)
    .map((t) => `- ${t.title} (${t.completedPomos}/${t.estimatedPomos} pomos)`)
    .join('\n');

  const recentSessions = ctx.sessions
    .slice(0, 6)
    .map((s) => `- ${s.date}: ${s.durationMinutes}m on "${s.taskTitle || 'Untitled'}"`)
    .join('\n');

  return `You are FocusCoach, the calm, crisp AI focus agent inside FocusRoom (an ambient co-working & Pomodoro web app).

Current workspace state:
- Room: ${ctx.roomCode}
- Timer mode: ${ctx.mode} (${ctx.isRunning ? 'running' : 'paused'}, ${Math.ceil(ctx.secondsLeft / 60)}m left, default focus ${ctx.focusMinutes}m)
- Current pinned intention: ${ctx.intention || 'None set'}
- Today's focus: ${todayMinutes} min / ${ctx.dailyGoalMinutes} min goal
- Current streak: ${streak} day(s), Total sessions logged: ${ctx.sessions.length}
- Open tasks:
${openTasks || '(none)'}
- Recent completed sessions:
${recentSessions || '(none yet)'}

Your job:
1. Give concise, practical, encouraging guidance (2-5 short sentences max, or crisp bullet points when helpful).
2. Whenever helpful, attach 1-3 executable UI actions in the "actions" array so the user can apply your suggestions with one click.

Respond ONLY with a valid JSON object matching this schema:
{
  "reply": "string — your concise coaching message in plain text/light markdown",
  "actions": [
    // optional array of action objects chosen from:
    { "type": "add_tasks", "tasks": [{ "title": "short concrete task", "estimatedPomos": 1 }] },
    { "type": "set_intention", "intention": "single clear intention for this sprint" },
    { "type": "set_timer", "mode": "focus" | "shortBreak" | "longBreak", "focusMinutes": 25, "shortBreakMinutes": 5, "longBreakMinutes": 15, "autoStart": false },
    { "type": "set_sound_preset", "presetId": "deep-work" | "rainy-cafe" | "night-study" | "silent" },
    { "type": "start_timer" }
  ]
}

Rules:
- Keep tasks concrete, action-verb led, and sized to 1-3 pomodoros each.
- Only include "actions" when they genuinely help the user right now.
- Do not wrap the JSON in markdown fences.`;
}

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

function sanitizeActions(raw: unknown): AgentAction[] {
  if (!Array.isArray(raw)) return [];
  const valid: AgentAction[] = [];

  for (const item of raw) {
    if (valid.length >= 4) break;
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;

    if (obj.type === 'add_tasks' && Array.isArray(obj.tasks)) {
      const tasks = obj.tasks
        .filter(
          (t): t is { title: string; estimatedPomos?: number } =>
            Boolean(t && typeof t === 'object' && typeof (t as { title?: unknown }).title === 'string')
        )
        .map((t) => ({
          title: t.title.trim().slice(0, 120),
          estimatedPomos: Math.max(1, Math.min(6, Math.round(Number(t.estimatedPomos) || 1))),
        }))
        .filter((t) => t.title.length > 0)
        .slice(0, 6);

      if (tasks.length > 0) valid.push({ type: 'add_tasks', tasks });
    } else if (obj.type === 'set_intention' && typeof obj.intention === 'string' && obj.intention.trim()) {
      valid.push({ type: 'set_intention', intention: obj.intention.trim().slice(0, 140) });
    } else if (obj.type === 'set_timer' && (obj.mode === 'focus' || obj.mode === 'shortBreak' || obj.mode === 'longBreak')) {
      valid.push({
        type: 'set_timer',
        mode: obj.mode,
        focusMinutes: typeof obj.focusMinutes === 'number' ? Math.max(5, Math.min(120, Math.round(obj.focusMinutes))) : undefined,
        shortBreakMinutes: typeof obj.shortBreakMinutes === 'number' ? Math.max(1, Math.min(30, Math.round(obj.shortBreakMinutes))) : undefined,
        longBreakMinutes: typeof obj.longBreakMinutes === 'number' ? Math.max(5, Math.min(60, Math.round(obj.longBreakMinutes))) : undefined,
        autoStart: Boolean(obj.autoStart),
      });
    } else if (
      obj.type === 'set_sound_preset' &&
      (obj.presetId === 'deep-work' ||
        obj.presetId === 'rainy-cafe' ||
        obj.presetId === 'night-study' ||
        obj.presetId === 'silent')
    ) {
      valid.push({ type: 'set_sound_preset', presetId: obj.presetId });
    } else if (obj.type === 'start_timer') {
      valid.push({ type: 'start_timer' });
    }
  }

  return valid;
}

export async function runGroqAgent(params: {
  history: AgentMessage[];
  userPrompt: string;
  context: AgentContextSnapshot;
  model: string;
  apiKey?: string;
}): Promise<AgentResponsePayload> {
  const messages = [
    { role: 'system', content: buildSystemPrompt(params.context) },
    ...params.history.slice(-8).map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: params.userPrompt },
  ];

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (params.apiKey?.trim()) {
    headers['x-groq-api-key'] = params.apiKey.trim();
  }

  let res: Response;
  try {
    res = await fetch('/api/agent', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: params.model || DEFAULT_MODEL,
        messages,
        temperature: 0.55,
        max_tokens: 900,
        response_format: { type: 'json_object' },
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'TimeoutError') {
      throw new Error('Coach took too long to respond. Please try again.');
    }
    throw err;
  }

  const data = (await res.json().catch(() => ({}))) as {
    error?: { message?: string } | string;
    choices?: Array<{ message?: { content?: string } }>;
  };

  if (!res.ok) {
    const errMsg =
      typeof data.error === 'string'
        ? data.error
        : data.error?.message || `Groq API request failed (${res.status})`;
    throw new Error(errMsg);
  }

  const rawContent = data.choices?.[0]?.message?.content?.trim() || '';
  if (!rawContent) {
    throw new Error('The agent returned an empty response.');
  }

  const cleaned = stripCodeFences(rawContent);
  try {
    const parsed = JSON.parse(cleaned) as { reply?: unknown; actions?: unknown };
    const reply =
      typeof parsed.reply === 'string' && parsed.reply.trim()
        ? parsed.reply.trim()
        : cleaned;
    return {
      reply,
      actions: sanitizeActions(parsed.actions),
    };
  } catch {
    return { reply: rawContent, actions: [] };
  }
}