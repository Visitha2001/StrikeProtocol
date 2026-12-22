import { NextRequest, NextResponse } from 'next/server';
import { LeaderboardEntry } from '@/game/types';

export const dynamic = 'force-dynamic';

const KV_URL = process.env.KV_REST_API_URL;
const KV_TOKEN = process.env.KV_REST_API_TOKEN;
const KV_KEY = 'strike_protocol_leaderboard_v1';

function getTier(elo: number): string {
  if (elo >= 14000) return 'Global Elite';
  if (elo >= 10000) return 'Legendary Eagle';
  if (elo >= 7000) return 'Master Guardian';
  if (elo >= 4000) return 'Gold Nova';
  return 'Silver';
}

const SEED_ENTRIES: LeaderboardEntry[] = [
  { id: 's1', playerName: 's1mple_web', elo: 16420, tier: 'Global Elite', matches: 42, wins: 31, kills: 892, deaths: 488, headshots: 472, damage: 94210, lastUpdated: '2026-12-21T18:00:00Z' },
  { id: 's2', playerName: 'ZywOo_dev', elo: 15890, tier: 'Global Elite', matches: 39, wins: 28, kills: 814, deaths: 461, headshots: 418, damage: 88140, lastUpdated: '2026-12-21T16:40:00Z' },
  { id: 's3', playerName: 'KestrelOne', elo: 14110, tier: 'Global Elite', matches: 31, wins: 21, kills: 620, deaths: 410, headshots: 335, damage: 64300, lastUpdated: '2026-12-20T22:15:00Z' },
  { id: 's4', playerName: 'DustlinePro', elo: 12650, tier: 'Legendary Eagle', matches: 28, wins: 17, kills: 512, deaths: 390, headshots: 245, damage: 52890, lastUpdated: '2026-12-20T19:05:00Z' },
  { id: 's5', playerName: 'AegisCT', elo: 11240, tier: 'Legendary Eagle', matches: 25, wins: 15, kills: 438, deaths: 356, headshots: 198, damage: 46100, lastUpdated: '2026-12-19T14:30:00Z' },
  { id: 's6', playerName: 'NovaFlick', elo: 9480, tier: 'Master Guardian', matches: 21, wins: 12, kills: 365, deaths: 320, headshots: 162, damage: 38240, lastUpdated: '2026-12-19T11:20:00Z' },
  { id: 's7', playerName: 'MidDoorsAWP', elo: 8120, tier: 'Master Guardian', matches: 18, wins: 9, kills: 294, deaths: 278, headshots: 121, damage: 32910, lastUpdated: '2026-12-18T20:10:00Z' },
  { id: 's8', playerName: 'RazeEntry', elo: 6450, tier: 'Gold Nova', matches: 15, wins: 7, kills: 230, deaths: 241, headshots: 88, damage: 24800, lastUpdated: '2026-12-18T09:50:00Z' },
  { id: 's9', playerName: 'EcoWarrior', elo: 4920, tier: 'Gold Nova', matches: 12, wins: 5, kills: 174, deaths: 196, headshots: 64, damage: 18400, lastUpdated: '2026-12-17T17:45:00Z' },
  { id: 's10', playerName: 'SmokeMid', elo: 3580, tier: 'Silver', matches: 9, wins: 3, kills: 112, deaths: 148, headshots: 39, damage: 12900, lastUpdated: '2026-12-17T12:10:00Z' },
];

const memoryStore: { entries: LeaderboardEntry[] } = {
  entries: [...SEED_ENTRIES],
};

async function loadEntries(): Promise<{ entries: LeaderboardEntry[]; persistent: boolean }> {
  if (KV_URL && KV_TOKEN) {
    try {
      const res = await fetch(`${KV_URL}/get/${KV_KEY}`, {
        headers: { Authorization: `Bearer ${KV_TOKEN}` },
        cache: 'no-store',
      });
      if (res.ok) {
        const json = (await res.json()) as { result?: string | null };
        if (json.result) {
          const parsed = JSON.parse(json.result) as LeaderboardEntry[];
          if (Array.isArray(parsed)) {
            return { entries: parsed, persistent: true };
          }
        }
        return { entries: [...SEED_ENTRIES], persistent: true };
      }
    } catch {
      // fall through to memory fallback
    }
  }
  return { entries: memoryStore.entries, persistent: false };
}

async function saveEntries(entries: LeaderboardEntry[]): Promise<void> {
  memoryStore.entries = entries;
  if (KV_URL && KV_TOKEN) {
    try {
      await fetch(`${KV_URL}/set/${KV_KEY}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${KV_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(JSON.stringify(entries)),
      });
    } catch {
      // ignore KV write error
    }
  }
}

export async function GET() {
  const { entries, persistent } = await loadEntries();
  const sorted = [...entries].sort((a, b) => b.elo - a.elo).slice(0, 50);
  return NextResponse.json({
    entries: sorted,
    storage: persistent ? 'vercel-kv' : 'memory',
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      playerName?: string;
      kills?: number;
      deaths?: number;
      assists?: number;
      headshots?: number;
      damage?: number;
      won?: boolean;
      team?: string;
    };

    const rawName = (body.playerName || '').trim().slice(0, 24);
    if (!rawName) {
      return NextResponse.json({ error: 'playerName is required' }, { status: 400 });
    }

    const kills = Math.max(0, Math.min(200, Math.floor(Number(body.kills) || 0)));
    const deaths = Math.max(0, Math.min(200, Math.floor(Number(body.deaths) || 0)));
    const headshots = Math.max(0, Math.min(kills, Math.floor(Number(body.headshots) || 0)));
    const damage = Math.max(0, Math.min(50000, Math.floor(Number(body.damage) || 0)));
    const won = Boolean(body.won);

    // CS Rating ELO delta
    const kdRatio = kills / Math.max(1, deaths);
    const hsRate = kills > 0 ? headshots / kills : 0;
    const perfBonus = Math.round(kdRatio * 55 + hsRate * 40 + Math.min(60, damage / 40));
    const delta = won ? 220 + perfBonus : Math.max(-240, -190 + Math.round(perfBonus * 0.45));

    const { entries, persistent } = await loadEntries();
    const list = [...entries];
    const existingIdx = list.findIndex((e) => e.playerName.toLowerCase() === rawName.toLowerCase());

    let updated: LeaderboardEntry;
    if (existingIdx >= 0) {
      const prev = list[existingIdx];
      const newElo = Math.max(1000, prev.elo + delta);
      updated = {
        ...prev,
        playerName: rawName,
        elo: newElo,
        tier: getTier(newElo),
        matches: prev.matches + 1,
        wins: prev.wins + (won ? 1 : 0),
        kills: prev.kills + kills,
        deaths: prev.deaths + deaths,
        headshots: prev.headshots + headshots,
        damage: prev.damage + damage,
        lastUpdated: new Date().toISOString(),
      };
      list[existingIdx] = updated;
    } else {
      const startElo = Math.max(1000, 5000 + delta);
      updated = {
        id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        playerName: rawName,
        elo: startElo,
        tier: getTier(startElo),
        matches: 1,
        wins: won ? 1 : 0,
        kills,
        deaths,
        headshots,
        damage,
        lastUpdated: new Date().toISOString(),
      };
      list.push(updated);
    }

    list.sort((a, b) => b.elo - a.elo);
    const trimmed = list.slice(0, 100);
    await saveEntries(trimmed);

    return NextResponse.json({
      entry: updated,
      delta,
      rank: trimmed.findIndex((e) => e.id === updated.id) + 1,
      storage: persistent ? 'vercel-kv' : 'memory',
    });
  } catch {
    return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
  }
}
