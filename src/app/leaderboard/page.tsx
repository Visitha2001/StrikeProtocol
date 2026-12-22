'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { LeaderboardTable } from '@/components/LeaderboardTable';
import { LeaderboardEntry } from '@/game/types';
import { ArrowLeft, Crosshair, Database, Trophy } from 'lucide-react';

export default function LeaderboardPage() {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [storage, setStorage] = useState<string>('loading');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/leaderboard')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.entries)) setEntries(d.entries);
        if (d.storage) setStorage(d.storage);
      })
      .finally(() => setLoading(false));
  }, []);

  const tierCounts = [
    { label: 'Global Elite', range: '14,000+', color: 'text-amber-300', count: entries.filter((e) => e.tier === 'Global Elite').length },
    { label: 'Legendary Eagle', range: '10,000–13,999', color: 'text-purple-300', count: entries.filter((e) => e.tier === 'Legendary Eagle').length },
    { label: 'Master Guardian', range: '7,000–9,999', color: 'text-sky-300', count: entries.filter((e) => e.tier === 'Master Guardian').length },
    { label: 'Gold Nova', range: '4,000–6,999', color: 'text-emerald-300', count: entries.filter((e) => e.tier === 'Gold Nova').length },
    { label: 'Silver', range: '< 4,000', color: 'text-slate-300', count: entries.filter((e) => e.tier === 'Silver').length },
  ];

  return (
    <main className="min-h-screen tactical-grid bg-[#0a0f18] text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-400">
              <Crosshair className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-wider text-white">
                STRIKE <span className="text-amber-400">PROTOCOL</span>
              </h1>
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                Global CS Rating Rankings
              </p>
            </div>
          </Link>

          <Link
            href="/"
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-slate-200 hover:border-amber-400/60 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Lobby
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-amber-400 mb-1">
              <Trophy className="h-4 w-4" />
              Season 1 Premier Ladder
            </div>
            <h2 className="text-3xl font-black text-white">Global Leaderboard</h2>
          </div>

          <div className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-[11px] font-semibold text-slate-400">
            <Database className="h-3.5 w-3.5 text-sky-400" />
            Storage:{' '}
            <span className="text-slate-200 font-bold uppercase">
              {storage === 'vercel-kv' ? 'Vercel KV (Persistent)' : 'In-Memory Fallback'}
            </span>
          </div>
        </div>

        {/* Tier distribution strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
          {tierCounts.map((t) => (
            <div key={t.label} className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
              <div className={`text-xs font-black ${t.color}`}>{t.label}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">{t.range} ELO</div>
              <div className="text-2xl font-black text-white mt-1 tabular-nums">{t.count}</div>
            </div>
          ))}
        </div>

        {loading ? (
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 py-14 text-center text-sm font-semibold text-slate-400">
            Loading rankings...
          </div>
        ) : (
          <LeaderboardTable entries={entries} />
        )}
      </div>
    </main>
  );
}
