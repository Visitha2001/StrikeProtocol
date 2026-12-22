'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useGameStore } from '@/store/gameStore';
import { SettingsModal } from './SettingsModal';
import { Team } from '@/game/types';
import {
  Copy,
  Home,
  Play,
  RotateCcw,
  Settings,
  Shield,
  ShoppingBag,
  Swords,
} from 'lucide-react';

interface PauseMenuProps {
  onResume: () => void;
  onRestart: () => void;
  onOpenBuyMenu: () => void;
  onSwitchTeam: (team: Team) => void;
}

export function PauseMenu({ onResume, onRestart, onOpenBuyMenu, onSwitchTeam }: PauseMenuProps) {
  const pauseMenuOpen = useGameStore((s) => s.pauseMenuOpen);
  const buyMenuOpen = useGameStore((s) => s.buyMenuOpen);
  const phase = useGameStore((s) => s.phase);
  const team = useGameStore((s) => s.team);
  const settingsOpen = useGameStore((s) => s.settingsOpen);
  const ctScore = useGameStore((s) => s.ctScore);
  const tScore = useGameStore((s) => s.tScore);
  const roundNumber = useGameStore((s) => s.roundNumber);
  const roomCode = useGameStore((s) => s.roomCode);
  const setHUD = useGameStore((s) => s.setHUD);
  const [copied, setCopied] = useState(false);

  if (!pauseMenuOpen || buyMenuOpen || phase === 'MATCH_END') return null;

  const copyCode = () => {
    if (!roomCode) return;
    navigator.clipboard?.writeText(roomCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <>
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
        <div className="cs-panel w-full max-w-sm rounded-2xl border border-slate-700/80 p-6 shadow-2xl">
          <div className="text-center border-b border-slate-800 pb-4 mb-5">
            <div className="text-[10px] font-black uppercase tracking-[0.28em] text-amber-400">
              Match Paused
            </div>
            <h2 className="mt-1 text-2xl font-black tracking-wider text-white">
              de_neon_district
            </h2>
            <div className="mt-2 flex items-center justify-center gap-3 text-sm font-black tabular-nums">
              <span className="text-sky-400">CT {ctScore}</span>
              <span className="text-slate-600">•</span>
              <span className="text-slate-300">RND {roundNumber}</span>
              <span className="text-slate-600">•</span>
              <span className="text-amber-400">{tScore} T</span>
            </div>

            {roomCode && (
              <button
                type="button"
                onClick={copyCode}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] font-mono font-bold text-amber-300 hover:border-amber-400/60 cursor-pointer"
              >
                <Copy className="h-3 w-3" />
                {copied ? 'Copied!' : `Room: ${roomCode}`}
              </button>
            )}
          </div>

          {/* Live Team Switch (PvP rooms) */}
          <div className="mb-3">
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1.5 text-center">
              Switch Team
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSwitchTeam('CT')}
                className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-black uppercase tracking-wider transition cursor-pointer ${
                  team === 'CT'
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:border-cyan-400/50 hover:text-white'
                }`}
              >
                <Shield className="h-3.5 w-3.5" /> CT
              </button>
              <button
                type="button"
                onClick={() => onSwitchTeam('T')}
                className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-black uppercase tracking-wider transition cursor-pointer ${
                  team === 'T'
                    ? 'border-rose-400 bg-rose-500/20 text-rose-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:border-rose-400/50 hover:text-white'
                }`}
              >
                <Swords className="h-3.5 w-3.5" /> T
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-black uppercase tracking-wider text-slate-950 transition hover:bg-amber-400 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              Resume Match
            </button>

            <button
              type="button"
              onClick={() => setHUD({ settingsOpen: true })}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-sm font-bold text-white transition hover:border-sky-400/60 hover:bg-slate-800 cursor-pointer"
            >
              <Settings className="h-4 w-4 text-sky-400" />
              Settings (Graphics / FOV)
            </button>

            <button
              type="button"
              onClick={onOpenBuyMenu}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-sm font-bold text-white transition hover:border-amber-400/60 hover:bg-slate-800 cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4 text-amber-400" />
              Buy Menu (B)
            </button>

            <button
              type="button"
              onClick={onRestart}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-sm font-bold text-slate-200 transition hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Restart Match
            </button>

            <Link
              href="/"
              className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 py-2.5 text-sm font-bold text-red-300 transition hover:bg-red-500/20"
            >
              <Home className="h-4 w-4" />
              Return to Lobby
            </Link>
          </div>
        </div>
      </div>

      <SettingsModal open={settingsOpen} onClose={() => setHUD({ settingsOpen: false })} />
    </>
  );
}
