import cors from 'cors';
import express from 'express';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import { createBooksRouter } from './routes/booksRoutes.js';
import { createCategoriesRouter } from './routes/categoriesRoutes.js';
import { createExploreRouter } from './routes/exploreRoutes.js';
import { createSettingsRouter } from './routes/settingsRoutes.js';

export function createApp(db) {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '3mb' }));

  app.get('/api/health', (_req, res) => {
    const stats = db.prepare(`
      SELECT
        (SELECT COUNT(*) FROM categories) AS total_categories,
        (SELECT COUNT(*) FROM books) AS total_books,
        (SELECT COUNT(*) FROM books WHERE is_featured = 1) AS featured_books,
        (SELECT COUNT(*) FROM books WHERE reading_status = 'reading') AS reading_books,
        (SELECT COUNT(*) FROM books WHERE reading_status = 'completed') AS completed_books,
        (SELECT COALESCE(SUM(stock_total), 0) FROM books) AS total_copies,
        (SELECT COALESCE(SUM(stock_available), 0) FROM books) AS available_copies
    `).get();

    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      stats,
    });
  });

  app.use('/api/settings', createSettingsRouter(db));
  app.use('/api/categories', createCategoriesRouter(db));
  app.use('/api/books', createBooksRouter(db));
  app.use('/api/explore', createExploreRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
