import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@flight-trace/shared';
import { config } from '../config/env.js';
import type { AircraftTrackingService } from '../services/aviation/AircraftTrackingService.js';
import { logger } from '../utils/logger.js';

export type TypedSocketServer = SocketIOServer<ClientToServerEvents, ServerToClientEvents>;

export function attachSocketServer(
  httpServer: HttpServer,
  trackingService: AircraftTrackingService,
): TypedSocketServer {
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

    // Immediately push current feed status and cached aircraft snapshot.
    socket.emit('aircraft:status', trackingService.getStatus());
    socket.emit('aircraft:snapshot', trackingService.getSnapshot());

    socket.on('aircraft:request-status', () => {
      socket.emit('aircraft:status', trackingService.getStatus());
    });

    socket.on('aircraft:request-snapshot', () => {
      socket.emit('aircraft:snapshot', trackingService.getSnapshot());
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
