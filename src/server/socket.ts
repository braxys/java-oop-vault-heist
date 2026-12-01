import type { Server as HttpServer } from 'node:http';
import { Server as SocketServer } from 'socket.io';
import { AttackLog, PublicPlayer, PublicState, SabotageType } from '../shared/types';
import { getPublicState, setConnected, touchPlayer } from './state';

export interface ServerEvents {
  'state:update': (state: PublicState) => void;
  'player:update': (player: PublicPlayer) => void;
  'sabotage:applied': (payload: { log: AttackLog; targetId: string; targetName: string }) => void;
  'sabotage:inject': (payload: { attackerName: string }) => void;
  'sabotage:blocked': (payload: { attackerName: string; type: SabotageType }) => void;
  'game:ended': (payload: { remainingMs: number }) => void;
}

export interface ClientEvents {
  'player:register': (payload: { playerId: string }) => void;
  'player:heartbeat': (payload: { playerId: string }) => void;
}

let io: SocketServer | null = null;
const socketByPlayer = new Map<string, string>();

export function initSocket(httpServer: HttpServer): SocketServer {
  io = new SocketServer(httpServer, {
    cors: { origin: true, credentials: true },
    serveClient: false,
  });

  io.on('connection', (socket) => {
    socket.on('player:register', ({ playerId }: { playerId?: string }) => {
      if (!playerId) return;
      const player = setConnected(playerId, true);
      if (!player) return;
      socket.data.playerId = playerId;
      socketByPlayer.set(playerId, socket.id);
      socket.join(`player:${playerId}`);
      broadcastState();
    });

    socket.on('player:heartbeat', ({ playerId }: { playerId?: string }) => {
      if (!playerId) return;
      touchPlayer(playerId);
    });

    socket.on('disconnect', () => {
      const playerId = socket.data.playerId as string | undefined;
      if (!playerId) return;
      if (socketByPlayer.get(playerId) === socket.id) {
        socketByPlayer.delete(playerId);
        setConnected(playerId, false);
        broadcastState();
      }
    });
  });

  return io;
}

export function broadcastState(): void {
  if (!io) return;
  io.emit('state:update', getPublicState());
}

export function emitPlayerUpdate(player: PublicPlayer): void {
  if (!io) return;
  io.emit('player:update', player);
}

export function emitSabotageApplied(payload: {
  log: AttackLog;
  targetId: string;
  targetName: string;
}): void {
  if (!io) return;
  io.to(`player:${payload.targetId}`).emit('sabotage:applied', payload);
  io.emit('sabotage:radar', payload);
}

export function emitInjectBug(targetId: string, attackerName: string): void {
  if (!io) return;
  io.to(`player:${targetId}`).emit('sabotage:inject', { attackerName });
}

export function emitSabotageBlocked(targetId: string, attackerName: string, type: SabotageType): void {
  if (!io) return;
  io.to(`player:${targetId}`).emit('sabotage:blocked', { attackerName, type });
}

export function emitGameEnded(): void {
  if (!io) return;
  io.emit('game:ended', { remainingMs: 0 });
}
