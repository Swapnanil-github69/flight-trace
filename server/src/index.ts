import http from 'node:http';
import { createApp } from './app.js';
import { config } from './config/env.js';
import { attachSocketServer } from './sockets/index.js';
import { logger } from './utils/logger.js';

let getClientCount = (): number => 0;

const app = createApp(() => getClientCount());
const httpServer = http.createServer(app);
const io = attachSocketServer(httpServer);

getClientCount = () => io.engine.clientsCount;

httpServer.on('error', (error: NodeJS.ErrnoException) => {
  logger.error('HTTP server failed to start', { code: error.code, message: error.message });
  process.exit(1);
});

httpServer.listen(config.port, () => {
  logger.info('Flight Trace server started', {
    port: config.port,
    environment: config.nodeEnv,
    clientOrigin: config.clientOrigin,
    openskyCredentialsConfigured: Boolean(config.opensky.clientId && config.opensky.clientSecret),
  });
});

function shutdown(signal: string): void {
  logger.info(`Received ${signal}; shutting down gracefully`);
  io.close(() => {
    httpServer.close(() => {
      process.exit(0);
    });
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
