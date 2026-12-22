'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useGameStore } from '@/store/gameStore';
import { CheckCircle2, RotateCcw, Trophy } from 'lucide-react';

interface RoundBannerProps {
  onRestart: () => void;
}

export function RoundBanner({ onRestart }: RoundBannerProps) {
  const announcement = useGameStore((s) => s.announcement);
  const phase = useGameStore((s) => s.phase);
  const matchWinner = useGameStore((s) => s.matchWinner);
  const team = useGameStore((s) => s.team);
  const ctScore = useGameStore((s) => s.ctScore);
  const tScore = useGameStore((s) => s.tScore);
  const roundNumber = useGameStore((s) => s.roundNumber);
  const players = useGameStore((s) => s.players);
  const localId = useGameStore((s) => s.localId);
  const playerName = useGameStore((s) => s.playerName);

  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{ elo: number; delta: number; rank: number; tier: string } | null>(null);
  const [submitError, setSubmitError] = useState('');

  if (phase === 'MATCH_END' && matchWinner) {
    const me = players.find((p) => p.id === localId);
    const won = matchWinner === team;
    const hsPct = me && me.kills > 0 ? Math.round((me.headshots / me.kills) * 100) : 0;
    const adr = me ? Math.round(me.damage / Math.max(1, roundNumber)) : 0;

    const handleSubmit = async () => {
      if (!me || submitting || submitResult) return;
      setSubmitting(true);
      setSubmitError('');
      try {
        const res = await fetch('/api/leaderboard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerName: playerName || me.name,
            kills: me.kills,
            deaths: me.deaths,
            assists: me.assists,
            headshots: me.headshots,
            damage: me.damage,
            won,
            team,
          }),
        });
        if (!res.ok) throw new Error('Failed to submit');
        const data = await res.json();
        setSubmitResult({
          elo: data.entry.elo,
          delta: data.delta,
          rank: data.rank,
          tier: data.entry.tier,
        });
      } catch {
        setSubmitError('Could not save score. Try again.');
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
        <div className="cs-panel w-full max-w-lg rounded-2xl border border-amber-400/40 p-8 text-center shadow-2xl">
          <div className={`text-xs font-black uppercase tracking-[0.3em] ${won ? 'text-emerald-400' : 'text-red-400'}`}>
            Match Complete
          </div>
          <h2 className="mt-2 text-4xl font-black tracking-wider text-white">
            {won ? 'VICTORY' : 'DEFEAT'}
          </h2>
          <div className="mt-2 text-2xl font-black tabular-nums">
            <span className="text-sky-400">CT {ctScore}</span>
            <span className="mx-3 text-slate-600">—</span>
            <span className="text-amber-400">{tScore} T</span>
          </div>

          <div className="mt-6 grid grid-cols-4 gap-2">
            <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-3">
              <div className="text-[10px] font-bold uppercase text-slate-400">Kills</div>
              <div className="text-2xl font-black text-white">{me?.kills ?? 0}</div>
            </div>
            <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-3">
              <div className="text-[10px] font-bold uppercase text-slate-400">Deaths</div>
              <div className="text-2xl font-black text-white">{me?.deaths ?? 0}</div>
            </div>
            <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-3">
              <div className="text-[10px] font-bold uppercase text-slate-400">HS%</div>
              <div className="text-2xl font-black text-amber-400">{hsPct}%</div>
            </div>
            <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-3">
              <div className="text-[10px] font-bold uppercase text-slate-400">ADR</div>
              <div className="text-2xl font-black text-sky-400">{adr}</div>
            </div>
          </div>

          {submitResult ? (
            <div className="mt-5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3 text-sm text-emerald-200 flex items-center justify-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              <span>
                Rank #{submitResult.rank} · <strong>{submitResult.elo.toLocaleString()} ELO</strong> (
                {submitResult.delta >= 0 ? `+${submitResult.delta}` : submitResult.delta}) · {submitResult.tier}
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-black uppercase tracking-wider text-slate-950 transition hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
            >
              <Trophy className="h-4 w-4" />
              {submitting ? 'Submitting...' : 'Submit to Global Leaderboard'}
            </button>
          )}
          {submitError && <p className="mt-2 text-xs text-red-400">{submitError}</p>}

          <div className="mt-4 flex gap-3">
            <button
              type="button"
              onClick={onRestart}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-700 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
            <Link
              href="/leaderboard"
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/15 px-4 py-2.5 text-sm font-bold text-sky-300 hover:bg-sky-500/25"
            >
              View Leaderboard
            </Link>
          </div>
          <Link href="/" className="mt-4 inline-block text-xs font-semibold text-slate-400 hover:text-white">
            ← Return to Lobby
          </Link>
        </div>
      </div>
    );
  }

  if (!announcement) return null;

  return (
    <div className="pointer-events-none fixed left-1/2 top-24 z-20 -translate-x-1/2">
      <div
        className={`rounded-lg border px-6 py-2 text-sm font-black uppercase tracking-[0.18em] shadow-2xl backdrop-blur-md ${
          announcement.includes('COUNTER-TERRORISTS')
            ? 'border-sky-400/60 bg-sky-950/85 text-sky-200'
            : announcement.includes('TERRORISTS') || announcement.includes('PLANTED')
            ? 'border-amber-400/60 bg-amber-950/85 text-amber-200'
            : 'border-slate-600/70 bg-slate-950/85 text-white'
        }`}
      >
        {announcement}
      </div>
    </div>
  );
}
