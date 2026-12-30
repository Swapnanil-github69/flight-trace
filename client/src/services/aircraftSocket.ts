import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@flight-trace/shared';

export type TypedAircraftSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL?.trim() ?? '').replace(/\/$/, '');

export function createAircraftSocket(): TypedAircraftSocket {
  return io(API_BASE_URL || undefined, {
    path: '/socket.io',
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1_500,
    reconnectionDelayMax: 15_000,
    timeout: 15_000,
  });
}
