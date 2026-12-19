import { Check, Copy, Plus, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { RoomPeer } from '../types';

interface RoomBarProps {
  roomCode: string;
  peers: RoomPeer[];
  ambientPresence: boolean;
  onChangeRoom: (code: string) => void;
  onNewRoom: () => void;
  onCopyInvite: () => void;
}

export function RoomBar({
  roomCode,
  peers,
  ambientPresence,
  onChangeRoom,
  onNewRoom,
  onCopyInvite,
}: RoomBarProps) {
  const [editing, setEditing] = useState(false);
  const [draftCode, setDraftCode] = useState(roomCode);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = () => {
    onCopyInvite();
    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copyTimerRef.current = null;
    }, 1800);
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draftCode.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '');
    if (clean) {
      onChangeRoom(clean);
    }
    setEditing(false);
  };

  const extraPeers = Math.max(0, peers.length - 5);

  return (
    <div className="rounded-3xl border border-stone-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] backdrop-blur-xl px-5 py-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
          <Users className="w-4 h-4" />
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {editing ? (
              <form onSubmit={handleJoin} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={draftCode}
                  onChange={(e) => setDraftCode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setDraftCode(roomCode);
                      setEditing(false);
                    }
                  }}
                  aria-label="Room code"
                  className="px-2.5 py-0.5 rounded-lg text-xs font-mono bg-stone-100 dark:bg-white/10 border border-amber-500/50 focus:outline-none w-32"
                  autoFocus
                  onBlur={() => setEditing(false)}
                />
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDraftCode(roomCode);
                  setEditing(true);
                }}
                className="text-sm font-semibold font-mono text-stone-900 dark:text-white hover:text-amber-600 dark:hover:text-amber-300 transition cursor-pointer"
                title="Click to switch room"
                aria-label={`Switch room, currently ${roomCode}`}
              >
                #{roomCode}
              </button>
            )}
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {peers.length} in room
            </span>
          </div>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
            {ambientPresence
              ? 'Cross-tab sync + ambient co-workers'
              : 'Synced across tabs with this room link'}
          </p>
        </div>
      </div>

      {/* Avatars + Actions */}
      <div className="flex items-center gap-3">
        <div className="flex -space-x-2">
          {peers.slice(0, 5).map((peer) => (
            <div
              key={peer.id}
              title={`${peer.name} — ${peer.status === 'focusing' ? 'Focusing' : peer.status === 'break' ? 'On break' : 'Idle'}${
                peer.intention ? `: ${peer.intention}` : ''
              }${peer.isAmbient ? ' (ambient)' : ''}`}
              className={`w-8 h-8 rounded-full border-2 border-white dark:border-[#0b0d11] flex items-center justify-center text-[11px] font-semibold relative ${
                peer.isSelf
                  ? 'bg-amber-500 text-stone-950'
                  : 'bg-stone-200 dark:bg-white/12 text-stone-700 dark:text-stone-200'
              }`}
            >
              {peer.avatar}
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-[#0b0d11] ${
                  peer.status === 'focusing'
                    ? 'bg-amber-500'
                    : peer.status === 'break'
                      ? 'bg-emerald-500'
                      : 'bg-stone-400'
                }`}
              />
            </div>
          ))}
          {extraPeers > 0 && (
            <div
              title={`${extraPeers} more in room`}
              className="w-8 h-8 rounded-full border-2 border-white dark:border-[#0b0d11] bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300 flex items-center justify-center text-[10px] font-semibold"
            >
              +{extraPeers}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            aria-label={copied ? 'Invite link copied' : 'Copy room invite link'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 transition cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Invite'}
          </button>
          <button
            type="button"
            onClick={onNewRoom}
            className="p-1.5 rounded-xl border border-stone-200 dark:border-white/10 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 transition cursor-pointer"
            title="Create new room"
            aria-label="Create new room"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}