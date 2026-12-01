'use client';

import React, { useEffect, useMemo } from 'react';
import YouTube, { YouTubeProps } from 'react-youtube';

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

interface LyricLine {
  time: number;
  text: string;
}

type VibeSkin = 'aurora' | 'winamp' | 'cafe';

interface NowPlayingSectionProps {
  mainPlayerRef: React.RefObject<HTMLElement | null>;
  cardSkinClass: string;
  vibeSkin: VibeSkin;
  accentColor: string;
  code: string;
  isPaused: boolean;
  currentTrack: QueueItem | null;
  isHost: boolean;
  showLyrics: boolean;
  setShowLyrics: (val: boolean) => void;
  fftLinked: boolean;
  handleLinkTabAudioFFT: () => void;
  crossfadeEnabled: boolean;
  setCrossfadeEnabled: (val: boolean) => void;
  aiDjEnabled: boolean;
  setAiDjEnabled: (val: boolean) => void;
  triggerAiDjAnnouncement: (track: QueueItem) => void;
  autoPlayEnabled: boolean;
  setAutoPlayEnabled: (val: boolean) => void;
  showVideo: boolean;
  setShowVideo: (val: boolean) => void;
  triggerCrossfadeNext: () => void;
  onPlayerReady: YouTubeProps['onReady'];
  onPlayerStateChange: YouTubeProps['onStateChange'];
  getPosterUrl: (youtubeId: string) => string;
  spectrumBars: number[];
  activeDedication: string;
  handleSeekTo: (time: number) => void;
  progress: { current: number; duration: number };
  handleTogglePlay: () => void;
  formatTime: (sec: number) => string;
  isMuted: boolean;
  volume: number;
  handleToggleMute: () => void;
  handleVolumeChange: (val: number) => void;
  syncedLyrics: LyricLine[];
  lyricOffset: number;
  setLyricOffset: React.Dispatch<React.SetStateAction<number>>;
  lyricContainerRef: React.RefObject<HTMLDivElement | null>;
  loadingLyrics: boolean;
  activeLyricIndex: number;
  plainLyrics: string;
  votedIds: Record<string, 'up' | 'down'>;
  handleVote: (item: QueueItem, dir: 'up' | 'down') => void;
}

const LYRIC_LOOKAHEAD = 0.15;

export default function NowPlayingSection({
  mainPlayerRef,
  cardSkinClass,
  accentColor,
  isPaused,
  currentTrack,
  isHost,
  showLyrics,
  setShowLyrics,
  fftLinked,
  handleLinkTabAudioFFT,
  crossfadeEnabled,
  setCrossfadeEnabled,
  aiDjEnabled,
  setAiDjEnabled,
  triggerAiDjAnnouncement,
  autoPlayEnabled,
  setAutoPlayEnabled,
  showVideo,
  setShowVideo,
  triggerCrossfadeNext,
  onPlayerReady,
  onPlayerStateChange,
  getPosterUrl,
  spectrumBars,
  activeDedication,
  handleSeekTo,
  progress,
  handleTogglePlay,
  formatTime,
  isMuted,
  volume,
  handleToggleMute,
  handleVolumeChange,
  syncedLyrics,
  lyricOffset,
  setLyricOffset,
  lyricContainerRef,
  loadingLyrics,
  plainLyrics,
  votedIds,
  handleVote,
}: NowPlayingSectionProps) {
  const progressPct =
    progress.duration > 0
      ? Math.min(100, Math.max(0, (progress.current / progress.duration) * 100))
      : 0;

  // Hitung indeks baris lirik aktif secara konsisten untuk highlight & auto-scroll
  const syncedIndex = useMemo(() => {
    if (!syncedLyrics.length) return -1;
    const t = progress.current + lyricOffset + LYRIC_LOOKAHEAD;
    let active = -1;
    for (let i = 0; i < syncedLyrics.length; i++) {
      if (t >= syncedLyrics[i].time) {
        active = i;
      } else {
        break;
      }
    }
    return active;
  }, [syncedLyrics, progress.current, lyricOffset]);

  // Auto-scroll baris aktif ke tengah kontainer lirik
  useEffect(() => {
    if (!showLyrics || syncedIndex < 0 || !lyricContainerRef.current) return;
    const container = lyricContainerRef.current;
    const targetEl = container.querySelector<HTMLElement>(
      `[data-lyric-index="${syncedIndex}"]`
    );
    if (!targetEl) return;

    const containerRect = container.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    const offsetWithinScroll = targetRect.top - containerRect.top + container.scrollTop;
    const desiredScrollTop =
      offsetWithinScroll - container.clientHeight / 2 + targetEl.clientHeight / 2;

    container.scrollTo({
      top: Math.max(0, desiredScrollTop),
      behavior: 'smooth',
    });
  }, [syncedIndex, showLyrics, lyricContainerRef]);

  // Kalibrasi offset agar baris lirik aktif tepat sejajar dengan waktu lagu saat ini
  const alignLyricToNow = (targetIndex: number) => {
    const line = syncedLyrics[targetIndex];
    if (!line) return;
    const idealOffset = Number((line.time - progress.current - LYRIC_LOOKAHEAD).toFixed(1));
    setLyricOffset(idealOffset);
  };

  const apply480p = (player: any) => {
    try {
      player?.setPlaybackQuality?.('large');
    } catch {
      // abaikan jika kualitas belum tersedia
    }
  };

  const handlePlayerReady480: YouTubeProps['onReady'] = (event) => {
    apply480p(event.target);
    onPlayerReady?.(event);
  };

  const handlePlayerStateChange480: YouTubeProps['onStateChange'] = (event) => {
    if (event.data === 1) {
      apply480p(event.target);
    }
    onPlayerStateChange?.(event);
  };

  return (
    <section
      ref={mainPlayerRef as React.RefObject<HTMLElement>}
      className={`${cardSkinClass} rounded-3xl p-4 sm:p-6 space-y-5`}
    >
      {/* Baris status & kontrol mode */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
        <div className="flex items-center gap-2">
          <span
            className="w-2 h-2 rounded-full transition-transform duration-300"
            style={{
              backgroundColor: accentColor,
              transform: currentTrack && !isPaused ? 'scale(1.25)' : 'scale(1)',
            }}
          />
          <span className="text-[11px] uppercase tracking-[0.18em] text-zinc-400 font-medium">
            {currentTrack ? (isPaused ? 'Dijeda' : 'Sedang Diputar') : 'Siap Diputar'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowLyrics(!showLyrics)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
              showLyrics
                ? 'bg-white/[0.1] border-white/20 text-zinc-100'
                : 'bg-white/[0.03] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Lirik
          </button>

          {isHost && (
            <>
              <button
                type="button"
                onClick={handleLinkTabAudioFFT}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                  fftLinked
                    ? 'bg-emerald-400/15 border-emerald-400/30 text-emerald-200'
                    : 'bg-white/[0.03] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {fftLinked ? 'FFT Aktif' : 'Audio FFT'}
              </button>

              <button
                type="button"
                onClick={() => setCrossfadeEnabled(!crossfadeEnabled)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                  crossfadeEnabled
                    ? 'bg-white/[0.1] border-white/20 text-zinc-100'
                    : 'bg-white/[0.03] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Crossfade
              </button>

              <button
                type="button"
                onClick={() => setAiDjEnabled(!aiDjEnabled)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                  aiDjEnabled
                    ? 'bg-amber-300/15 border-amber-300/30 text-amber-200'
                    : 'bg-white/[0.03] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                AI DJ
              </button>

              <button
                type="button"
                onClick={() => setAutoPlayEnabled(!autoPlayEnabled)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                  autoPlayEnabled
                    ? 'bg-white/[0.1] border-white/20 text-zinc-100'
                    : 'bg-white/[0.03] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Auto-DJ
              </button>

              <button
                type="button"
                onClick={() => setShowVideo(!showVideo)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                  showVideo
                    ? 'bg-amber-300/15 border-amber-300/35 text-amber-200'
                    : 'bg-white/[0.03] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {showVideo ? 'Video 480p' : 'Video'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Satu instance YouTube agar ganti poster <-> video tidak mengulang lagu dari awal */}
      {isHost && currentTrack && (
        <div
          className={
            showVideo
              ? 'relative w-full aspect-video rounded-2xl overflow-hidden bg-black border border-white/[0.1] shadow-2xl'
              : 'fixed -left-[9999px] -top-[9999px] w-px h-px overflow-hidden pointer-events-none'
          }
        >
          <YouTube
            key={currentTrack.id}
            videoId={currentTrack.youtube_id}
            className={showVideo ? 'w-full h-full' : undefined}
            iframeClassName={showVideo ? 'w-full h-full' : undefined}
            opts={{
              width: showVideo ? '854' : '1',
              height: showVideo ? '480' : '1',
              playerVars: {
                autoplay: 1,
                controls: 0,
                rel: 0,
                modestbranding: 1,
                playsinline: 1,
                iv_load_policy: 3,
                disablekb: 1,
                vq: 'large',
              },
            }}
            onReady={handlePlayerReady480}
            onStateChange={handlePlayerStateChange480}
          />
          {showVideo && (
            <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/10 rounded-2xl" />
          )}
        </div>
      )}

      {currentTrack ? (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 items-center sm:items-start">
            {!showVideo && (
              <div className="relative w-36 h-36 sm:w-44 sm:h-44 rounded-2xl overflow-hidden border border-white/10 shadow-2xl shrink-0 bg-black/40">
                <img
                  src={getPosterUrl(currentTrack.youtube_id)}
                  alt={currentTrack.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-end gap-[3px] h-6">
                  {spectrumBars.slice(0, 14).map((val, idx) => (
                    <span
                      key={idx}
                      className="flex-1 rounded-full transition-all duration-100"
                      style={{
                        height: `${Math.max(15, val)}%`,
                        backgroundColor: accentColor,
                        opacity: 0.85,
                      }}
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="flex-1 min-w-0 w-full text-center sm:text-left space-y-2.5">
              <div>
                <h1 className="text-lg sm:text-2xl font-semibold tracking-tight text-zinc-50 line-clamp-2 leading-snug">
                  {currentTrack.title}
                </h1>
                <p className="text-xs sm:text-sm text-zinc-400 mt-1">
                  Request oleh{' '}
                  <span className="text-zinc-200 font-medium">{currentTrack.added_by}</span>
                </p>
              </div>

              {activeDedication && (
                <div className="inline-block max-w-full px-3.5 py-2 rounded-2xl bg-white/[0.04] border border-amber-300/20 text-xs text-amber-100/90 italic">
                  “{activeDedication}”
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleVote(currentTrack, 'up')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                    votedIds[currentTrack.id] === 'up'
                      ? 'bg-white/[0.14] border-white/25 text-zinc-50'
                      : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-zinc-300'
                  }`}
                >
                  ▲ {currentTrack.votes}
                </button>

                <button
                  type="button"
                  onClick={() => handleVote(currentTrack, 'down')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                    votedIds[currentTrack.id] === 'down'
                      ? 'bg-rose-500/20 border-rose-400/30 text-rose-200'
                      : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-zinc-300'
                  }`}
                >
                  ▼ Skip Vote
                </button>

                {isHost && aiDjEnabled && (
                  <button
                    type="button"
                    onClick={() => triggerAiDjAnnouncement(currentTrack)}
                    className="px-3 py-1.5 rounded-xl text-xs font-medium bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-amber-200 transition-colors"
                  >
                    Sapaan DJ
                  </button>
                )}

                {isHost && (
                  <button
                    type="button"
                    onClick={triggerCrossfadeNext}
                    className="px-3 py-1.5 rounded-xl text-xs font-medium bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-200 transition-colors"
                  >
                    Lagu Berikutnya →
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Progress & kontrol pemutar */}
          <div className="space-y-3 pt-1">
            <div
              onClick={(e) => {
                if (!progress.duration) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.min(
                  1,
                  Math.max(0, (e.clientX - rect.left) / rect.width)
                );
                handleSeekTo(ratio * progress.duration);
              }}
              className="w-full h-2 rounded-full bg-white/[0.08] overflow-hidden cursor-pointer relative"
            >
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{ width: `${progressPct}%`, backgroundColor: accentColor }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-950 transition-opacity hover:opacity-90"
                  style={{ backgroundColor: accentColor }}
                >
                  {isPaused ? '▶ Lanjutkan' : '❚❚ Jeda'}
                </button>
                <span className="text-xs font-mono text-zinc-400">
                  {formatTime(progress.current)} / {formatTime(progress.duration)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs text-zinc-300 transition-colors"
                >
                  {isMuted || volume === 0 ? 'Mute' : 'Vol'}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  className="w-24 sm:w-28 accent-amber-300 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Panel lirik */}
          {showLyrics && (
            <div className="rounded-2xl bg-black/35 border border-white/[0.07] p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] uppercase tracking-[0.16em] text-zinc-400 font-medium">
                  Lirik
                </span>
                {syncedLyrics.length > 0 && (
                  <div className="flex items-center gap-1.5 text-[11px] font-mono">
                    <button
                      type="button"
                      onClick={() => setLyricOffset((o) => Number((o - 0.5).toFixed(1)))}
                      className="px-2 py-0.5 rounded bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300"
                    >
                      -0.5s
                    </button>
                    <span className="text-zinc-300 px-1">
                      {lyricOffset >= 0 ? `+${lyricOffset}s` : `${lyricOffset}s`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setLyricOffset((o) => Number((o + 0.5).toFixed(1)))}
                      className="px-2 py-0.5 rounded bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300"
                    >
                      +0.5s
                    </button>
                    {syncedIndex >= 0 && (
                      <button
                        type="button"
                        onClick={() => alignLyricToNow(syncedIndex)}
                        className="px-2 py-0.5 rounded bg-amber-300/15 hover:bg-amber-300/25 text-amber-200 border border-amber-300/25"
                        title="Kalibrasi baris lirik aktif ke waktu saat ini"
                      >
                        Pas-kan
                      </button>
                    )}
                  </div>
                )}
              </div>

              {loadingLyrics ? (
                <p className="text-xs text-zinc-500 py-4 text-center">Memuat lirik...</p>
              ) : syncedLyrics.length > 0 ? (
                <div
                  ref={lyricContainerRef as React.RefObject<HTMLDivElement>}
                  className="max-h-44 overflow-y-auto space-y-1.5 pr-1 scroll-smooth"
                >
                  {syncedLyrics.map((line, idx) => {
                    const isActive = idx === syncedIndex;
                    return (
                      <button
                        key={`${line.time}-${idx}`}
                        data-lyric-index={idx}
                        type="button"
                        onClick={() => {
                          handleSeekTo(Math.max(0, line.time - lyricOffset));
                        }}
                        className={`block w-full text-left text-xs sm:text-sm py-1.5 px-2.5 rounded-lg transition-colors ${
                          isActive
                            ? 'text-zinc-50 font-semibold bg-white/[0.12] border-l-2'
                            : 'text-zinc-500 hover:text-zinc-300'
                        }`}
                        style={isActive ? { borderLeftColor: accentColor } : undefined}
                      >
                        <span className="text-[10px] font-mono text-zinc-500 mr-2">
                          {formatTime(line.time)}
                        </span>
                        {line.text || '♪'}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-zinc-400 whitespace-pre-line max-h-40 overflow-y-auto leading-relaxed">
                  {plainLyrics || 'Lirik belum tersedia untuk lagu ini.'}
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="py-10 text-center space-y-2">
          <p className="text-sm font-medium text-zinc-300">Belum ada lagu yang diputar</p>
          <p className="text-xs text-zinc-500">
            Cari lagu atau tempel link YouTube di bawah untuk memulai sesi.
          </p>
        </div>
      )}
    </section>
  );
}