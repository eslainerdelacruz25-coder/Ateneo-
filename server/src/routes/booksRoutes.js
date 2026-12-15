import { Router } from 'express';
import { createBooksController } from '../controllers/booksController.js';

export function createBooksRouter(db) {
  const router = Router();
  const controller = createBooksController(db);

  router.get('/', controller.list);
  router.get('/:id', controller.getById);
  router.get('/:id/details', controller.getDetails);
  router.get('/:id/content', controller.getContent);
  router.put('/:id/content', controller.saveContent);
  router.get('/:id/notes', controller.listNotes);
  router.post('/:id/notes', controller.createNote);
  router.delete('/:id/notes/:noteId', controller.deleteNote);
  router.post('/', controller.create);
  router.put('/:id', controller.update);
  router.patch('/:id/stock', controller.updateStock);
  router.patch('/:id/featured', controller.toggleFeatured);
  router.patch('/:id/reading', controller.updateReading);
  router.delete('/:id', controller.remove);

  return router;
}
