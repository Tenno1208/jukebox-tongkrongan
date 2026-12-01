'use client';

import { QRCodeSVG } from 'qrcode.react';
import { X, Trophy, Flame, ThumbsDown } from 'lucide-react';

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

interface WrappedStats {
  mvp: [string, { votes: number; count: number }] | null;
  worst: [string, { votes: number; count: number }] | null;
  totalPlayed: number;
}

interface RoomModalsProps {
  code: string;
  roomUrl: string;
  accentColor: string;
  showQr: boolean;
  setShowQr: (val: boolean) => void;
  showWrapped: boolean;
  setShowWrapped: (val: boolean) => void;
  wrappedStats: WrappedStats;
  playedHistory: QueueItem[];
  getPosterUrl: (youtubeId: string) => string;
}

export default function RoomModals({
  code,
  roomUrl,
  accentColor,
  showQr,
  setShowQr,
  showWrapped,
  setShowWrapped,
  wrappedStats,
  playedHistory,
  getPosterUrl,
}: RoomModalsProps) {
  return (
    <>
      {/* ── Modal QR ── */}
      {showQr && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 text-zinc-100 rounded-3xl p-6 max-w-xs w-full text-center space-y-4 relative">
            <button
              onClick={() => setShowQr(false)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white transition p-1"
              aria-label="Tutup"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="font-bold text-lg">Scan untuk Request Lagu</h3>
            <div className="bg-white p-4 rounded-2xl inline-block">
              <QRCodeSVG value={roomUrl} size={180} />
            </div>
            <div>
              <p className="text-xs text-zinc-400">Atau masukkan kode room:</p>
              <p
                style={{ color: accentColor }}
                className="text-2xl font-mono font-bold tracking-widest mt-1"
              >
                {code}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal Wrapped ── */}
      {showWrapped && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 text-zinc-100 rounded-3xl p-5 sm:p-6 max-w-md w-full space-y-4 sm:space-y-5 relative max-h-[85vh] flex flex-col">
            <button
              onClick={() => setShowWrapped(false)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white transition p-1"
              aria-label="Tutup"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <h3 className="font-bold text-lg flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
                Tongkrongan Wrapped
              </h3>
              <p className="text-xs text-zinc-400">
                Statistik selera musik di room {code}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 sm:p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-semibold">
                  <Flame className="w-3.5 h-3.5 shrink-0" />
                  MVP DJ
                </div>
                <p className="font-bold text-sm truncate">
                  {wrappedStats.mvp ? wrappedStats.mvp[0] : '-'}
                </p>
                <p className="text-[11px] text-zinc-400">
                  {wrappedStats.mvp ? `${wrappedStats.mvp[1].votes} total poin` : 'Belum ada data'}
                </p>
              </div>

              <div className="p-3 sm:p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-rose-400 font-semibold">
                  <ThumbsDown className="w-3.5 h-3.5 shrink-0" />
                  Selera Terburuk
                </div>
                <p className="font-bold text-sm truncate">
                  {wrappedStats.worst ? wrappedStats.worst[0] : '-'}
                </p>
                <p className="text-[11px] text-zinc-400">
                  {wrappedStats.worst
                    ? `${wrappedStats.worst[1].votes} total poin`
                    : 'Belum ada data'}
                </p>
              </div>
            </div>

            <div className="space-y-2 overflow-y-auto flex-1 pr-1">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Riwayat Diputar ({playedHistory.length})
              </h4>

              {playedHistory.length === 0 ? (
                <p className="text-xs text-zinc-500 py-4 text-center">
                  Belum ada lagu yang selesai diputar.
                </p>
              ) : (
                <div className="space-y-2">
                  {playedHistory.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/80 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={getPosterUrl(item.youtube_id)}
                          alt={item.title}
                          className="w-9 h-9 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate">{item.title}</p>
                          <p className="text-[11px] text-zinc-500 truncate">oleh {item.added_by}</p>
                        </div>
                      </div>
                      <span className="text-xs font-mono text-zinc-400 shrink-0">
                        {item.votes > 0 ? `+${item.votes}` : item.votes}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}