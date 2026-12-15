import { AppError } from '../middlewares/errorHandler.js';
import {
  fetchBookAndAuthorDetails,
  fetchGutenbergBookContent,
  fetchOpenLibraryWorkContent,
  resolveBookContentByQuery,
  searchExternalBooks,
} from '../services/externalBooks.js';

const ALLOWED_SOURCES = ['all', 'gutendex', 'openlibrary'];

export function createExploreController() {
  return {
    async search(req, res, next) {
      try {
        const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
        if (q.length < 2) {
          throw new AppError(400, 'Escribe al menos 2 caracteres para buscar en la biblioteca mundial.');
        }

        const source = typeof req.query.source === 'string' ? req.query.source.trim() : 'all';
        if (!ALLOWED_SOURCES.includes(source)) {
          throw new AppError(400, `Fuente inválida. Usa: ${ALLOWED_SOURCES.join(', ')}.`);
        }

        const language = typeof req.query.language === 'string' ? req.query.language.trim() : '';
        const result = await searchExternalBooks({ query: q, source, language });
        res.json(result);
      } catch (err) {
        next(err);
      }
    },

    async getContent(req, res, next) {
      try {
        const source = typeof req.query.source === 'string' ? req.query.source.trim() : '';
        const id = typeof req.query.id === 'string' ? req.query.id.trim() : '';
        const textUrl = typeof req.query.text_url === 'string' ? req.query.text_url.trim() : '';
        const readerUrl = typeof req.query.reader_url === 'string' ? req.query.reader_url.trim() : '';
        const title = typeof req.query.title === 'string' ? req.query.title.trim() : '';
        const author = typeof req.query.author === 'string' ? req.query.author.trim() : '';
        const page = Math.max(1, Number(req.query.page) || 1);

        let data;
        if (source === 'gutendex' || textUrl) {
          data = await fetchGutenbergBookContent({ id, textUrl, page });
          data.title = data.title || title;
          data.author = data.author || author;
        } else if (source === 'openlibrary' && id) {
          data = await fetchOpenLibraryWorkContent({
            workKey: id,
            title,
            author,
            readerUrl,
          });
        } else if (title) {
          data = await resolveBookContentByQuery({ title, author, page });
        } else {
          throw new AppError(400, 'Faltan parámetros para cargar el contenido del libro.');
        }

        res.json({ data });
      } catch (err) {
        next(err);
      }
    },

    async getDetails(req, res, next) {
      try {
        const title = typeof req.query.title === 'string' ? req.query.title.trim() : '';
        const author = typeof req.query.author === 'string' ? req.query.author.trim() : '';
        const coverUrl = typeof req.query.cover_url === 'string' ? req.query.cover_url.trim() : '';
        const source = typeof req.query.source === 'string' ? req.query.source.trim() : '';
        const id = typeof req.query.id === 'string' ? req.query.id.trim() : '';

        if (!title && !author) {
          throw new AppError(400, 'Se requiere "title" o "author" para consultar detalles.');
        }

        const data = await fetchBookAndAuthorDetails({
          title,
          author,
          coverUrl,
          externalSource: source,
          externalId: id,
        });

        res.json({ data });
      } catch (err) {
        next(err);
      }
    },
  };
}
