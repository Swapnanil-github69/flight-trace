import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import type {
  ClientToServerEvents,
  FeedStatusPayload,
  ServerToClientEvents,
} from '@flight-trace/shared';
import { config } from '../config/env.js';
import { logger } from '../utils/logger.js';

export type TypedSocketServer = SocketIOServer<ClientToServerEvents, ServerToClientEvents>;

function getInitialFeedStatus(): FeedStatusPayload {
  return {
    status: 'not_configured',
    provider: 'OpenSky Network',
    aircraftCount: 0,
    lastUpdatedMs: null,
    message: 'Live aviation data feed is scheduled for Phase 3. No simulated positions are sent.',
  };
}

export function attachSocketServer(httpServer: HttpServer): TypedSocketServer {
  const io: TypedSocketServer = new SocketIOServer(httpServer, {
    cors: {
      origin: config.clientOrigin,
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    logger.debug('Socket client connected', {
      socketId: socket.id,
      totalClients: io.engine.clientsCount,
    });

    socket.emit('feed:status', getInitialFeedStatus());

    socket.on('feed:request-status', () => {
      socket.emit('feed:status', getInitialFeedStatus());
    });

    socket.on('disconnect', (reason) => {
      logger.debug('Socket client disconnected', {
        socketId: socket.id,
        reason,
        totalClients: io.engine.clientsCount,
      });
    });
  });

  return io;
}
