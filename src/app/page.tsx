'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LeaderboardTable } from '@/components/LeaderboardTable';
import { SettingsModal } from '@/components/SettingsModal';
import { LeaderboardEntry, RoomInfo, Team } from '@/game/types';
import {
  Copy,
  Crosshair,
  Globe,
  Play,
  Settings,
  Shield,
  Swords,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export default function LobbyPage() {
  const router = useRouter();
  const [name, setName] = useState('Striker');
  const [team, setTeam] = useState<Team>('CT');
  const [maxRounds, setMaxRounds] = useState<number>(7);
  const [botsPerTeam, setBotsPerTeam] = useState<number>(4);
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hostedCode, setHostedCode] = useState('');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [rooms, setRooms] = useState<RoomInfo[]>([]);

  useEffect(() => {
    fetch('/api/leaderboard')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.entries)) setLeaderboard(d.entries);
      })
      .catch(() => {});

    fetch('/api/rooms')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.rooms)) setRooms(d.rooms);
      })
      .catch(() => {});
  }, []);

  const cleanName = encodeURIComponent((name.trim() || 'Striker').slice(0, 20));

  const deploySolo = () => {
    router.push(
      `/play?mode=solo&team=${team}&name=${cleanName}&bots=${botsPerTeam}&rounds=${maxRounds}`
    );
  };

  const hostRoom = async () => {
    const code = hostedCode || generateRoomCode();
    setHostedCode(code);
    try {
      await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          hostName: name.trim() || 'Host',
          players: 1,
          maxPlayers: botsPerTeam === 0 ? 10 : botsPerTeam * 2,
          rounds: maxRounds,
        }),
      });
    } catch {
      // non-fatal
    }
    router.push(
      `/play?mode=host&room=${code}&team=${team}&name=${cleanName}&bots=${botsPerTeam}&rounds=${maxRounds}`
    );
  };

  const joinRoom = (codeOverride?: string) => {
    const target = (codeOverride ?? joinCode).trim().toUpperCase();
    if (!target) return;
    router.push(
      `/play?mode=client&room=${encodeURIComponent(target)}&team=${team}&name=${cleanName}&bots=${botsPerTeam}&rounds=${maxRounds}`
    );
  };

  const copyInvite = () => {
    const code = hostedCode || generateRoomCode();
    setHostedCode(code);
    const url = `${window.location.origin}/play?mode=client&room=${code}&team=${team === 'CT' ? 'T' : 'CT'}&bots=${botsPerTeam}&rounds=${maxRounds}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <main className="min-h-screen tactical-grid bg-[#0a0f18] text-slate-100">
      {/* Top Navbar */}
      <header className="border-b border-slate-800/80 bg-slate-950/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-400">
              <Crosshair className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-wider text-white">
                STRIKE <span className="text-amber-400">PROTOCOL</span>
              </h1>
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                CS2-Inspired Web Tactical Shooter
              </p>
            </div>
          </div>

          <nav className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-slate-200 hover:border-sky-400/60 hover:text-sky-300 cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5 text-sky-400" />
              Settings
            </button>
            <Link
              href="/leaderboard"
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-slate-200 hover:border-amber-400/60 hover:text-amber-300"
            >
              <Trophy className="h-3.5 w-3.5 text-amber-400" />
              Leaderboard
            </Link>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-10">
        {/* Hero + Deploy Card */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 flex flex-col justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-sky-300">
                <Globe className="h-3.5 w-3.5" />
                Zero-Config Vercel Deployment · WebRTC Multiplayer
              </div>
              <h2 className="mt-4 text-4xl sm:text-5xl font-black tracking-tight text-white leading-tight">
                Tactical 5v5 Gunplay.{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-sky-400">
                  Right in Your Browser.
                </span>
              </h2>
              <p className="mt-4 max-w-xl text-base text-slate-400 leading-relaxed">
                3D cyberpunk tactical shooter with smooth contoured operatives, realistic weapons,
                enterable 2-story buildings &amp; sniper windows on{' '}
                <code className="rounded bg-slate-800 px-1.5 py-0.5 text-cyan-300">de_neon_district</code>,
                CS Defuse Kit, WebRTC 0-bot PvP rooms, and global ELO leaderboard.
              </p>
            </div>

            {/* Feature pills */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
                <Zap className="h-4 w-4 text-amber-400 mb-1.5" />
                <div className="font-bold text-white">Procedural Rigs</div>
                <div className="text-slate-400 mt-0.5">Head/body/limb hitboxes & full anim states</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
                <Users className="h-4 w-4 text-sky-400 mb-1.5" />
                <div className="font-bold text-white">PeerJS WebRTC</div>
                <div className="text-slate-400 mt-0.5">Host rooms directly on Vercel static + edge</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 col-span-2 sm:col-span-1">
                <Trophy className="h-4 w-4 text-emerald-400 mb-1.5" />
                <div className="font-bold text-white">CS Rating ELO</div>
                <div className="text-slate-400 mt-0.5">Global rankings & Vercel KV persistence</div>
              </div>
            </div>
          </div>

          {/* Match Configuration Card */}
          <div className="lg:col-span-5">
            <div className="cs-panel rounded-2xl border border-slate-700/80 p-6 shadow-2xl">
              <h3 className="text-lg font-black uppercase tracking-wider text-white mb-4">
                Deploy Configuration
              </h3>

              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Callsign
              </label>
              <input
                type="text"
                maxLength={20}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter callsign"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm font-bold text-white focus:border-amber-400 focus:outline-none mb-4"
              />

              {/* Team Select */}
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Team
              </label>
              <div className="grid grid-cols-2 gap-2.5 mb-4">
                <button
                  type="button"
                  onClick={() => setTeam('CT')}
                  className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-xs font-black uppercase tracking-wider transition cursor-pointer ${
                    team === 'CT'
                      ? 'border-sky-400 bg-sky-500/20 text-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.2)]'
                      : 'border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-500'
                  }`}
                >
                  <Shield className="h-4 w-4" />
                  CT (Defend)
                </button>
                <button
                  type="button"
                  onClick={() => setTeam('T')}
                  className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-xs font-black uppercase tracking-wider transition cursor-pointer ${
                    team === 'T'
                      ? 'border-amber-400 bg-amber-500/20 text-amber-300 shadow-[0_0_16px_rgba(245,158,11,0.2)]'
                      : 'border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-500'
                  }`}
                >
                  <Swords className="h-4 w-4" />
                  T (Attack)
                </button>
              </div>

              {/* Match Length & Bots */}
              <div className="grid grid-cols-2 gap-3 mb-5">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Match Length
                  </label>
                  <select
                    value={maxRounds}
                    onChange={(e) => setMaxRounds(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
                  >
                    <option value={7}>First to 4 Wins (4/4 Victory)</option>
                    <option value={12}>Extended Timer (First to 4)</option>
                    <option value={24}>Long Rounds (First to 4)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Team Size
                  </label>
                  <select
                    value={botsPerTeam}
                    onChange={(e) => setBotsPerTeam(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
                  >
                    <option value={0}>No Bots (Players Only PvP)</option>
                    <option value={2}>2v2 (w/ Bots)</option>
                    <option value={3}>3v3 (w/ Bots)</option>
                    <option value={4}>4v4 (w/ Bots)</option>
                    <option value={5}>5v5 (w/ Bots)</option>
                  </select>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={deploySolo}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-black uppercase tracking-wider text-slate-950 transition hover:bg-amber-400 cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Deploy Solo + Bots
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={hostRoom}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-500/50 bg-sky-500/15 py-2.5 text-xs font-black uppercase tracking-wider text-sky-300 transition hover:bg-sky-500/25 cursor-pointer"
                  >
                    <Users className="h-3.5 w-3.5" />
                    Host Room
                  </button>
                  <button
                    type="button"
                    onClick={copyInvite}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-200 transition hover:bg-slate-700 cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copied ? 'Link Copied!' : 'Invite Link'}
                  </button>
                </div>

                {/* Join by code */}
                <div className="mt-2 flex gap-2 border-t border-slate-800 pt-3">
                  <input
                    type="text"
                    maxLength={8}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="ROOM CODE"
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-mono font-bold uppercase tracking-widest text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => joinRoom()}
                    disabled={!joinCode.trim()}
                    className="rounded-lg bg-slate-700 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-sky-600 disabled:opacity-40 cursor-pointer"
                  >
                    Join
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Lower Section: Active Rooms + Top 5 Leaderboard */}
        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-black uppercase tracking-widest text-slate-300">
                Active Public Rooms
              </h3>
              <span className="text-[11px] font-semibold text-slate-500">{rooms.length} live</span>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2.5">
              {rooms.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">
                  No public rooms listed yet. Click <strong>Host Room</strong> to start one!
                </p>
              ) : (
                rooms.map((r) => (
                  <div
                    key={r.code}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-3.5 py-2.5"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">
                        {r.hostName}&apos;s Match{' '}
                        <span className="ml-1.5 font-mono text-amber-400">{r.code}</span>
                      </div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">
                        {r.map} · MR{r.rounds} · {r.players}/{r.maxPlayers}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => joinRoom(r.code)}
                      className="rounded bg-sky-500/20 border border-sky-400/40 px-3 py-1 text-[11px] font-bold text-sky-300 hover:bg-sky-500/30 cursor-pointer"
                    >
                      Join
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-black uppercase tracking-widest text-slate-300">
                Global Leaderboard Top 5
              </h3>
              <Link
                href="/leaderboard"
                className="text-xs font-bold text-amber-400 hover:text-amber-300"
              >
                View All →
              </Link>
            </div>
            <LeaderboardTable entries={leaderboard} compact />
          </div>
        </div>
      </div>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </main>
  );
}
