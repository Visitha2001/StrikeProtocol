'use client';

import { useGameStore } from '@/store/gameStore';
import { Skull } from 'lucide-react';

export function Scoreboard() {
  const open = useGameStore((s) => s.scoreboardOpen);
  const players = useGameStore((s) => s.players);
  const ctScore = useGameStore((s) => s.ctScore);
  const tScore = useGameStore((s) => s.tScore);
  const roundNumber = useGameStore((s) => s.roundNumber);
  const localId = useGameStore((s) => s.localId);

  if (!open) return null;

  const ctPlayers = players.filter((p) => p.team === 'CT').sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  const tPlayers = players.filter((p) => p.team === 'T').sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);

  const renderTable = (label: string, score: number, list: typeof players, accent: 'sky' | 'amber') => (
    <div className="overflow-hidden rounded-xl border border-slate-700/70 bg-slate-900/75">
      <div
        className={`flex items-center justify-between px-4 py-2 ${
          accent === 'sky' ? 'bg-sky-500/20 text-sky-300' : 'bg-amber-500/20 text-amber-300'
        }`}
      >
        <span className="text-xs font-black uppercase tracking-widest">{label}</span>
        <span className="text-xl font-black tabular-nums">{score}</span>
      </div>
      <table className="w-full text-left text-xs">
        <thead className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
          <tr>
            <th className="py-2 pl-4">Player</th>
            <th className="py-2 text-center">K</th>
            <th className="py-2 text-center">D</th>
            <th className="py-2 text-center">HS%</th>
            <th className="py-2 text-center">ADR</th>
            <th className="py-2 text-right pr-4">Money</th>
          </tr>
        </thead>
        <tbody>
          {list.map((p) => {
            const hsPct = p.kills > 0 ? Math.round((p.headshots / p.kills) * 100) : 0;
            const adr = Math.round(p.damage / Math.max(1, roundNumber));
            const isMe = p.id === localId;
            return (
              <tr
                key={p.id}
                className={`border-b border-slate-800/60 last:border-0 ${
                  isMe ? 'bg-white/10 font-bold text-white' : p.alive ? 'text-slate-200' : 'text-slate-500'
                }`}
              >
                <td className="py-2 pl-4 flex items-center gap-2">
                  {!p.alive && <Skull className="h-3.5 w-3.5 text-slate-500" />}
                  <span>{p.name}</span>
                  {p.hasBomb && (
                    <span className="rounded bg-red-500/25 px-1 text-[9px] font-black text-red-300">C4</span>
                  )}
                </td>
                <td className="py-2 text-center tabular-nums">{p.kills}</td>
                <td className="py-2 text-center tabular-nums">{p.deaths}</td>
                <td className="py-2 text-center tabular-nums">{hsPct}%</td>
                <td className="py-2 text-center tabular-nums">{adr}</td>
                <td className="py-2 text-right pr-4 text-emerald-400 tabular-nums">${p.money}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center bg-slate-950/55 p-6 backdrop-blur-[2px]">
      <div className="cs-panel w-full max-w-3xl rounded-2xl p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-lg font-black tracking-wider text-white">STRIKE PROTOCOL — de_neon_district</h3>
            <p className="text-[11px] uppercase tracking-widest text-slate-400">Round {roundNumber}</p>
          </div>
          <div className="text-xs font-bold text-slate-300">
            <span className="text-sky-400">CT {ctScore}</span>
            <span className="mx-2 text-slate-500">:</span>
            <span className="text-amber-400">{tScore} T</span>
          </div>
        </div>
        <div className="flex flex-col gap-4">
          {renderTable('Counter-Terrorists', ctScore, ctPlayers, 'sky')}
          {renderTable('Terrorists', tScore, tPlayers, 'amber')}
        </div>
      </div>
    </div>
  );
}
