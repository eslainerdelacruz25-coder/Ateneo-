import { Router } from 'express';
import { createCategoriesController } from '../controllers/categoriesController.js';

export function createCategoriesRouter(db) {
  const router = Router();
  const controller = createCategoriesController(db);

  router.get('/', controller.list);
  router.get('/:id', controller.getById);
  router.post('/', controller.create);
  router.put('/:id', controller.update);
  router.delete('/:id', controller.remove);

  return router;
}
