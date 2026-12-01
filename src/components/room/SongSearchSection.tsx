'use client';

import React from 'react';

interface SearchResult {
  youtube_id: string;
  title: string;
  channel: string;
  duration: string;
}

interface SongSearchSectionProps {
  accentColor: string;
  cardSkinClass: string;
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  setSearchResults: (items: SearchResult[]) => void;
  searching: boolean;
  handleSearch: (e: React.FormEvent) => void;
  dedicationInput: string;
  setDedicationInput: (val: string) => void;
  searchResults: SearchResult[];
  addSongToQueue: (youtubeId: string, title: string) => void;
  getPosterUrl: (youtubeId: string) => string;
}

export default function SongSearchSection({
  accentColor,
  cardSkinClass,
  searchQuery,
  setSearchQuery,
  setSearchResults,
  searching,
  handleSearch,
  dedicationInput,
  setDedicationInput,
  searchResults,
  addSongToQueue,
  getPosterUrl,
}: SongSearchSectionProps) {
  return (
    <section className={`${cardSkinClass} rounded-3xl p-4 sm:p-6 space-y-4`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs sm:text-sm uppercase tracking-[0.16em] font-medium text-zinc-300">
          Tambah Lagu ke Antrean
        </h2>
        {searching && (
          <span className="text-[11px] text-zinc-400 animate-pulse">Mencari...</span>
        )}
      </div>

      <form onSubmit={handleSearch} className="space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Judul lagu, penyanyi, atau link YouTube..."
            className="flex-1 rounded-xl bg-black/40 border border-white/[0.09] px-3.5 py-2.5 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-white/25 transition-colors"
          />
          <div className="flex items-center gap-2">
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                }}
                className="px-3 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs text-zinc-400 transition-colors"
              >
                Reset
              </button>
            )}
            <button
              type="submit"
              disabled={searching}
              className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-zinc-950 transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: accentColor }}
            >
              {searching ? 'Mencari' : 'Cari'}
            </button>
          </div>
        </div>

        <input
          type="text"
          value={dedicationInput}
          onChange={(e) => setDedicationInput(e.target.value)}
          placeholder="Titip salam atau pesan singkat (opsional)..."
          className="w-full rounded-xl bg-black/30 border border-white/[0.07] px-3.5 py-2 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-white/20 transition-colors"
        />
      </form>

      {searchResults.length > 0 && (
        <div className="divide-y divide-white/[0.06] rounded-2xl bg-black/35 border border-white/[0.08] overflow-hidden">
          {searchResults.map((item) => (
            <div
              key={item.youtube_id}
              className="flex items-center justify-between gap-3 p-3 hover:bg-white/[0.04] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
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
                    {item.channel} · {item.duration}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => addSongToQueue(item.youtube_id, item.title)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-zinc-950 shrink-0 transition-opacity hover:opacity-90"
                style={{ backgroundColor: accentColor }}
              >
                + Antre
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}