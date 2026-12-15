import { Router } from 'express';
import { createSettingsController } from '../controllers/settingsController.js';

export function createSettingsRouter(db) {
  const router = Router();
  const controller = createSettingsController(db);

  router.get('/', controller.get);
  router.put('/', controller.update);

  return router;
}
