'use client';

import { SoundEffectType } from '@/lib/soundboard';

interface QueueItem {
  id: string;
  youtube_id: string;
  title: string;
  added_by: string;
  dedication?: string | null;
  votes: number;
  is_played: boolean;
  is_playing: boolean;
  created_at: string;
}

interface SoundButtonItem {
  id: SoundEffectType;
  label: string;
  emoji: string;
}

interface BottomRoomDockProps {
  showMiniPlayer: boolean;
  currentTrack: QueueItem | null;
  tvMode: boolean;
  cardSkinClass: string;
  getPosterUrl: (youtubeId: string) => string;
  formatTime: (sec: number) => string;
  progress: { current: number; duration: number };
  progressPercent: number;
  accentColor: string;
  isPaused: boolean;
  handleTogglePlay: () => void;
  isHost: boolean;
  triggerCrossfadeNext: () => void;
  soundButtons: SoundButtonItem[];
  triggerSoundboard: (sound: SoundEffectType, label: string) => void;
  isMicOn: boolean;
  handleToggleWirelessMic: () => void;
  sendReaction: (emoji: string) => void;
}

const QUICK_EMOJIS = ['🔥', '👏', '🥂', '✨'];

export default function BottomRoomDock({
  showMiniPlayer,
  currentTrack,
  tvMode,
  getPosterUrl,
  progressPercent,
  accentColor,
  isPaused,
  handleTogglePlay,
  isHost,
  triggerCrossfadeNext,
  soundButtons,
  triggerSoundboard,
  isMicOn,
  handleToggleWirelessMic,
  sendReaction,
}: BottomRoomDockProps) {
  if (tvMode) return null;

  return (
    <div
      className="fixed bottom-0 inset-x-0 z-30 pointer-events-none px-3 sm:px-6"
      style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
    >
      <div className="max-w-3xl mx-auto space-y-2 pointer-events-auto">
        {showMiniPlayer && currentTrack && (
          <div className="rounded-2xl bg-[#111116]/90 backdrop-blur-2xl border border-white/[0.12] px-3.5 py-2 shadow-2xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={getPosterUrl(currentTrack.youtube_id)}
                alt={currentTrack.title}
                className="w-9 h-9 rounded-lg object-cover border border-white/10 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-medium text-zinc-100 truncate">
                  {currentTrack.title}
                </p>
                <div className="w-28 h-1 rounded-full bg-white/10 overflow-hidden mt-1">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${progressPercent}%`, backgroundColor: accentColor }}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-zinc-950"
                style={{ backgroundColor: accentColor }}
              >
                {isPaused ? '▶' : '❚❚'}
              </button>
              {isHost && (
                <button
                  type="button"
                  onClick={triggerCrossfadeNext}
                  className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs text-zinc-200"
                >
                  →
                </button>
              )}
            </div>
          </div>
        )}

        <div className="rounded-2xl bg-[#0e0e13]/85 backdrop-blur-2xl border border-white/[0.1] px-3 py-2 shadow-[0_14px_40px_rgba(0,0,0,0.65)] flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleWirelessMic}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                isMicOn
                  ? 'bg-amber-300/20 border-amber-300/40 text-amber-200'
                  : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.08] text-zinc-200'
              }`}
            >
              {isMicOn ? 'Mic Aktif' : 'Mic'}
            </button>

            {soundButtons.map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => triggerSoundboard(btn.id, btn.label)}
                className="px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-xs text-zinc-300 transition-colors shrink-0"
                title={btn.label}
              >
                {btn.emoji}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => sendReaction(emoji)}
                className="w-8 h-8 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.07] text-sm flex items-center justify-center transition-transform active:scale-95"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}