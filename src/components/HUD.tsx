'use client';

import { useEffect, useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import { useSettingsStore } from '@/store/settingsStore';
import { WEAPONS } from '@/game/weapons';
import { Bomb, Eye, Flashlight, Heart, Moon, Shield, Skull, Sun, Sunset, Wifi, Wrench } from 'lucide-react';

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

const CROSSHAIR_HEX: Record<string, string> = {
  cyan: '#22d3ee',
  emerald: '#34d399',
  amber: '#fbbf24',
  white: '#f8fafc',
  red: '#f87171',
};

export function HUD() {
  const hp = useGameStore((s) => s.hp);
  const armor = useGameStore((s) => s.armor);
  const hasHelmet = useGameStore((s) => s.hasHelmet);
  const hasDefuseKit = useGameStore((s) => s.hasDefuseKit);
  const defuseSecondsLeft = useGameStore((s) => s.defuseSecondsLeft);
  const money = useGameStore((s) => s.money);
  const weaponId = useGameStore((s) => s.weaponId);
  const ammo = useGameStore((s) => s.ammo);
  const reserveAmmo = useGameStore((s) => s.reserveAmmo);
  const inventory = useGameStore((s) => s.inventory);
  const hasBomb = useGameStore((s) => s.hasBomb);
  const isDead = useGameStore((s) => s.isDead);
  const isReloading = useGameStore((s) => s.isReloading);
  const isScoped = useGameStore((s) => s.isScoped);
  const isAds = useGameStore((s) => s.isAds);
  const fps = useGameStore((s) => s.fps);
  const timePhase = useGameStore((s) => s.timePhase);
  const flashlightOn = useGameStore((s) => s.flashlightOn);
  const damageFlash = useGameStore((s) => s.damageFlash);
  const damageAngle = useGameStore((s) => s.damageAngle);
  const lastDamageTaken = useGameStore((s) => s.lastDamageTaken);
  const damageBarAlpha = useGameStore((s) => s.damageBarAlpha);
  const spectatingName = useGameStore((s) => s.spectatingName);
  const flashAlpha = useGameStore((s) => s.flashAlpha);
  const spread = useGameStore((s) => s.spread);
  const phase = useGameStore((s) => s.phase);
  const phaseTimer = useGameStore((s) => s.phaseTimer);
  const ctScore = useGameStore((s) => s.ctScore);
  const tScore = useGameStore((s) => s.tScore);
  const roundNumber = useGameStore((s) => s.roundNumber);
  const bombPlantedSite = useGameStore((s) => s.bombPlantedSite);
  const plantProgress = useGameStore((s) => s.plantProgress);
  const defuseProgress = useGameStore((s) => s.defuseProgress);
  const killfeed = useGameStore((s) => s.killfeed);
  const players = useGameStore((s) => s.players);
  const hitmarker = useGameStore((s) => s.hitmarker);
  const roomCode = useGameStore((s) => s.roomCode);
  const networkStatus = useGameStore((s) => s.networkStatus);
  const team = useGameStore((s) => s.team);
  const buyMenuOpen = useGameStore((s) => s.buyMenuOpen);
  const pauseMenuOpen = useGameStore((s) => s.pauseMenuOpen);

  const showFps = useSettingsStore((s) => s.showFps);
  const crosshairColor = useSettingsStore((s) => s.crosshairColor);
  const crosshairSize = useSettingsStore((s) => s.crosshairSize);

  // Delayed crimson "blood drain" trail bar behind live HP
  const [trailHp, setTrailHp] = useState(hp);
  useEffect(() => {
    if (hp >= trailHp) {
      setTrailHp(hp);
      return;
    }
    const timer = setTimeout(() => {
      setTrailHp(hp);
    }, 360);
    return () => clearTimeout(timer);
  }, [hp, trailHp]);

  const wep = WEAPONS[weaponId];
  const ctAlive = players.filter((p) => p.team === 'CT' && p.alive).length;
  const tAlive = players.filter((p) => p.team === 'T' && p.alive).length;
  const gap = Math.max(4, Math.min(28, 4 + spread * 320));
  const retColor = CROSSHAIR_HEX[crosshairColor] || '#22d3ee';
  const showCrosshair = !isDead && !isScoped && !isAds && !buyMenuOpen && !pauseMenuOpen;
  const lowHpGlow = !isDead && hp < 70 ? Math.min(0.68, ((70 - hp) / 70) * 0.68) : 0;
  const borderGlowAlpha = Math.min(1, Math.max(damageFlash, lowHpGlow));
  const bloodOverlayAlpha = !isDead ? Math.min(1, damageFlash * 1.15 + lowHpGlow * 0.9) : 0;
  const showCenterHealthBar = !isDead && (damageBarAlpha > 0.02 || hp < 100);
  const hitIndicatorDeg = (damageAngle * 180) / Math.PI;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {/* Glowing red border gradient when hit or losing HP */}
      {borderGlowAlpha > 0.01 && (
        <div
          className={`fixed inset-0 z-30 transition-opacity duration-75 ${hp <= 30 && !isDead ? 'animate-pulse' : ''}`}
          style={{
            opacity: borderGlowAlpha,
            background:
              'radial-gradient(circle at center, transparent 38%, rgba(185,28,28,0.44) 72%, rgba(239,68,68,0.88) 100%)',
            boxShadow:
              'inset 0 0 120px 36px rgba(220,38,38,0.72), inset 0 0 28px 8px rgba(248,113,113,0.9)',
          }}
        />
      )}

      {/* Organic blood-splatter & crimson mist edge overlay */}
      {bloodOverlayAlpha > 0.05 && (
        <svg
          className="fixed inset-0 z-30 h-full w-full transition-opacity duration-150"
          viewBox="0 0 1000 600"
          preserveAspectRatio="none"
          style={{ opacity: bloodOverlayAlpha }}
        >
          <defs>
            <radialGradient id="bloodEdgeTL" cx="0%" cy="0%" r="45%">
              <stop offset="0%" stopColor="#7f1d1d" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#b91c1c" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#dc2626" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="bloodEdgeTR" cx="100%" cy="0%" r="45%">
              <stop offset="0%" stopColor="#7f1d1d" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#b91c1c" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#dc2626" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="bloodEdgeBL" cx="0%" cy="100%" r="48%">
              <stop offset="0%" stopColor="#7f1d1d" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#b91c1c" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#dc2626" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="bloodEdgeBR" cx="100%" cy="100%" r="48%">
              <stop offset="0%" stopColor="#7f1d1d" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#b91c1c" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#dc2626" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect x="0" y="0" width="1000" height="600" fill="url(#bloodEdgeTL)" />
          <rect x="0" y="0" width="1000" height="600" fill="url(#bloodEdgeTR)" />
          <rect x="0" y="0" width="1000" height="600" fill="url(#bloodEdgeBL)" />
          <rect x="0" y="0" width="1000" height="600" fill="url(#bloodEdgeBR)" />
          {/* Crimson splatter droplets along outer viewport edges */}
          <g fill="#991b1b" opacity="0.72">
            <circle cx="42" cy="58" r="14" />
            <circle cx="78" cy="40" r="6" />
            <circle cx="28" cy="112" r="9" />
            <circle cx="115" cy="24" r="5" />
            <circle cx="945" cy="64" r="16" />
            <circle cx="905" cy="36" r="7" />
            <circle cx="968" cy="128" r="10" />
            <circle cx="882" cy="78" r="4" />
            <circle cx="52" cy="535" r="17" />
            <circle cx="108" cy="560" r="8" />
            <circle cx="32" cy="472" r="10" />
            <circle cx="142" cy="542" r="5" />
            <circle cx="938" cy="528" r="15" />
            <circle cx="892" cy="558" r="9" />
            <circle cx="966" cy="462" r="11" />
            <circle cx="854" cy="522" r="5" />
            <ellipse cx="210" cy="16" rx="34" ry="9" />
            <ellipse cx="790" cy="18" rx="38" ry="10" />
            <ellipse cx="14" cy="295" rx="10" ry="38" />
            <ellipse cx="986" cy="308" rx="10" ry="42" />
          </g>
        </svg>
      )}

      {/* Directional red hit-indicator arc pointing toward attacker */}
      {!isDead && damageFlash > 0.06 && (
        <div
          className="fixed left-1/2 top-1/2 z-30 h-44 w-44 -translate-x-1/2 -translate-y-1/2"
          style={{
            opacity: Math.min(1, damageFlash * 1.25),
            transform: `translate(-50%, -50%) rotate(${hitIndicatorDeg}deg)`,
          }}
        >
          <div
            className="absolute left-1/2 top-0 h-5 w-16 -translate-x-1/2 rounded-b-full bg-gradient-to-b from-red-500 via-rose-500/80 to-transparent shadow-[0_0_20px_rgba(239,68,68,0.95)]"
          />
        </div>
      )}

      {/* Flashbang whiteout */}
      {flashAlpha > 0.01 && (
        <div
          className="fixed inset-0 z-50 bg-white"
          style={{ opacity: Math.min(1, flashAlpha) }}
        />
      )}

      {/* Translucent Futuristic Sniper Scope Overlay */}
      {isScoped && !isDead && (
        <div
          className="fixed inset-0 z-10 flex items-center justify-center"
          style={{
            background:
              'radial-gradient(circle at center, rgba(14,165,233,0.06) 0%, rgba(14,165,233,0.08) 32%, rgba(4,10,22,0.52) 34%, rgba(2,6,18,0.68) 100%)',
          }}
        >
          <div className="relative h-[68vh] w-[68vh] rounded-full border-2 border-cyan-400/70 shadow-[0_0_28px_rgba(34,211,238,0.3)] backdrop-blur-[0px]">
            {/* Outer subtle range ring */}
            <div className="absolute inset-6 rounded-full border border-cyan-300/20" />
            {/* Thin tactical crosshair lines */}
            <div className="absolute left-0 right-0 top-1/2 h-[1px] -translate-y-1/2 bg-cyan-300/75" />
            <div className="absolute bottom-0 top-0 left-1/2 w-[1px] -translate-x-1/2 bg-cyan-300/75" />
            {/* Mil-dot ticks */}
            {[-18, -12, -6, 6, 12, 18].map((pct) => (
              <div
                key={`mx_${pct}`}
                className="absolute top-1/2 -translate-y-1/2 h-2 w-[1px] bg-cyan-200/80"
                style={{ left: `${50 + pct}%` }}
              />
            ))}
            {[-18, -12, -6, 6, 12, 18].map((pct) => (
              <div
                key={`my_${pct}`}
                className="absolute left-1/2 -translate-x-1/2 w-2 h-[1px] bg-cyan-200/80"
                style={{ top: `${50 + pct}%` }}
              />
            ))}
            {/* Glowing precision dot */}
            <div className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e]" />
            {/* Digital zoom & telemetry */}
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 rounded bg-slate-950/60 px-2.5 py-0.5 text-[10px] font-mono font-bold tracking-widest text-cyan-300 border border-cyan-400/35">
              4.0X • OPTIC LOCK
            </div>
          </div>
        </div>
      )}

      {/* Subtle holographic ring for non-sniper ADS */}
      {isAds && !isScoped && !isDead && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
          <div className="h-9 w-9 rounded-full border border-cyan-400/45 flex items-center justify-center">
            <div className="h-1 w-1 rounded-full bg-cyan-300 shadow-[0_0_6px_#22d3ee]" />
          </div>
        </div>
      )}

      {/* Top Score / Timer / Alive Bar */}
      <div className="absolute left-1/2 top-3 -translate-x-1/2 flex flex-col items-center gap-1">
        <div className="flex items-stretch overflow-hidden rounded-lg border border-slate-700/80 bg-slate-950/85 shadow-xl backdrop-blur-md">
          <div className="flex items-center gap-2 bg-sky-500/20 px-4 py-1.5 border-r border-slate-800">
            <span className="text-[11px] font-bold tracking-wider text-sky-300">{ctAlive}</span>
            <span className="text-2xl font-black text-sky-400 tabular-nums">{ctScore}</span>
          </div>

          <div className="flex min-w-[96px] flex-col items-center justify-center px-4 py-1">
            {phase === 'BOMB_PLANTED' ? (
              <div className="flex items-center gap-1 text-red-400 animate-pulse">
                <Bomb className="h-4 w-4" />
                <span className="text-lg font-black tabular-nums">{phaseTimer.toFixed(1)}</span>
              </div>
            ) : (
              <span
                className={`text-xl font-black tabular-nums ${
                  phase === 'FREEZE' ? 'text-amber-300' : phaseTimer < 15 ? 'text-red-400' : 'text-white'
                }`}
              >
                {formatClock(phaseTimer)}
              </span>
            )}
            <span className="text-[9px] font-bold uppercase tracking-widest text-slate-400">
              {phase === 'WAITING'
                ? 'WARMUP'
                : phase === 'BOMB_PLANTED'
                ? `SITE ${bombPlantedSite}`
                : phase === 'FREEZE'
                ? 'BUY PHASE'
                : `RND ${roundNumber}`}
            </span>
          </div>

          <div className="flex items-center gap-2 bg-amber-500/20 px-4 py-1.5 border-l border-slate-800">
            <span className="text-2xl font-black text-amber-400 tabular-nums">{tScore}</span>
            <span className="text-[11px] font-bold tracking-wider text-amber-300">{tAlive}</span>
          </div>
        </div>

        {/* Network + Time + Flashlight + FPS pills */}
        <div className="flex items-center gap-1.5 flex-wrap justify-center">
          <div className="flex items-center gap-1.5 rounded bg-slate-950/75 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-slate-300 border border-slate-800/80">
            <Wifi className="h-3 w-3 text-emerald-400" />
            <span>{networkStatus}</span>
            {roomCode && <span className="text-amber-300 font-mono">• {roomCode}</span>}
          </div>
          <div
            className={`flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold border ${
              timePhase === 'DAY'
                ? 'bg-amber-500/15 text-amber-300 border-amber-400/35'
                : timePhase === 'DUSK'
                ? 'bg-orange-500/15 text-orange-300 border-orange-400/35'
                : 'bg-indigo-500/20 text-indigo-200 border-indigo-400/40'
            }`}
          >
            {timePhase === 'DAY' ? (
              <Sun className="h-3 w-3" />
            ) : timePhase === 'DUSK' ? (
              <Sunset className="h-3 w-3" />
            ) : (
              <Moon className="h-3 w-3" />
            )}
            <span>{timePhase}</span>
          </div>
          <div
            className={`flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold border ${
              flashlightOn
                ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/55 shadow-[0_0_8px_rgba(34,211,238,0.3)]'
                : 'bg-slate-950/75 text-slate-500 border-slate-800/80'
            }`}
          >
            <Flashlight className="h-3 w-3" />
            <span>[T] {flashlightOn ? 'ON' : 'OFF'}</span>
          </div>
          {showFps && (
            <div className="rounded bg-slate-950/75 px-2 py-0.5 text-[10px] font-mono font-bold text-emerald-400 border border-slate-800/80 tabular-nums">
              {fps} FPS
            </div>
          )}
        </div>
      </div>

      {/* Killfeed Top-Right */}
      <div className="absolute right-4 top-4 flex flex-col items-end gap-1.5">
        {killfeed.map((k) => (
          <div
            key={k.id}
            className="flex items-center gap-2 rounded border border-slate-700/70 bg-slate-950/80 px-3 py-1 text-xs font-bold shadow-lg backdrop-blur-sm"
          >
            <span className={k.killerTeam === 'CT' ? 'text-sky-400' : 'text-amber-400'}>
              {k.killerName}
            </span>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-200 uppercase">
              {WEAPONS[k.weaponId]?.shortName || k.weaponId}
            </span>
            {k.headshot && (
              <span className="flex items-center text-red-400" title="Headshot">
                <Skull className="h-3.5 w-3.5" />
              </span>
            )}
            <span className={k.victimTeam === 'CT' ? 'text-sky-400' : 'text-amber-400'}>
              {k.victimName}
            </span>
          </div>
        ))}
      </div>

      {/* Dynamic Custom Crosshair */}
      {showCrosshair && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="relative h-0 w-0">
            <div
              className="absolute h-[2px] shadow-[0_0_2px_#000]"
              style={{ width: `${crosshairSize}px`, right: `${gap}px`, top: '-1px', backgroundColor: retColor }}
            />
            <div
              className="absolute h-[2px] shadow-[0_0_2px_#000]"
              style={{ width: `${crosshairSize}px`, left: `${gap}px`, top: '-1px', backgroundColor: retColor }}
            />
            <div
              className="absolute w-[2px] shadow-[0_0_2px_#000]"
              style={{ height: `${crosshairSize}px`, bottom: `${gap}px`, left: '-1px', backgroundColor: retColor }}
            />
            <div
              className="absolute w-[2px] shadow-[0_0_2px_#000]"
              style={{ height: `${crosshairSize}px`, top: `${gap}px`, left: '-1px', backgroundColor: retColor }}
            />
            <div className="absolute -left-[1px] -top-[1px] h-[2px] w-[2px]" style={{ backgroundColor: retColor }} />
          </div>
        </div>
      )}

      {/* Hitmarker (shown even during ADS/scope) */}
      {hitmarker.active && !isDead && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-30">
          <div
            className={`h-7 w-7 rotate-45 border-2 rounded-[2px] ${
              hitmarker.kill
                ? 'border-red-500 scale-115'
                : hitmarker.headshot
                ? 'border-amber-400'
                : 'border-white'
            }`}
            style={{
              clipPath:
                'polygon(0 0, 35% 0, 35% 35%, 0 35%, 0 65%, 35% 65%, 35% 100%, 65% 100%, 65% 65%, 100% 65%, 100% 35%, 65% 35%, 65% 0, 100% 0)',
            }}
          />
        </div>
      )}

      {/* Inside-the-Screen Hit Health Bar with Delayed Blood-Drain Trail */}
      {showCenterHealthBar && (
        <div
          className="fixed left-1/2 bottom-28 -translate-x-1/2 z-30 w-80 transition-opacity duration-150"
          style={{ opacity: hp < 100 ? Math.max(0.88, damageBarAlpha) : damageBarAlpha }}
        >
          <div
            className={`rounded-xl border bg-slate-950/92 px-4 py-2.5 backdrop-blur-md shadow-2xl ${
              damageFlash > 0.1 || hp <= 35
                ? 'border-red-500/85 shadow-[0_0_26px_rgba(239,68,68,0.6)]'
                : 'border-slate-700/80'
            }`}
          >
            <div className="mb-1.5 flex items-center justify-between text-xs font-black tracking-wider">
              <div className="flex items-center gap-2">
                <Heart className={`h-4 w-4 ${hp <= 35 ? 'text-red-500 animate-pulse' : 'text-emerald-400'}`} />
                <span className="text-slate-200 uppercase">Health</span>
                {damageBarAlpha > 0.05 && lastDamageTaken > 0 && (
                  <span className="rounded bg-red-500/25 border border-red-400/60 px-1.5 py-0.5 text-[10px] font-black text-red-300 tabular-nums animate-pulse">
                    -{lastDamageTaken} HP
                  </span>
                )}
              </div>
              <span className={`tabular-nums ${hp <= 35 ? 'text-red-400' : 'text-white'}`}>
                {hp} / 100
              </span>
            </div>
            <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-800/95">
              {/* Delayed crimson blood-drain bar */}
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-red-700 to-rose-500 transition-all duration-500 ease-out"
                style={{ width: `${Math.max(0, Math.min(100, trailHp))}%` }}
              />
              {/* Live current HP bar */}
              <div
                className={`absolute inset-y-0 left-0 rounded-full transition-all duration-100 ${
                  hp <= 35
                    ? 'bg-gradient-to-r from-red-500 to-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.9)]'
                    : hp <= 65
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400'
                    : 'bg-gradient-to-r from-emerald-500 to-cyan-400'
                }`}
                style={{ width: `${Math.max(0, Math.min(100, hp))}%` }}
              />
            </div>
            {armor > 0 && (
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-sky-400 transition-all duration-150"
                  style={{ width: `${Math.max(0, Math.min(100, armor))}%` }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Spectating banner when dead */}
      {isDead && spectatingName && !pauseMenuOpen && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950/85 px-4 py-2 text-xs font-bold text-slate-200 shadow-xl">
          <Eye className="h-4 w-4 text-sky-400" />
          <span>SPECTATING: <strong className="text-white">{spectatingName}</strong></span>
          <span className="text-slate-400">· Click to switch</span>
        </div>
      )}

      {/* Plant / Defuse Progress Bar (CS Defuse Kit Status) */}
      {(plantProgress > 0 || defuseProgress > 0) && (
        <div className="fixed left-1/2 top-[62%] -translate-x-1/2 w-72 rounded-lg border border-cyan-400/50 bg-slate-950/90 p-3 shadow-2xl">
          <div className="mb-1.5 flex items-center justify-between text-xs font-bold uppercase tracking-wider">
            <span className={plantProgress > 0 ? 'text-amber-400' : hasDefuseKit ? 'text-emerald-400' : 'text-sky-400'}>
              {plantProgress > 0
                ? 'Planting C4...'
                : hasDefuseKit
                ? `Defusing w/ Kit (${defuseSecondsLeft.toFixed(1)}s)`
                : `Defusing — No Kit (${defuseSecondsLeft.toFixed(1)}s)`}
            </span>
            <span className="text-white tabular-nums">
              {Math.round((plantProgress || defuseProgress) * 100)}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all duration-75 ${
                plantProgress > 0 ? 'bg-amber-400' : hasDefuseKit ? 'bg-emerald-400' : 'bg-sky-400'
              }`}
              style={{ width: `${(plantProgress || defuseProgress) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Bottom-Left: Health (with live bar), Armor, Money */}
      <div className="absolute bottom-4 left-4 flex items-end gap-3">
        <div
          className={`cs-panel flex flex-col gap-1.5 rounded-xl px-4 py-2.5 shadow-xl border ${
            damageFlash > 0.1 || hp <= 35 ? 'border-red-500/80 shadow-[0_0_18px_rgba(239,68,68,0.45)]' : ''
          }`}
        >
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Heart className={`h-5 w-5 ${hp <= 35 ? 'text-red-500 animate-pulse' : 'text-emerald-400'}`} />
              <span className={`text-3xl font-black tabular-nums leading-none ${hp <= 35 ? 'text-red-400' : 'text-white'}`}>
                {hp}
              </span>
            </div>
            <div className="h-7 w-[1px] bg-slate-700" />
            <div className="flex items-center gap-2">
              <Shield className={`h-5 w-5 ${armor > 0 ? 'text-sky-400' : 'text-slate-600'}`} />
              <div className="flex flex-col leading-none">
                <span className="text-2xl font-black tabular-nums text-sky-200">{armor}</span>
                {hasHelmet && <span className="text-[9px] font-bold tracking-wider text-sky-400">+HELM</span>}
              </div>
            </div>
          </div>
          {/* Live Health Progress Bar */}
          <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-800/95">
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-red-600/85 transition-all duration-500 ease-out"
              style={{ width: `${Math.max(0, Math.min(100, trailHp))}%` }}
            />
            <div
              className={`absolute inset-y-0 left-0 rounded-full transition-all duration-100 ${
                hp <= 35
                  ? 'bg-gradient-to-r from-red-500 to-rose-400'
                  : hp <= 65
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-400'
                  : 'bg-gradient-to-r from-emerald-500 to-cyan-400'
              }`}
              style={{ width: `${Math.max(0, Math.min(100, hp))}%` }}
            />
          </div>
        </div>

        <div className="cs-panel flex flex-col justify-center rounded-xl px-4 py-2 shadow-xl">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
            {team === 'CT' ? 'CT BANK' : 'T BANK'}
          </span>
          <span className="text-2xl font-black tabular-nums text-emerald-400">${money}</span>
        </div>

        {hasDefuseKit && team === 'CT' && (
          <div className="flex items-center gap-1.5 rounded-xl border border-cyan-400/60 bg-cyan-950/80 px-3 py-2 text-xs font-black tracking-wider text-cyan-200 shadow-lg">
            <Wrench className="h-4 w-4 text-cyan-400" />
            KIT
          </div>
        )}

        {hasBomb && (
          <div className="flex items-center gap-1.5 rounded-xl border border-red-500/60 bg-red-950/80 px-3 py-2 text-xs font-black tracking-wider text-red-300 shadow-lg">
            <Bomb className="h-4 w-4 text-red-400" />
            C4
          </div>
        )}
      </div>

      {/* Bottom-Right: Ammo & Inventory Slots */}
      <div className="absolute bottom-4 right-4 flex flex-col items-end gap-2">
        <div className="flex gap-1.5">
          {inventory
            .slice()
            .sort((a, b) => WEAPONS[a].slot - WEAPONS[b].slot)
            .map((wid) => {
              const item = WEAPONS[wid];
              const active = wid === weaponId;
              return (
                <div
                  key={wid}
                  className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-bold transition ${
                    active
                      ? 'border-amber-400/80 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700/70 bg-slate-950/70 text-slate-400'
                  }`}
                >
                  <span className="text-[10px] opacity-70">{item.slot}</span>
                  <span>{item.shortName}</span>
                </div>
              );
            })}
        </div>

        <div className="cs-panel flex items-baseline gap-2 rounded-xl px-5 py-2.5 shadow-xl">
          {isReloading ? (
            <span className="text-sm font-black uppercase tracking-widest text-amber-400 animate-pulse">
              RELOADING...
            </span>
          ) : wep.magSize > 0 ? (
            <>
              <span className="text-4xl font-black tabular-nums text-white">{ammo}</span>
              <span className="text-lg font-bold tabular-nums text-slate-400">/ {reserveAmmo}</span>
            </>
          ) : (
            <span className="text-xl font-black tracking-wider text-slate-200">{wep.shortName}</span>
          )}
        </div>
      </div>

      {/* Key hints during freeze */}
      {phase === 'FREEZE' && !buyMenuOpen && !pauseMenuOpen && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 rounded-lg border border-amber-400/40 bg-slate-950/85 px-4 py-1.5 text-xs font-bold tracking-wider text-amber-300 shadow-lg whitespace-nowrap">
          <kbd className="rounded bg-amber-500/20 px-1.5 py-0.5 border border-amber-400/40">B</kbd> Buy ·{' '}
          <kbd className="rounded bg-slate-800 px-1.5 py-0.5 border border-slate-700 text-cyan-300">T</kbd> Flashlight ·{' '}
          <kbd className="rounded bg-slate-800 px-1.5 py-0.5 border border-slate-700 text-slate-200">V</kbd> Quick Knife ·{' '}
          <kbd className="rounded bg-slate-800 px-1.5 py-0.5 border border-slate-700 text-slate-200">RMB</kbd> ADS/Scope ·{' '}
          <kbd className="rounded bg-slate-800 px-1.5 py-0.5 border border-slate-700 text-slate-200">F</kbd> Inspect ·{' '}
          <kbd className="rounded bg-slate-800 px-1.5 py-0.5 border border-slate-700 text-slate-200">ESC</kbd> Menu
        </div>
      )}
    </div>
  );
}
