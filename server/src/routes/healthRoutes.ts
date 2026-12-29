import { Router } from 'express';
import { createHealthController } from '../controllers/healthController.js';

export function createHealthRouter(getConnectedClients: () => number): Router {
  const router = Router();
  router.get('/', createHealthController(getConnectedClients));
  return router;
}
