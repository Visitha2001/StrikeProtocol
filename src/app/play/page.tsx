'use client';

import { Suspense, useCallback, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { GameCanvas } from '@/components/GameCanvas';
import { HUD } from '@/components/HUD';
import { Radar } from '@/components/Radar';
import { BuyMenu } from '@/components/BuyMenu';
import { PauseMenu } from '@/components/PauseMenu';
import { Scoreboard } from '@/components/Scoreboard';
import { RoundBanner } from '@/components/RoundBanner';
import { GameEngine } from '@/game/engine';
import { BuyItem, GameMode, Team } from '@/game/types';
import { useGameStore } from '@/store/gameStore';
import { ArrowLeft, Settings, ShoppingBag } from 'lucide-react';

function PlayArena() {
  const params = useSearchParams();
  const engineRef = useRef<GameEngine | null>(null);

  const modeRaw = params.get('mode');
  const mode: GameMode = modeRaw === 'host' || modeRaw === 'client' ? modeRaw : 'solo';
  const team: Team = params.get('team') === 'T' ? 'T' : 'CT';
  const playerName = (params.get('name') || 'Striker').slice(0, 20);
  const roomCode = (params.get('room') || '').toUpperCase().slice(0, 8);
  const botsParam = params.get('bots');
  const botsPerTeam = botsParam !== null && !Number.isNaN(Number(botsParam))
    ? Math.max(0, Math.min(5, Number(botsParam)))
    : 4;
  const roundsRaw = Number(params.get('rounds'));
  const maxRounds = [4, 6, 7, 12, 16, 24].includes(roundsRaw) ? roundsRaw : 7;

  const handleEngineReady = useCallback((engine: GameEngine | null) => {
    engineRef.current = engine;
  }, []);

  const handleBuy = useCallback((item: BuyItem) => {
    engineRef.current?.buyItem(item);
  }, []);

  const handleSwitchTeam = useCallback((nextTeam: Team) => {
    engineRef.current?.switchTeam(nextTeam);
  }, []);

  const handleCloseBuy = useCallback(() => {
    useGameStore.getState().setHUD({ buyMenuOpen: false });
    engineRef.current?.requestPointerLock();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resumeFromPause();
  }, []);

  const handleRestart = useCallback(() => {
    engineRef.current?.restartMatch();
    engineRef.current?.requestPointerLock();
  }, []);

  const handleOpenBuyFromPause = useCallback(() => {
    useGameStore.getState().setHUD({ pauseMenuOpen: false, buyMenuOpen: true });
  }, []);

  const handleOpenSettings = useCallback(() => {
    if (document.pointerLockElement) document.exitPointerLock();
    useGameStore.getState().setHUD({ pauseMenuOpen: true, settingsOpen: true, buyMenuOpen: false });
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950">
      <GameCanvas
        playerName={playerName}
        team={team}
        mode={mode}
        roomCode={roomCode}
        botsPerTeam={botsPerTeam}
        maxRounds={maxRounds}
        onEngineReady={handleEngineReady}
      />

      <Radar />
      <HUD />
      <Scoreboard />
      <BuyMenu onBuy={handleBuy} onClose={handleCloseBuy} />
      <PauseMenu
        onResume={handleResume}
        onRestart={handleRestart}
        onOpenBuyMenu={handleOpenBuyFromPause}
        onSwitchTeam={handleSwitchTeam}
      />
      <RoundBanner onRestart={handleRestart} />

      {/* Subtle quick-access corner bar */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 opacity-80 hover:opacity-100 transition">
        <button
          type="button"
          onClick={() => engineRef.current?.toggleBuyMenu()}
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/85 px-3 py-1.5 text-[11px] font-bold text-amber-300 hover:bg-slate-900 cursor-pointer"
        >
          <ShoppingBag className="h-3.5 w-3.5" />
          Buy (B)
        </button>
        <button
          type="button"
          onClick={handleOpenSettings}
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/85 px-3 py-1.5 text-[11px] font-bold text-sky-300 hover:bg-slate-900 cursor-pointer"
        >
          <Settings className="h-3.5 w-3.5" />
          Settings
        </button>
        <Link
          href="/"
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/85 px-3 py-1.5 text-[11px] font-bold text-slate-300 hover:bg-slate-900 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Lobby
        </Link>
      </div>
    </div>
  );
}

export default function PlayPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-screen items-center justify-center bg-[#0a0f18] text-sm font-bold uppercase tracking-widest text-slate-400">
          Loading de_neon_district...
        </div>
      }
    >
      <PlayArena />
    </Suspense>
  );
}
