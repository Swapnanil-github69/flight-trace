import { Router } from 'express';
import { createHealthRouter } from './healthRoutes.js';

export function createApiRouter(getConnectedClients: () => number): Router {
  const router = Router();
  router.use('/health', createHealthRouter(getConnectedClients));
  return router;
}
