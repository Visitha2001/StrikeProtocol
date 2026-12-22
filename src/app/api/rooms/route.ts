import { NextRequest, NextResponse } from 'next/server';
import { RoomInfo } from '@/game/types';

export const dynamic = 'force-dynamic';

const ROOM_TTL_MS = 1000 * 60 * 30; // 30 minutes
const rooms = new Map<string, RoomInfo>();

function pruneRooms(): void {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - room.createdAt > ROOM_TTL_MS) {
      rooms.delete(code);
    }
  }
}

export async function GET() {
  pruneRooms();
  const list = Array.from(rooms.values()).sort((a, b) => b.createdAt - a.createdAt);
  return NextResponse.json({ rooms: list });
}

export async function POST(req: NextRequest) {
  try {
    pruneRooms();
    const body = (await req.json()) as Partial<RoomInfo>;
    const code = (body.code || '').trim().toUpperCase().slice(0, 8);
    if (!code) {
      return NextResponse.json({ error: 'Room code is required' }, { status: 400 });
    }
    const info: RoomInfo = {
      code,
      hostName: (body.hostName || 'Host').trim().slice(0, 20),
      map: 'de_neon_district',
      players: Math.max(1, Math.min(10, Number(body.players) || 1)),
      maxPlayers: Math.max(2, Math.min(10, Number(body.maxPlayers) || 10)),
      rounds: Number(body.rounds) === 12 ? 12 : 6,
      createdAt: Date.now(),
    };
    rooms.set(code, info);
    return NextResponse.json({ room: info });
  } catch {
    return NextResponse.json({ error: 'Invalid room payload' }, { status: 400 });
  }
}
