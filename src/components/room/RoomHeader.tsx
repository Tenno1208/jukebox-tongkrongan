'use client';

import Link from 'next/link';

type VibeSkin = 'aurora' | 'winamp' | 'cafe';

interface RoomHeaderProps {
  code: string;
  userName: string;
  vibeSkin: VibeSkin;
  skinMeta: Record<VibeSkin, { label: string; next: VibeSkin }>;
  accentColor: string;
  channel: any;
  isHost: boolean;
  hasCurrentTrack: boolean;
  gestureEnabled: boolean;
  setGestureEnabled: (val: boolean) => void;
  setTvMode: (val: boolean) => void;
  partyMode: boolean;
  setPartyMode: (val: boolean) => void;
  setShowWrapped: (val: boolean) => void;
  copied: boolean;
  copyRoomLink: () => void;
  setShowQr: (val: boolean) => void;
  cycleVibeSkin: () => void;
  onBeforeLeave?: () => Promise<void> | void;
}

export default function RoomHeader({
  code,
  userName,
  vibeSkin,
  skinMeta,
  accentColor,
  isHost,
  hasCurrentTrack,
  gestureEnabled,
  setGestureEnabled,
  setTvMode,
  partyMode,
  setPartyMode,
  setShowWrapped,
  copied,
  copyRoomLink,
  setShowQr,
  cycleVibeSkin,
  onBeforeLeave,
}: RoomHeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#07070a]/85 backdrop-blur-2xl border-b border-white/[0.08] shadow-[0_12px_40px_rgba(0,0,0,0.65)]">
      {/* Garis kilau tipis mewah di tepi atas */}
      <div
        className="h-[1.5px] w-full opacity-85"
        style={{
          background: `linear-gradient(90deg, transparent 0%, ${accentColor}88 25%, rgba(255,255,255,0.65) 50%, ${accentColor}88 75%, transparent 100%)`,
        }}
      />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Kiri: Tombol Keluar + Identitas Room & User */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <Link
            href="/"
            onClick={async () => {
              await onBeforeLeave?.();
            }}
            className="px-3 py-1.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.09] border border-white/[0.08] hover:border-white/[0.16] text-xs font-medium text-zinc-300 hover:text-white transition-all shrink-0"
          >
            ← Keluar
          </Link>

          <div className="h-5 w-px bg-white/[0.08] hidden sm:block" />

          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="px-3 py-1.5 rounded-xl text-xs font-mono font-bold tracking-[0.16em] text-zinc-950 shrink-0 flex items-center gap-1.5"
              style={{
                background: `linear-gradient(135deg, ${accentColor}, #ffffffd9)`,
                boxShadow: `0 0 22px ${accentColor}35`,
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-950/75" />
              {code}
            </div>

            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs sm:text-sm font-medium text-zinc-100 truncate max-w-[120px] sm:max-w-[180px]">
                {userName}
              </span>
              {isHost && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-[0.14em] bg-gradient-to-r from-amber-300/20 to-amber-100/10 text-amber-200 border border-amber-300/35 shrink-0">
                  Host
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Kanan: Kontrol Mode & Undangan */}
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5">
          <div className="flex items-center gap-1 sm:gap-1.5 px-1.5 py-1 rounded-2xl bg-white/[0.025] border border-white/[0.07]">
            <button
              type="button"
              onClick={cycleVibeSkin}
              className="px-2.5 py-1 rounded-xl bg-white/[0.03] hover:bg-white/[0.09] border border-transparent hover:border-white/[0.1] text-[11px] sm:text-xs font-medium text-zinc-200 transition-all shrink-0"
              title="Ganti tema visual"
            >
              ✦ {skinMeta[vibeSkin].label}
            </button>

            {hasCurrentTrack && (
              <button
                type="button"
                onClick={() => setTvMode(true)}
                className="px-2.5 py-1 rounded-xl bg-white/[0.03] hover:bg-white/[0.09] border border-transparent hover:border-white/[0.1] text-[11px] sm:text-xs font-medium text-zinc-200 transition-all shrink-0"
              >
                TV Stage
              </button>
            )}

            <button
              type="button"
              onClick={() => setPartyMode(!partyMode)}
              className={`px-2.5 py-1 rounded-xl border text-[11px] sm:text-xs font-medium transition-all shrink-0 ${
                partyMode
                  ? 'bg-amber-300/20 border-amber-300/40 text-amber-200 shadow-[0_0_14px_rgba(252,211,77,0.18)]'
                  : 'bg-white/[0.03] hover:bg-white/[0.09] border-transparent hover:border-white/[0.1] text-zinc-300'
              }`}
            >
              Lounge
            </button>

            {isHost && (
              <button
                type="button"
                onClick={() => setGestureEnabled(!gestureEnabled)}
                className={`px-2.5 py-1 rounded-xl border text-[11px] sm:text-xs font-medium transition-all shrink-0 ${
                  gestureEnabled
                    ? 'bg-emerald-400/20 border-emerald-400/40 text-emerald-200 shadow-[0_0_14px_rgba(52,211,153,0.18)]'
                    : 'bg-white/[0.03] hover:bg-white/[0.09] border-transparent hover:border-white/[0.1] text-zinc-300'
                }`}
              >
                Gesture
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowWrapped(true)}
              className="px-2.5 py-1 rounded-xl bg-white/[0.03] hover:bg-white/[0.09] border border-transparent hover:border-white/[0.1] text-[11px] sm:text-xs font-medium text-zinc-200 transition-all shrink-0"
            >
              Recap
            </button>

            <button
              type="button"
              onClick={() => setShowQr(true)}
              className="px-2.5 py-1 rounded-xl bg-white/[0.03] hover:bg-white/[0.09] border border-transparent hover:border-white/[0.1] text-[11px] sm:text-xs font-medium text-zinc-200 transition-all shrink-0"
            >
              QR
            </button>
          </div>

          <button
            type="button"
            onClick={copyRoomLink}
            className="px-3.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold text-zinc-950 tracking-wide transition-all hover:brightness-105 active:scale-[0.98] shrink-0"
            style={{
              backgroundColor: accentColor,
              boxShadow: `0 0 20px ${accentColor}38`,
            }}
          >
            {copied ? '✓ Tersalin' : 'Undang'}
          </button>
        </div>
      </div>
    </header>
  );
}