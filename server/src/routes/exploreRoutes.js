import { Router } from 'express';
import { createExploreController } from '../controllers/exploreController.js';

export function createExploreRouter() {
  const router = Router();
  const controller = createExploreController();

  router.get('/search', controller.search);
  router.get('/content', controller.getContent);
  router.get('/details', controller.getDetails);

  return router;
}
