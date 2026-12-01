'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Volume2, Hand } from 'lucide-react';

type VibeSkin = 'aurora' | 'winamp' | 'cafe';

interface FloatingReaction {
  id: string;
  emoji: string;
  left: number;
}

interface RoomBackgroundProps {
  vibeSkin: VibeSkin;
  partyMode: boolean;
  isPaused: boolean;
  auroraColors: [string, string, string];
  accentColor: string;
  beatFlash: boolean;
  reactions: FloatingReaction[];
  soundToast: string;
  detectedGesture: string;
  isHost: boolean;
  gestureEnabled: boolean;
  webcamVideoRef: React.RefObject<HTMLVideoElement | null>;
}

export default function RoomBackground({
  vibeSkin,
  partyMode,
  isPaused,
  auroraColors,
  accentColor,
  beatFlash,
  reactions,
  soundToast,
  detectedGesture,
  isHost,
  gestureEnabled,
  webcamVideoRef,
}: RoomBackgroundProps) {
  return (
    <>
      {vibeSkin === 'aurora' && (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-35">
          <motion.div
            animate={{
              x: isPaused ? 0 : ['-10%', '18%', '-5%', '-10%'],
              y: isPaused ? 0 : ['-8%', '14%', '22%', '-8%'],
              scale: isPaused ? 1 : [1, 1.25, 0.95, 1],
            }}
            transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
            style={{ backgroundColor: auroraColors[0] }}
            className="absolute -top-24 -left-24 w-[28rem] h-[28rem] rounded-full blur-[110px] transition-colors duration-1000"
          />
          <motion.div
            animate={{
              x: isPaused ? 0 : ['12%', '-18%', '8%', '12%'],
              y: isPaused ? 0 : ['15%', '-10%', '20%', '15%'],
              scale: isPaused ? 1 : [1.1, 0.9, 1.25, 1.1],
            }}
            transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
            style={{ backgroundColor: auroraColors[1] }}
            className="absolute top-1/4 -right-24 w-[26rem] h-[26rem] rounded-full blur-[120px] transition-colors duration-1000"
          />
          <motion.div
            animate={{
              x: isPaused ? 0 : ['-15%', '12%', '-8%', '-15%'],
              y: isPaused ? 0 : ['10%', '-15%', '5%', '10%'],
              scale: isPaused ? 1 : [0.95, 1.2, 1, 0.95],
            }}
            transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
            style={{ backgroundColor: auroraColors[2] }}
            className="absolute bottom-10 left-1/4 w-[24rem] h-[24rem] rounded-full blur-[115px] transition-colors duration-1000"
          />
        </div>
      )}

      {vibeSkin === 'cafe' && (
        <div
          className="pointer-events-none fixed inset-0 z-0 opacity-30 blur-3xl"
          style={{
            background:
              'radial-gradient(circle at 50% 15%, #d97706 0%, #78350f 45%, transparent 75%)',
          }}
        />
      )}

      {beatFlash && (
        <div
          style={{ backgroundColor: accentColor }}
          className="pointer-events-none fixed inset-0 z-40 opacity-25 transition-opacity duration-150"
        />
      )}

      {partyMode && (
        <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
          <motion.div
            animate={{
              backgroundColor: [
                'rgba(236, 72, 153, 0.35)',
                'rgba(6, 182, 212, 0.35)',
                'rgba(168, 85, 247, 0.38)',
                'rgba(16, 185, 129, 0.35)',
                'rgba(245, 158, 11, 0.35)',
              ],
            }}
            transition={{ duration: 3.5, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-0"
          />
          <motion.div
            animate={{
              rotate: [0, 360],
              scale: [1.1, 1.35, 1.1],
            }}
            transition={{
              rotate: { duration: 7, repeat: Infinity, ease: 'linear' },
              scale: { duration: 1.2, repeat: Infinity, ease: 'easeInOut' },
            }}
            className="absolute -inset-32 opacity-75 blur-2xl mix-blend-screen bg-[conic-gradient(from_0deg,transparent_0deg,#ff0080_45deg,transparent_90deg,#00f0ff_180deg,transparent_225deg,#a855f7_315deg,transparent_360deg)]"
          />
        </div>
      )}

      <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
        <AnimatePresence>
          {reactions.map((r) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 1, y: '90vh', scale: 0.7 }}
              animate={{ opacity: 0, y: '15vh', scale: 1.5 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.3, ease: 'easeOut' }}
              style={{ left: `${r.left}%` }}
              className="absolute text-4xl"
            >
              {r.emoji}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {(soundToast || detectedGesture) && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-zinc-900/90 border border-fuchsia-400/50 backdrop-blur-md text-fuchsia-100 text-xs font-semibold flex items-center gap-2 shadow-2xl max-w-[90vw]"
          >
            {detectedGesture ? (
              <>
                <Hand className="w-4 h-4 text-emerald-400 animate-bounce shrink-0" />
                <span>Air-DJ: {detectedGesture}</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-fuchsia-300 animate-bounce shrink-0" />
                <span>{soundToast}</span>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {isHost && gestureEnabled && (
        <div className="fixed top-16 right-4 z-50 w-32 sm:w-36 rounded-2xl overflow-hidden border-2 border-emerald-400/70 bg-black shadow-2xl">
          <video
            ref={webcamVideoRef}
            muted
            playsInline
            className="w-full h-24 object-cover -scale-x-100"
          />
          <div className="bg-zinc-950/90 px-2 py-1 text-[10px] text-center text-emerald-300 font-medium truncate">
            {detectedGesture || '✋ ✌️ 👎 🤘 Aktif'}
          </div>
        </div>
      )}
    </>
  );
}