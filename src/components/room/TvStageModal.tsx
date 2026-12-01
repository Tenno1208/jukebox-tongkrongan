'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import YouTube from 'react-youtube';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Clock,
  ListMusic,
  Mic,
  Radio,
  SkipForward,
  RotateCcw,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Maximize2,
  Minimize2,
  Film,
  Disc3,
} from 'lucide-react';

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

interface RoomMember {
  name: string;
  isHost: boolean;
}

interface LyricLine {
  time: number;
  text: string;
}

interface TvStageModalProps {
  tvMode: boolean;
  showVideo: boolean;
  onToggleTvVideo?: () => void;
  currentTrack: QueueItem | null;
  tvControlsVisible: boolean;
  isPaused: boolean;
  wakeTvControls: () => void;
  handleTvSurfaceTap: (e: React.MouseEvent) => void;
  getPosterUrl: (youtubeId: string) => string;
  tvGrainUrl: string;
  beatFlash: boolean;
  accentColor: string;
  code: string;
  members: RoomMember[];
  tvClock: string;
  getInitial: (name: string) => string;
  isTvFullscreen: boolean;
  toggleTvFullscreen: () => void;
  exitTvMode: () => void;
  bassGlow: number;
  activeDedication: string;
  spectrumBars: number[];
  tvLyricContainerRef: React.RefObject<HTMLDivElement | null>;
  loadingLyrics: boolean;
  syncedLyrics: LyricLine[];
  activeLyricIndex: number;
  handleSeekTo: (targetTime: number) => void;
  lyricOffset: number;
  djSubtitle: string;
  displayedQueue: QueueItem[];
  progress: { current: number; duration: number };
  progressPercent: number;
  formatTime: (sec: number) => string;
  activeSpeaker: string | null;
  isHost: boolean;
  isMuted: boolean;
  volume: number;
  handleToggleMute: () => void;
  handleVolumeChange: (nextVal: number) => void;
  handleTogglePlay: () => void;
  triggerCrossfadeNext: () => void;
  roomUrl: string;
}

export default function TvStageModal({
  tvMode,
  showVideo,
  onToggleTvVideo,
  currentTrack,
  tvControlsVisible,
  isPaused,
  wakeTvControls,
  handleTvSurfaceTap,
  getPosterUrl,
  tvGrainUrl,
  beatFlash,
  accentColor,
  code,
  members,
  tvClock,
  getInitial,
  isTvFullscreen,
  toggleTvFullscreen,
  exitTvMode,
  bassGlow,
  activeDedication,
  spectrumBars,
  tvLyricContainerRef,
  loadingLyrics,
  syncedLyrics,
  activeLyricIndex,
  handleSeekTo,
  lyricOffset,
  djSubtitle,
  displayedQueue,
  progress,
  progressPercent,
  formatTime,
  activeSpeaker,
  isHost,
  isMuted,
  volume,
  handleToggleMute,
  handleVolumeChange,
  handleTogglePlay,
  triggerCrossfadeNext,
  roomUrl,
}: TvStageModalProps) {
  const [mounted, setMounted] = useState(false);
  const [tvPlayer, setTvPlayer] = useState<any>(null);
  const initialStartSecRef = useRef<number>(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (showVideo) {
      initialStartSecRef.current = Math.max(0, Math.floor(progress.current));
    }
  }, [showVideo]);

  useEffect(() => {
    if (!tvPlayer) return;
    try {
      if (isPaused) {
        tvPlayer.pauseVideo?.();
      } else {
        tvPlayer.playVideo?.();
      }
    } catch {
      // Abaikan jika player belum siap
    }
  }, [isPaused, tvPlayer]);

  useEffect(() => {
    if (!tvPlayer) return;
    try {
      tvPlayer.setVolume?.(isMuted ? 0 : volume);
    } catch {
      // Abaikan jika player belum siap
    }
  }, [isMuted, volume, tvPlayer]);

  const handleTvSeek = (targetSec: number) => {
    handleSeekTo(targetSec);
    if (tvPlayer?.seekTo && progress.duration) {
      const clamped = Math.max(0, Math.min(progress.duration - 1, targetSec));
      tvPlayer.seekTo(clamped, true);
    }
  };

  if (!mounted) return null;

  const modalContent = (
    <AnimatePresence>
      {tvMode && currentTrack && (
        <motion.div
          initial={{ opacity: 0, scale: 1.02 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          onMouseMove={wakeTvControls}
          onClick={handleTvSurfaceTap}
          className={`fixed inset-0 z-50 bg-black text-zinc-100 flex flex-col overflow-hidden select-none ${
            tvControlsVisible || isPaused ? '' : 'cursor-none'
          }`}
        >
          {/* Latar: ambilight dari cover + vignette + grain film */}
          <div className="absolute inset-0 pointer-events-none">
            <img
              src={getPosterUrl(currentTrack.youtube_id)}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover opacity-25 blur-[90px] scale-[1.6] saturate-[1.35] transition-opacity duration-700"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(120% 90% at 50% 0%, transparent 38%, rgba(0,0,0,0.55) 76%, rgba(0,0,0,0.92) 100%)',
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(0,0,0,0.6) 0%, transparent 16%, transparent 60%, rgba(0,0,0,0.85) 100%)',
              }}
            />
            <div
              className="absolute inset-0 opacity-[0.05] mix-blend-overlay"
              style={{ backgroundImage: tvGrainUrl }}
            />
            {beatFlash && (
              <div
                className="absolute inset-0 transition-opacity duration-150"
                style={{ boxShadow: `inset 0 0 140px ${accentColor}2e` }}
              />
            )}
          </div>

          {/* ── Bar atas ── */}
          <header
            className={`relative z-20 flex items-center justify-between gap-3 sm:gap-4 px-4 sm:px-6 md:px-10 pt-4 sm:pt-5 pb-3 sm:pb-4 border-b border-white/10 transition-all duration-500 ${
              tvControlsVisible || isPaused
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 -translate-y-3 pointer-events-none'
            }`}
          >
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="flex items-center gap-2 sm:gap-2.5 rounded-full border border-white/15 bg-black/40 backdrop-blur px-2.5 sm:px-3.5 py-1.5 shrink-0">
                <span className="relative flex h-2 w-2">
                  {!isPaused && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${
                      isPaused ? 'bg-zinc-500' : 'bg-rose-500'
                    }`}
                  />
                </span>
                <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.25em] sm:tracking-[0.3em] text-zinc-100">
                  {isPaused ? 'Jeda' : 'On Air'}
                </span>
              </div>
              <span className="font-mono font-bold tracking-[0.2em] sm:tracking-[0.3em] text-xs sm:text-sm text-zinc-300 shrink-0">
                {code}
              </span>
              <span className="hidden md:inline text-[10px] uppercase tracking-[0.25em] text-zinc-500">
                {members.length} orang terhubung
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {onToggleTvVideo && (
                <button
                  type="button"
                  onClick={onToggleTvVideo}
                  style={
                    showVideo
                      ? {
                          borderColor: `${accentColor}70`,
                          color: accentColor,
                          backgroundColor: `${accentColor}18`,
                        }
                      : undefined
                  }
                  className="px-3 py-2 sm:py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-2 transition active:scale-95"
                >
                  {showVideo ? (
                    <>
                      <Disc3 className="w-4 h-4" />
                      <span>Ganti Poster</span>
                    </>
                  ) : (
                    <>
                      <Film className="w-4 h-4" />
                      <span>Mode Video</span>
                    </>
                  )}
                </button>
              )}

              <span className="hidden md:flex items-center gap-2 font-mono text-sm text-zinc-400 tabular-nums tracking-[0.2em]">
                <Clock className="w-3.5 h-3.5 text-zinc-500" />
                {tvClock || '--:--'}
              </span>

              <div className="hidden md:flex items-center -space-x-2 pr-1">
                {members.slice(0, 4).map((member, index) => (
                  <span
                    key={`${member.name}-${index}`}
                    title={member.name}
                    style={member.isHost ? { borderColor: `${accentColor}aa` } : undefined}
                    className="w-8 h-8 rounded-full bg-zinc-800/90 border-2 border-zinc-950 text-[11px] font-bold flex items-center justify-center text-zinc-200"
                  >
                    {getInitial(member.name)}
                  </span>
                ))}
                {members.length > 4 && (
                  <span className="w-8 h-8 rounded-full bg-zinc-900 border-2 border-zinc-950 text-[10px] font-mono flex items-center justify-center text-zinc-400">
                    +{members.length - 4}
                  </span>
                )}
              </div>

              <button
                onClick={toggleTvFullscreen}
                title={isTvFullscreen ? 'Keluar layar penuh' : 'Layar penuh (F)'}
                className="p-2 sm:p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 transition active:scale-95"
              >
                {isTvFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>

              <button
                onClick={exitTvMode}
                className="pl-2.5 pr-3 sm:pr-3.5 py-2 sm:py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-2 transition active:scale-95"
              >
                <X className="w-4 h-4" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            </div>
          </header>

          {/* ── Panggung utama ── */}
          <div className="relative z-10 flex-1 min-h-0 w-full max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-4 lg:gap-16 items-center py-4 sm:py-6 overflow-hidden">
            {/* Kiri: video YouTube (di-crop/zoom halus agar watermark & tombol sudut keluar bingkai) ATAU piringan vinyl */}
            <div className="flex flex-col items-center lg:items-start text-center lg:text-left gap-3 sm:gap-5 min-w-0">
              {showVideo ? (
                <div
                  style={{
                    boxShadow: `0 0 ${Math.round(24 + bassGlow * 75)}px ${
                      bassGlow > 0.5 ? `${accentColor}45` : `${accentColor}20`
                    }, 0 28px 80px rgba(0,0,0,0.75)`,
                    borderColor: `${accentColor}40`,
                  }}
                  className="relative w-full max-w-md xl:max-w-lg aspect-video rounded-2xl overflow-hidden bg-black border shrink-0 [&>div]:w-full [&>div]:h-full [&_iframe]:w-full [&_iframe]:h-full [&_iframe]:scale-[1.18] [&_iframe]:origin-center pointer-events-none"
                >
                  <YouTube
                    key={currentTrack.youtube_id}
                    videoId={currentTrack.youtube_id}
                    opts={{
                      width: '100%',
                      height: '100%',
                      playerVars: {
                        autoplay: 1,
                        start: initialStartSecRef.current,
                        controls: 0,
                        disablekb: 1,
                        fs: 0,
                        iv_load_policy: 3,
                        modestbranding: 1,
                        rel: 0,
                        playsinline: 1,
                      },
                    }}
                    onReady={(e) => {
                      setTvPlayer(e.target);
                      e.target.setPlaybackQuality?.('large');
                      e.target.setVolume?.(isMuted ? 0 : volume);
                      if (!isPaused) e.target.playVideo?.();
                    }}
                    onStateChange={(e) => {
                      if (e.data === 0 && isHost) {
                        triggerCrossfadeNext();
                      }
                    }}
                  />
                </div>
              ) : (
                <motion.div
                  animate={{ rotate: isPaused ? 0 : 360 }}
                  transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
                  style={{
                    boxShadow: `0 0 ${Math.round(26 + bassGlow * 90)}px ${
                      bassGlow > 0.5 ? `${accentColor}55` : `${accentColor}26`
                    }, 0 32px 90px rgba(0,0,0,0.7)`,
                  }}
                  className="relative w-28 h-28 sm:w-60 sm:h-60 xl:w-72 xl:h-72 rounded-full shrink-0"
                >
                  <div
                    className="absolute inset-0 rounded-full"
                    style={{
                      background:
                        'conic-gradient(from 0deg, #101010, #1e1e1e 30deg, #0c0c0c 60deg, #1a1a1a 100deg, #0e0e0e 150deg, #1c1c1c 210deg, #0d0d0d 260deg, #1b1b1b 320deg, #101010 360deg)',
                    }}
                  />
                  <div
                    className="absolute inset-0 rounded-full"
                    style={{
                      background:
                        'repeating-radial-gradient(circle at center, rgba(255,255,255,0.055) 0px, rgba(255,255,255,0.055) 1px, transparent 1px, transparent 5px)',
                    }}
                  />
                  <div
                    className="absolute inset-0 rounded-full"
                    style={{
                      background:
                        'linear-gradient(135deg, rgba(255,255,255,0.14) 0%, transparent 38%, transparent 60%, rgba(255,255,255,0.07) 100%)',
                    }}
                  />
                  <div className="absolute inset-[8%] rounded-full border border-white/5" />
                  <div
                    className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[42%] aspect-square rounded-full overflow-hidden border-2 shadow-inner"
                    style={{ borderColor: `${accentColor}b3` }}
                  >
                    <img
                      src={getPosterUrl(currentTrack.youtube_id)}
                      alt={currentTrack.title}
                      className="w-full h-full object-cover scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                  </div>
                  <div
                    className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border border-amber-100/70"
                    style={{
                      background:
                        'radial-gradient(circle at 35% 30%, #f7ecd2, #8a6d3b 70%, #453518)',
                    }}
                  />
                </motion.div>
              )}

              <div className="space-y-2.5 sm:space-y-3 max-w-lg px-2 lg:px-0">
                <div className="flex items-center gap-3 justify-center lg:justify-start">
                  <span className="h-px w-9" style={{ backgroundColor: accentColor }} />
                  <span
                    style={{ color: accentColor }}
                    className="text-[11px] font-bold uppercase tracking-[0.35em]"
                  >
                    {isPaused ? 'Dijeda' : 'Sedang Diputar'}
                  </span>
                </div>

                <h2 className="text-lg sm:text-3xl xl:text-5xl font-black tracking-tight leading-[1.08] text-white line-clamp-3">
                  {currentTrack.title}
                </h2>

                <p className="text-xs sm:text-sm text-zinc-400 tracking-wide">
                  Request dari{' '}
                  <span className="text-zinc-100 font-semibold">{currentTrack.added_by}</span>
                </p>

                {activeDedication && (
                  <div
                    className="border-l-2 pl-4 py-0.5 text-left"
                    style={{ borderColor: `${accentColor}80` }}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-zinc-500 mb-1">
                      Titip Salam
                    </p>
                    <p className="font-serif italic text-sm sm:text-lg text-zinc-200 leading-snug break-words">
                      “{activeDedication}”
                    </p>
                  </div>
                )}

                {!showVideo && (
                  <div className="hidden sm:flex items-end justify-center lg:justify-start gap-[3px] h-9 pt-1">
                    {spectrumBars.map((height, idx) => (
                      <div
                        key={`tv-bar-${idx}`}
                        style={{
                          height: `${Math.max(8, height)}%`,
                          backgroundColor: accentColor,
                          opacity: 0.3 + (idx / spectrumBars.length) * 0.7,
                        }}
                        className="w-[3px] rounded-full transition-[height] duration-75"
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Kanan: lirik karaoke sinematik */}
            <div
              ref={tvLyricContainerRef}
              className="relative min-w-0 min-h-0 h-[30vh] sm:h-[46vh] lg:h-full overflow-y-auto no-scrollbar text-center lg:text-left space-y-4 sm:space-y-7 py-12 sm:py-20 lg:py-[16vh] px-1 lg:pl-2"
              style={{
                maskImage:
                  'linear-gradient(to bottom, transparent 0%, black 16%, black 84%, transparent 100%)',
                WebkitMaskImage:
                  'linear-gradient(to bottom, transparent 0%, black 16%, black 84%, transparent 100%)',
              }}
            >
              {loadingLyrics ? (
                <div className="h-full flex flex-col items-center justify-center text-zinc-500 gap-3">
                  <ListMusic className="w-9 h-9 opacity-30" strokeWidth={1.5} />
                  <p className="text-sm tracking-wide animate-pulse">Mencari lirik sinkron...</p>
                </div>
              ) : syncedLyrics.length > 0 ? (
                syncedLyrics.map((line, index) => {
                  const isActive = index === activeLyricIndex;
                  return (
                    <p
                      key={`tv-${line.time}-${index}`}
                      onClick={() => handleTvSeek(line.time - lyricOffset)}
                      className={`cursor-pointer transition-all duration-300 leading-[1.15] tracking-tight ${
                        isActive
                          ? 'text-white font-black text-2xl sm:text-5xl xl:text-[3.4rem] scale-[1.01]'
                          : index < activeLyricIndex
                          ? 'text-zinc-600 font-semibold text-lg sm:text-2xl hover:text-zinc-400'
                          : 'text-zinc-400/90 font-semibold text-lg sm:text-2xl hover:text-zinc-200'
                      }`}
                      style={isActive ? { textShadow: `0 0 36px ${accentColor}45` } : undefined}
                    >
                      {line.text}
                    </p>
                  );
                })
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-zinc-500 gap-4">
                  <ListMusic className="w-10 h-10 opacity-30" strokeWidth={1.5} />
                  <p className="text-sm tracking-wide">
                    Lirik belum tersedia — nikmati alunan musiknya.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* ── Lower-third: pengumuman AI DJ ── */}
          <AnimatePresence>
            {djSubtitle && (
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 14 }}
                className="relative z-20 self-center w-[min(92vw,46rem)] mb-2 px-4"
              >
                <div className="flex items-start gap-3 rounded-xl bg-black/70 backdrop-blur-md border border-white/10 px-4 py-3">
                  <Radio
                    className="w-4 h-4 mt-0.5 shrink-0 animate-pulse"
                    style={{ color: accentColor }}
                  />
                  <p className="text-xs sm:text-sm leading-relaxed text-zinc-200 break-words">
                    <span
                      style={{ color: accentColor }}
                      className="font-bold mr-1.5 uppercase tracking-wider"
                    >
                      AI DJ
                    </span>
                    {djSubtitle}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── Dock bawah ── */}
          <footer
            className={`relative z-20 w-full max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 pb-3 sm:pb-5 pt-1 space-y-2 sm:space-y-3 transition-all duration-500 ${
              tvControlsVisible || isPaused
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 translate-y-6 pointer-events-none'
            }`}
          >
            {/* Rail Up Next */}
            {displayedQueue.length > 0 ? (
              <div className="hidden md:flex items-center gap-5 overflow-x-auto pb-1">
                <div className="flex items-center gap-2.5 shrink-0 text-zinc-500">
                  <ListMusic className="w-3.5 h-3.5" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.3em]">
                    Up Next
                  </span>
                  <span className="h-px w-6 bg-white/15" />
                </div>
                {displayedQueue.slice(0, 3).map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2.5 shrink-0 max-w-[230px] group"
                  >
                    <span className="text-[10px] font-mono text-zinc-600 shrink-0">
                      #{idx + 1}
                    </span>
                    <img
                      src={getPosterUrl(item.youtube_id)}
                      alt=""
                      className="w-9 h-9 rounded-md object-cover border border-white/10 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-300 truncate group-hover:text-white transition">
                        {item.title}
                      </p>
                      <p className="text-[10px] text-zinc-500 truncate">{item.added_by}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="hidden md:flex items-center gap-3 text-zinc-600">
                <ListMusic className="w-3.5 h-3.5" />
                <span className="text-[10px] font-bold uppercase tracking-[0.3em]">
                  Up Next
                </span>
                <span className="text-[11px] text-zinc-500">
                  Antrean kosong — minta teman scan QR buat nambah lagu
                </span>
              </div>
            )}

            {/* Progress bar */}
            <div className="flex items-center gap-3 sm:gap-4">
              <span className="text-[11px] font-mono text-zinc-400 tabular-nums w-12 shrink-0">
                {formatTime(progress.current)}
              </span>
              <input
                type="range"
                min={0}
                max={progress.duration || 100}
                step={0.5}
                value={progress.current}
                onChange={(e) => handleTvSeek(Number(e.target.value))}
                style={{
                  background: `linear-gradient(to right, ${accentColor} ${progressPercent}%, rgba(255,255,255,0.14) ${progressPercent}%)`,
                  accentColor,
                }}
                className="flex-1 h-1 rounded-full appearance-none cursor-pointer outline-none"
              />
              <span className="text-[11px] font-mono text-zinc-400 tabular-nums w-12 text-right shrink-0">
                {progress.duration > 0
                  ? `-${formatTime(Math.max(0, progress.duration - progress.current))}`
                  : '00:00'}
              </span>
            </div>

            {/* Kontrol utama + QR besar */}
            <div className="flex items-end justify-between gap-3 sm:gap-4">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                {activeSpeaker && (
                  <span className="hidden sm:flex items-center gap-2 rounded-full border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 animate-pulse shrink-0">
                    <Mic className="w-3.5 h-3.5 text-rose-400" />
                    <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-rose-200">
                      {activeSpeaker} pegang mic
                    </span>
                  </span>
                )}

                {isHost && (
                  <div className="hidden sm:flex items-center gap-2.5 bg-black/40 border border-white/10 rounded-full pl-2.5 pr-3.5 py-1.5 shrink-0">
                    <button
                      onClick={handleToggleMute}
                      title={isMuted ? 'Bunyikan musik' : 'Bisukan musik'}
                      className="transition active:scale-90"
                    >
                      {isMuted || volume === 0 ? (
                        <VolumeX className="w-4 h-4 text-rose-400" />
                      ) : (
                        <Volume2 className="w-4 h-4 text-zinc-300" />
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={isMuted ? 0 : volume}
                      onChange={(e) => handleVolumeChange(Number(e.target.value))}
                      style={{ accentColor }}
                      className="w-20 h-1 rounded-full appearance-none cursor-pointer bg-white/15"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 sm:gap-3 md:gap-4 shrink-0 self-center">
                <button
                  onClick={() => handleTvSeek(progress.current - 10)}
                  title="Mundur 10 detik (←)"
                  className="p-2.5 sm:p-3 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 transition active:scale-90"
                >
                  <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
                <button
                  onClick={handleTogglePlay}
                  title={isPaused ? 'Putar (Spasi)' : 'Jeda (Spasi)'}
                  style={{
                    backgroundColor: accentColor,
                    boxShadow: `0 0 ${Math.round(18 + bassGlow * 40)}px ${accentColor}4d`,
                  }}
                  className="p-3 sm:p-4 rounded-full text-zinc-950 hover:scale-105 active:scale-95 transition shadow-xl"
                >
                  {isPaused ? (
                    <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
                  ) : (
                    <Pause className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
                  )}
                </button>
                {isHost && (
                  <button
                    onClick={triggerCrossfadeNext}
                    title="Skip ke lagu berikutnya"
                    className="p-2.5 sm:p-3 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 transition active:scale-90"
                  >
                    <SkipForward className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                )}
              </div>

              <div className="hidden lg:flex items-center gap-3.5 flex-1 justify-end min-w-0">
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-zinc-400">
                    Scan untuk request
                  </p>
                  <p
                    style={{ color: accentColor }}
                    className="text-base font-mono font-bold tracking-[0.3em] mt-0.5"
                  >
                    {code}
                  </p>
                </div>
                <div className="bg-white rounded-2xl p-2.5 shadow-2xl border border-white/20 shrink-0">
                  <QRCodeSVG value={roomUrl} size={88} level="M" />
                </div>
              </div>
            </div>

            <p className="hidden lg:block text-center text-[10px] uppercase tracking-[0.25em] text-zinc-600">
              Spasi: play/pause • ←/→: geser 10 detik • F: layar penuh • Esc: keluar
            </p>
          </footer>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return createPortal(modalContent, document.body);
}