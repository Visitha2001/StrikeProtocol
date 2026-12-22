'use client';

import { useEffect, useRef } from 'react';
import { GameEngine } from '@/game/engine';
import { GameMode, Team } from '@/game/types';
import { useGameStore } from '@/store/gameStore';
import { Play } from 'lucide-react';

interface GameCanvasProps {
  playerName: string;
  team: Team;
  mode: GameMode;
  roomCode: string;
  botsPerTeam: number;
  maxRounds: number;
  onEngineReady?: (engine: GameEngine | null) => void;
}

export function GameCanvas({
  playerName,
  team,
  mode,
  roomCode,
  botsPerTeam,
  maxRounds,
  onEngineReady,
}: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const isLocked = useGameStore((s) => s.isLocked);
  const hasDeployed = useGameStore((s) => s.hasDeployed);
  const buyMenuOpen = useGameStore((s) => s.buyMenuOpen);
  const pauseMenuOpen = useGameStore((s) => s.pauseMenuOpen);
  const phase = useGameStore((s) => s.phase);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const engine = new GameEngine({
      container: el,
      playerName,
      team,
      mode,
      roomCode,
      botsPerTeam,
      maxRounds,
    });
    engineRef.current = engine;
    onEngineReady?.(engine);

    return () => {
      onEngineReady?.(null);
      engine.dispose();
      engineRef.current = null;
    };
  }, [playerName, team, mode, roomCode, botsPerTeam, maxRounds, onEngineReady]);

  const showInitialDeploy = !isLocked && !hasDeployed && !buyMenuOpen && !pauseMenuOpen && phase !== 'MATCH_END';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950 select-none">
      <div ref={containerRef} className="h-full w-full" />

      {showInitialDeploy && (
        <button
          type="button"
          onClick={() => engineRef.current?.requestPointerLock()}
          className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/60 backdrop-blur-[3px] transition hover:bg-slate-950/50 cursor-pointer"
        >
          <div className="cs-panel flex flex-col items-center gap-4 rounded-xl px-10 py-8 shadow-2xl border border-amber-400/30">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/20 text-amber-400 border border-amber-400/40">
              <Play className="h-7 w-7 ml-0.5" />
            </div>
            <div className="text-center">
              <h2 className="text-2xl font-black tracking-wider text-white">
                CLICK TO DEPLOY
              </h2>
              <p className="mt-1 text-xs uppercase tracking-widest text-slate-400">
                WASD Move · Shift Walk · Ctrl Crouch · B Buy · E Plant/Defuse · ESC Pause
              </p>
            </div>
            <div className="mt-2 flex flex-wrap justify-center gap-2 text-[11px] font-semibold text-slate-300">
              <span className="rounded bg-slate-800/90 px-2.5 py-1 border border-slate-700">1-6 Weapons &amp; Grenades</span>
              <span className="rounded bg-slate-800/90 px-2.5 py-1 border border-slate-700">T Flashlight</span>
              <span className="rounded bg-slate-800/90 px-2.5 py-1 border border-slate-700">V Left-Hand Knife</span>
              <span className="rounded bg-slate-800/90 px-2.5 py-1 border border-slate-700">RMB ADS / Scope</span>
            </div>
          </div>
        </button>
      )}
    </div>
  );
}
