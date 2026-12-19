import { Check, Pin, Plus, Sparkles, Target, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { CheckInEntry, TaskItem } from '../types';

interface TaskPanelProps {
  intention: string;
  tasks: TaskItem[];
  checkIns: CheckInEntry[];
  onSetIntention: (value: string) => void;
  onAddTask: (title: string, estimatedPomos?: number) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onPinTask: (task: TaskItem) => void;
  onBreakdownWithAgent: (goal: string) => void;
  onPostCheckIn: (text: string, type: 'start' | 'done') => void;
}

export function TaskPanel({
  intention,
  tasks,
  checkIns,
  onSetIntention,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onPinTask,
  onBreakdownWithAgent,
  onPostCheckIn,
}: TaskPanelProps) {
  const [tab, setTab] = useState<'tasks' | 'feed'>('tasks');
  const [newTask, setNewTask] = useState('');
  const [draftPomos, setDraftPomos] = useState(1);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTask.trim();
    if (!trimmed) return;
    onAddTask(trimmed, draftPomos);
    setNewTask('');
    setDraftPomos(1);
  };

  const openTasks = tasks.filter((t) => !t.completed);
  const doneTasks = tasks.filter((t) => t.completed);

  return (
    <div className="rounded-3xl border border-stone-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] backdrop-blur-xl p-5 shadow-sm flex flex-col">
      {/* Pinned Intention Input */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-1.5">
          <label
            htmlFor="sprint-intention"
            className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 flex items-center gap-1.5"
          >
            <Target className="w-3.5 h-3.5 text-amber-500" />
            Current Sprint Intention
          </label>
          {intention.trim() && (
            <button
              type="button"
              onClick={() => onPostCheckIn(intention.trim(), 'start')}
              className="text-[11px] font-medium text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
            >
              Share check-in
            </button>
          )}
        </div>
        <input
          id="sprint-intention"
          type="text"
          value={intention}
          onChange={(e) => onSetIntention(e.target.value)}
          placeholder="What single thing matters this sprint?"
          className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-stone-50 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/[0.08] focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500/60 placeholder:text-stone-400 dark:placeholder:text-stone-500 transition"
        />
      </div>

      {/* Tabs */}
      <div className="flex items-center justify-between border-b border-stone-200/70 dark:border-white/[0.06] mb-3.5 pb-2">
        <div className="flex items-center gap-1" role="tablist" aria-label="Task panel views">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'tasks'}
            onClick={() => setTab('tasks')}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
              tab === 'tasks'
                ? 'bg-stone-900 text-white dark:bg-white/12 dark:text-white'
                : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            Queue ({openTasks.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'feed'}
            onClick={() => setTab('feed')}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
              tab === 'feed'
                ? 'bg-stone-900 text-white dark:bg-white/12 dark:text-white'
                : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            Check-Ins ({checkIns.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            onBreakdownWithAgent(
              newTask.trim() || intention.trim() || 'Plan a focused 2-hour work session'
            )
          }
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 transition cursor-pointer"
          title="Break down with Groq AI Agent"
        >
          <Sparkles className="w-3 h-3" />
          AI Plan
        </button>
      </div>

      {tab === 'tasks' ? (
        <>
          <form onSubmit={handleSubmit} className="flex items-center gap-2 mb-3">
            <input
              type="text"
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              placeholder="Add a task..."
              aria-label="New task title"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl text-sm bg-stone-50 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/[0.08] focus:outline-none focus:ring-2 focus:ring-amber-500/40 placeholder:text-stone-400 dark:placeholder:text-stone-500"
            />
            <select
              value={draftPomos}
              onChange={(e) => setDraftPomos(Number(e.target.value))}
              className="px-2 py-2 rounded-xl text-xs bg-stone-50 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/[0.08] text-stone-700 dark:text-stone-200 cursor-pointer"
              title="Estimated pomodoros"
              aria-label="Estimated pomodoros"
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n} className="dark:bg-stone-900">
                  {n}p
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!newTask.trim()}
              className="p-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-stone-950 transition cursor-pointer"
              aria-label="Add task"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>

          <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
            {tasks.length === 0 && (
              <p className="text-xs text-stone-400 dark:text-stone-500 text-center py-6">
                No tasks queued yet. Add one above or ask the Groq Coach.
              </p>
            )}

            {openTasks.map((task) => {
              const isPinned = intention.trim() === task.title.trim();
              return (
                <div
                  key={task.id}
                  className={`group flex items-center gap-2.5 px-3 py-2 rounded-xl border transition ${
                    isPinned
                      ? 'bg-amber-500/10 border-amber-500/30'
                      : 'bg-stone-50/70 dark:bg-white/[0.025] border-stone-200/60 dark:border-white/[0.05] hover:border-stone-300 dark:hover:border-white/12'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    className="w-4 h-4 rounded-full border border-stone-300 dark:border-white/25 hover:border-amber-500 flex items-center justify-center shrink-0 transition cursor-pointer"
                    aria-label={`Complete task: ${task.title}`}
                  />
                  <span className="flex-1 text-sm text-stone-800 dark:text-stone-100 truncate">
                    {task.title}
                  </span>
                  <span className="text-[11px] font-mono text-stone-400 dark:text-stone-500 shrink-0">
                    {task.completedPomos}/{task.estimatedPomos}p
                  </span>
                  <button
                    type="button"
                    onClick={() => onPinTask(task)}
                    aria-label={`Pin "${task.title}" as current intention`}
                    className={`p-1 rounded-lg transition cursor-pointer ${
                      isPinned
                        ? 'text-amber-500'
                        : 'text-stone-400 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 hover:text-amber-500'
                    }`}
                    title="Pin as current intention"
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    aria-label={`Delete task: ${task.title}`}
                    className="p-1 rounded-lg text-stone-400 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 hover:text-red-500 transition cursor-pointer"
                    title="Delete task"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}

            {doneTasks.length > 0 && (
              <div className="pt-2 space-y-1">
                <div className="text-[10px] uppercase tracking-wider text-stone-400 dark:text-stone-500 px-1">
                  Completed ({doneTasks.length})
                </div>
                {doneTasks.map((task) => (
                  <div
                    key={task.id}
                    className="group flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-stone-50/40 dark:bg-white/[0.015] border border-transparent"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      className="w-4 h-4 rounded-full bg-emerald-500 text-stone-950 flex items-center justify-center shrink-0 cursor-pointer"
                      aria-label={`Reopen task: ${task.title}`}
                    >
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </button>
                    <span className="flex-1 text-xs text-stone-400 dark:text-stone-500 line-through truncate">
                      {task.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      aria-label={`Delete completed task: ${task.title}`}
                      className="p-1 rounded-lg text-stone-400 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 hover:text-red-500 transition cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {checkIns.length === 0 ? (
            <p className="text-xs text-stone-400 dark:text-stone-500 text-center py-8">
              Start a focus sprint or share your intention to see room check-ins.
            </p>
          ) : (
            checkIns.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start gap-2.5 px-3 py-2 rounded-xl bg-stone-50/70 dark:bg-white/[0.025] border border-stone-200/60 dark:border-white/[0.05] text-xs"
              >
                <span
                  className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                    entry.type === 'done'
                      ? 'bg-emerald-500'
                      : entry.type === 'start'
                        ? 'bg-amber-500'
                        : 'bg-sky-400'
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-stone-800 dark:text-stone-200">
                      {entry.author}
                    </span>
                    <span className="text-[10px] text-stone-400">
                      {new Date(entry.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-stone-600 dark:text-stone-300 mt-0.5 break-words">{entry.text}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}