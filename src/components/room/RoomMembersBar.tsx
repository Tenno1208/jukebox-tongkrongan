'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Users, Crown, Mic, Radio, SlidersHorizontal } from 'lucide-react';

interface RoomMember {
  name: string;
  isHost: boolean;
}

interface RoomMembersBarProps {
  members: RoomMember[];
  activeSpeaker: string | null;
  accentColor: string;
  cardSkinClass: string;
  crossfadeRatio: number | null;
  djSubtitle: string;
}

export default function RoomMembersBar({
  members,
  activeSpeaker,
  accentColor,
  cardSkinClass,
  crossfadeRatio,
  djSubtitle,
}: RoomMembersBarProps) {
  return (
    <>
      {/* Bar anggota + speaker aktif */}
      <section
        className={`rounded-2xl px-3 sm:px-4 py-2.5 sm:py-3 flex items-center gap-3 overflow-x-auto no-scrollbar ${cardSkinClass}`}
      >
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1.5 text-xs font-medium opacity-75 shrink-0">
            <Users className="w-3.5 h-3.5" style={{ color: accentColor }} />
            <span>({members.length}):</span>
          </div>
          {members.map((member, index) => (
            <span
              key={`${member.name}-${index}`}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium shrink-0 ${
                member.isHost
                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  : 'bg-black/30 border border-white/10'
              }`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: accentColor }}
              />
              {member.name}
              {member.isHost && <Crown className="w-3 h-3 text-amber-400" />}
            </span>
          ))}
        </div>

        {activeSpeaker && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs font-semibold shrink-0 animate-pulse">
            <Mic className="w-3.5 h-3.5 text-rose-400" />
            <span className="truncate max-w-[100px]">{activeSpeaker}</span> pegang Mic
          </span>
        )}
      </section>

      <AnimatePresence>
        {crossfadeRatio !== null && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className={`rounded-2xl px-4 py-2.5 flex items-center justify-between gap-4 shadow-xl ${cardSkinClass}`}
          >
            <span className="text-[11px] font-mono font-bold opacity-70 shrink-0">
              DECK A
            </span>
            <div className="flex-1 flex flex-col items-center gap-1 min-w-0">
              <span
                style={{ color: accentColor }}
                className="text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1"
              >
                <SlidersHorizontal className="w-3 h-3" />
                DJ Crossfading...
              </span>
              <div className="w-full h-1.5 bg-black/50 rounded-full relative overflow-hidden">
                <div
                  style={{
                    left: `${crossfadeRatio}%`,
                    backgroundColor: accentColor,
                  }}
                  className="w-4 h-full rounded-full absolute -translate-x-1/2 transition-all duration-150"
                />
              </div>
            </div>
            <span
              style={{ color: accentColor }}
              className="text-[11px] font-mono font-bold shrink-0"
            >
              DECK B
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {djSubtitle && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className={`rounded-2xl p-3.5 flex items-start gap-3 shadow-lg ${cardSkinClass}`}
          >
            <Radio
              className="w-5 h-5 shrink-0 mt-0.5 animate-pulse"
              style={{ color: accentColor }}
            />
            <div className="text-xs sm:text-sm leading-relaxed">
              <span className="font-bold mr-1.5" style={{ color: accentColor }}>
                AI DJ:
              </span>
              “{djSubtitle}”
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}