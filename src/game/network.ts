import type Peer from 'peerjs';
import type { DataConnection } from 'peerjs';
import { GameMode, NetPacket } from './types';

export interface NetworkCallbacks {
  onStatusChange: (status: string, roomCode: string) => void;
  onPacket: (packet: NetPacket, fromPeerId: string) => void;
  onPeerDisconnected: (peerId: string) => void;
}

export class MultiplayerManager {
  private peer: Peer | null = null;
  private connections: Map<string, DataConnection> = new Map();
  private hostConn: DataConnection | null = null;
  public readonly mode: GameMode;
  public readonly roomCode: string;
  private readonly callbacks: NetworkCallbacks;
  private disposed = false;

  constructor(mode: GameMode, roomCode: string, callbacks: NetworkCallbacks) {
    this.mode = mode;
    this.roomCode = roomCode.toUpperCase();
    this.callbacks = callbacks;
  }

  public async connect(): Promise<void> {
    if (this.mode === 'solo') {
      this.callbacks.onStatusChange('SOLO + BOTS', '');
      return;
    }

    try {
      const peerModule = await import('peerjs');
      const PeerCtor = peerModule.default || peerModule.Peer;

      const host = process.env.NEXT_PUBLIC_PEER_HOST || undefined;
      const portRaw = process.env.NEXT_PUBLIC_PEER_PORT;
      const port = portRaw ? Number(portRaw) : undefined;
      const path = process.env.NEXT_PUBLIC_PEER_PATH || undefined;

      const options: Record<string, unknown> = { debug: 0 };
      if (host) options.host = host;
      if (port) options.port = port;
      if (path) options.path = path;

      if (this.mode === 'host') {
        const peerId = `sp-room-${this.roomCode}`;
        this.callbacks.onStatusChange('CREATING ROOM...', this.roomCode);
        this.peer = new PeerCtor(peerId, options);

        this.peer.on('open', () => {
          if (this.disposed) return;
          this.callbacks.onStatusChange('HOSTING LIVE', this.roomCode);
        });

        this.peer.on('connection', (conn) => {
          if (this.disposed) {
            conn.close();
            return;
          }
          this.connections.set(conn.peer, conn);
          conn.on('data', (raw) => {
            if (raw && typeof raw === 'object') {
              this.callbacks.onPacket(raw as NetPacket, conn.peer);
            }
          });
          conn.on('close', () => {
            this.connections.delete(conn.peer);
            this.callbacks.onPeerDisconnected(conn.peer);
          });
          conn.on('error', () => {
            this.connections.delete(conn.peer);
            this.callbacks.onPeerDisconnected(conn.peer);
          });
        });

        this.peer.on('error', (err) => {
          if (this.disposed) return;
          console.warn('[MultiplayerManager] Host peer error:', err?.message || err);
          this.callbacks.onStatusChange('OFFLINE FALLBACK (BOTS)', this.roomCode);
        });
      } else if (this.mode === 'client') {
        this.callbacks.onStatusChange('CONNECTING...', this.roomCode);
        this.peer = new PeerCtor(options);

        this.peer.on('open', () => {
          if (this.disposed || !this.peer) return;
          const targetId = `sp-room-${this.roomCode}`;
          const conn = this.peer.connect(targetId, { reliable: true });
          this.hostConn = conn;

          conn.on('open', () => {
            if (this.disposed) return;
            this.callbacks.onStatusChange('CONNECTED', this.roomCode);
          });

          conn.on('data', (raw) => {
            if (raw && typeof raw === 'object') {
              this.callbacks.onPacket(raw as NetPacket, conn.peer);
            }
          });

          conn.on('close', () => {
            if (this.disposed) return;
            this.callbacks.onStatusChange('HOST DISCONNECTED', this.roomCode);
          });

          conn.on('error', () => {
            if (this.disposed) return;
            this.callbacks.onStatusChange('CONNECTION FAILED', this.roomCode);
          });
        });

        this.peer.on('error', (err) => {
          if (this.disposed) return;
          console.warn('[MultiplayerManager] Client peer error:', err?.message || err);
          this.callbacks.onStatusChange('ROOM NOT FOUND', this.roomCode);
        });
      }
    } catch (err) {
      console.warn('[MultiplayerManager] PeerJS init failed:', err);
      this.callbacks.onStatusChange('SOLO FALLBACK', this.roomCode);
    }
  }

  public sendToHost(packet: NetPacket): void {
    if (this.mode !== 'client' || !this.hostConn || !this.hostConn.open) return;
    try {
      this.hostConn.send(packet);
    } catch {
      // ignore transient channel send error
    }
  }

  public broadcast(packet: NetPacket, excludePeerId?: string): void {
    if (this.mode !== 'host') return;
    for (const [peerId, conn] of this.connections.entries()) {
      if (excludePeerId && peerId === excludePeerId) continue;
      if (conn.open) {
        try {
          conn.send(packet);
        } catch {
          // ignore transient error
        }
      }
    }
  }

  public sendToPeer(peerId: string, packet: NetPacket): void {
    const conn = this.connections.get(peerId);
    if (conn && conn.open) {
      try {
        conn.send(packet);
      } catch {
        // ignore
      }
    }
  }

  public getConnectedCount(): number {
    return this.connections.size;
  }

  public dispose(): void {
    this.disposed = true;
    for (const conn of this.connections.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.connections.clear();
    if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch {
        // ignore
      }
      this.hostConn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
  }
}
