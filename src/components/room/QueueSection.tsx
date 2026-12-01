'use client';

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

interface QueueSectionProps {
  displayedQueue: QueueItem[];
  isHost: boolean;
  userName: string;
  accentColor: string;
  cardSkinClass: string;
  votedIds: Record<string, 'up' | 'down'>;
  getTrackDedication: (track: QueueItem | null) => string;
  getPosterUrl: (youtubeId: string) => string;
  handleMoveQueueItem: (index: number, direction: 'up' | 'down') => void;
  handleVote: (item: QueueItem, direction: 'up' | 'down') => void;
  handleDeleteTrack: (item: QueueItem) => void;
}

export default function QueueSection({
  displayedQueue,
  isHost,
  userName,
  cardSkinClass,
  votedIds,
  getTrackDedication,
  getPosterUrl,
  handleMoveQueueItem,
  handleVote,
  handleDeleteTrack,
}: QueueSectionProps) {
  return (
    <section className={`${cardSkinClass} rounded-3xl p-4 sm:p-6 space-y-4`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs sm:text-sm uppercase tracking-[0.16em] font-medium text-zinc-300">
          Antrean Berikutnya
        </h2>
        <span className="text-xs font-mono text-zinc-400">
          {displayedQueue.length} lagu
        </span>
      </div>

      {displayedQueue.length === 0 ? (
        <p className="text-xs text-zinc-500 py-6 text-center">
          Antrean kosong. Tambahkan lagu untuk mengisi sesi berikutnya.
        </p>
      ) : (
        <div className="space-y-2.5">
          {displayedQueue.map((item, idx) => {
            const dedication = getTrackDedication(item);
            const canDelete = isHost || item.added_by === userName;

            return (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl bg-black/30 border border-white/[0.07] hover:border-white/[0.14] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xs font-mono text-zinc-500 w-5 text-center shrink-0">
                    {idx + 1}
                  </span>
                  <img
                    src={getPosterUrl(item.youtube_id)}
                    alt={item.title}
                    className="w-12 h-9 rounded-lg object-cover border border-white/10 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-medium text-zinc-100 truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-zinc-400 truncate">
                      {item.added_by}
                      {dedication ? ` · “${dedication}”` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1.5 shrink-0">
                  {isHost && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleMoveQueueItem(idx, 'up')}
                        disabled={idx === 0}
                        className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] disabled:opacity-30 text-xs text-zinc-300"
                        title="Naikkan"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveQueueItem(idx, 'down')}
                        disabled={idx === displayedQueue.length - 1}
                        className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] disabled:opacity-30 text-xs text-zinc-300"
                        title="Turunkan"
                      >
                        ↓
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => handleVote(item, 'up')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                      votedIds[item.id] === 'up'
                        ? 'bg-white/[0.14] border-white/25 text-zinc-50'
                        : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.08] text-zinc-300'
                    }`}
                  >
                    ▲ {item.votes}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleVote(item, 'down')}
                    className={`px-2 py-1 rounded-lg text-xs border transition-colors ${
                      votedIds[item.id] === 'down'
                        ? 'bg-rose-500/20 border-rose-400/30 text-rose-200'
                        : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.08] text-zinc-400'
                    }`}
                  >
                    ▼
                  </button>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDeleteTrack(item)}
                      className="px-2 py-1 rounded-lg bg-white/[0.03] hover:bg-rose-500/20 text-xs text-zinc-400 hover:text-rose-200 transition-colors"
                      title="Hapus"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}