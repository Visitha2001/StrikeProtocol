'use client';

import { useMemo, useState } from 'react';
import { LeaderboardEntry } from '@/game/types';
import { Search, Shield, Trophy } from 'lucide-react';

interface LeaderboardTableProps {
  entries: LeaderboardEntry[];
  compact?: boolean;
}

function tierBadgeClass(tier: string): string {
  switch (tier) {
    case 'Global Elite':
      return 'bg-amber-500/20 text-amber-300 border-amber-400/50';
    case 'Legendary Eagle':
      return 'bg-purple-500/20 text-purple-300 border-purple-400/40';
    case 'Master Guardian':
      return 'bg-sky-500/20 text-sky-300 border-sky-400/40';
    case 'Gold Nova':
      return 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40';
    default:
      return 'bg-slate-700/40 text-slate-300 border-slate-600/50';
  }
}

export function LeaderboardTable({ entries, compact = false }: LeaderboardTableProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? entries.filter((e) => e.playerName.toLowerCase().includes(q) || e.tier.toLowerCase().includes(q)) : entries;
    return compact ? list.slice(0, 5) : list;
  }, [entries, query, compact]);

  return (
    <div className="w-full">
      {!compact && (
        <div className="mb-4 relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search player or tier..."
            className="w-full rounded-lg border border-slate-700 bg-slate-900/90 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
          />
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/70">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 bg-slate-900/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <tr>
              <th className="py-3 pl-4">Rank</th>
              <th className="py-3">Operative</th>
              <th className="py-3">CS Rating</th>
              {!compact && <th className="py-3">Tier</th>}
              <th className="py-3 text-center">K/D</th>
              {!compact && <th className="py-3 text-center">HS%</th>}
              <th className="py-3 pr-4 text-right">Win Rate</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((entry, idx) => {
              const rank = idx + 1;
              const kd = (entry.kills / Math.max(1, entry.deaths)).toFixed(2);
              const hs = entry.kills > 0 ? Math.round((entry.headshots / entry.kills) * 100) : 0;
              const wr = entry.matches > 0 ? Math.round((entry.wins / entry.matches) * 100) : 0;

              return (
                <tr key={entry.id} className="border-b border-slate-800/60 last:border-0 hover:bg-slate-900/60">
                  <td className="py-3 pl-4 font-black tabular-nums">
                    {rank === 1 ? (
                      <span className="inline-flex items-center gap-1 text-amber-400">
                        <Trophy className="h-4 w-4" /> 1
                      </span>
                    ) : rank === 2 ? (
                      <span className="text-slate-300">#2</span>
                    ) : rank === 3 ? (
                      <span className="text-orange-400">#3</span>
                    ) : (
                      <span className="text-slate-500">#{rank}</span>
                    )}
                  </td>
                  <td className="py-3 font-bold text-white">{entry.playerName}</td>
                  <td className="py-3 font-black tabular-nums text-sky-400">
                    {entry.elo.toLocaleString()}
                  </td>
                  {!compact && (
                    <td className="py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold ${tierBadgeClass(
                          entry.tier
                        )}`}
                      >
                        <Shield className="h-3 w-3" />
                        {entry.tier}
                      </span>
                    </td>
                  )}
                  <td className="py-3 text-center font-semibold tabular-nums text-slate-200">{kd}</td>
                  {!compact && (
                    <td className="py-3 text-center font-semibold tabular-nums text-amber-300">{hs}%</td>
                  )}
                  <td className="py-3 pr-4 text-right font-semibold tabular-nums text-emerald-400">{wr}%</td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={compact ? 5 : 7} className="py-8 text-center text-slate-500">
                  No matching players found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
