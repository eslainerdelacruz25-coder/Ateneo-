import { AppError } from '../middlewares/errorHandler.js';
import {
  fetchBookAndAuthorDetails,
  fetchGutenbergBookContent,
  fetchOpenLibraryWorkContent,
  findBestCoverUrl,
  paginateText,
  resolveBookContentByQuery,
} from '../services/externalBooks.js';

const SORT_COLUMNS = {
  id: 'b.id',
  title: 'b.title',
  author: 'b.author',
  published_year: 'b.published_year',
  shelf_location: 'b.shelf_location',
  language: 'b.language',
  rating: 'b.rating',
  last_read_at: 'b.last_read_at',
  stock_total: 'b.stock_total',
  stock_available: 'b.stock_available',
  created_at: 'b.created_at',
};

const ALLOWED_READING_STATUS = ['unread', 'reading', 'completed'];

function parseId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, 'El identificador debe ser un número entero positivo.');
  }
  return id;
}

function parseRequiredText(value, fieldName, maxLength = 255) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new AppError(400, `El campo "${fieldName}" es obligatorio y debe ser texto.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new AppError(400, `El campo "${fieldName}" no puede superar los ${maxLength} caracteres.`);
  }
  return trimmed;
}

function parseOptionalText(value, fieldName, maxLength = 2000, defaultValue = '') {
  if (value === undefined || value === null) return defaultValue;
  if (typeof value !== 'string') {
    throw new AppError(400, `El campo "${fieldName}" debe ser una cadena de texto.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new AppError(400, `El campo "${fieldName}" no puede superar los ${maxLength} caracteres.`);
  }
  return trimmed || defaultValue;
}

function parseCoverUrl(value) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') {
    throw new AppError(400, 'El campo "cover_url" debe ser una URL en texto.');
  }
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.length > 1000) {
    throw new AppError(400, 'El campo "cover_url" es demasiado largo.');
  }
  if (!/^https?:\/\/.+/i.test(trimmed) && !trimmed.startsWith('/')) {
    throw new AppError(400, 'La URL de portada debe comenzar con http://, https:// o /.');
  }
  return trimmed;
}

function parseIsbn(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new AppError(400, 'El campo "isbn" debe ser una cadena de texto.');
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function parsePublishedYear(value) {
  if (value === undefined || value === null || value === '') return null;
  const year = Number(value);
  const maxYear = new Date().getFullYear() + 1;
  if (!Number.isInteger(year) || year < 1000 || year > maxYear) {
    throw new AppError(400, `El campo "published_year" debe ser un año entero entre 1000 y ${maxYear}.`);
  }
  return year;
}

function parseNonNegativeInt(value, fieldName) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new AppError(400, `El campo "${fieldName}" debe ser un número entero mayor o igual a 0.`);
  }
  return value;
}

function parseFeatured(value, fallback = 0) {
  if (value === undefined || value === null) return fallback;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (value === 0 || value === 1) return value;
  throw new AppError(400, 'El campo "is_featured" debe ser booleano (true/false).');
}

function formatBook(row) {
  if (!row) return null;
  return {
    ...row,
    is_featured: Boolean(row.is_featured),
    has_local_content: Boolean(row.has_local_content),
  };
}

export function createBooksController(db) {
  const selectBookBase = `
    SELECT
      b.id,
      b.title,
      b.author,
      b.isbn,
      b.published_year,
      b.publisher,
      b.description,
      b.cover_url,
      b.shelf_location,
      b.language,
      b.is_featured,
      (LENGTH(b.content_text) > 0) AS has_local_content,
      b.reader_url,
      b.external_source,
      b.external_id,
      b.reading_status,
      b.rating,
      b.current_page,
      b.total_pages,
      b.last_read_at,
      b.personal_review,
      (SELECT COUNT(*) FROM book_notes bn WHERE bn.book_id = b.id) AS notes_count,
      b.category_id,
      c.name AS category_name,
      b.stock_total,
      b.stock_available,
      b.created_at,
      b.updated_at
    FROM books b
    LEFT JOIN categories c ON c.id = b.category_id
  `;

  function findById(id) {
    return formatBook(db.prepare(`${selectBookBase} WHERE b.id = ?`).get(id));
  }

  function ensureCategoryExists(categoryId) {
    if (categoryId === null) return;
    const cat = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId);
    if (!cat) {
      throw new AppError(400, `La categoría con id ${categoryId} no existe.`);
    }
  }

  function parseCategoryId(value) {
    if (value === undefined || value === null || value === '') return null;
    const id = Number(value);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError(400, 'El campo "category_id" debe ser un entero positivo o null.');
    }
    ensureCategoryExists(id);
    return id;
  }

  return {
    list(req, res) {
      const conditions = [];
      const params = [];

      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      if (search) {
        const pattern = `%${search}%`;
        conditions.push(
          '(b.title LIKE ? OR b.author LIKE ? OR b.isbn LIKE ? OR b.publisher LIKE ? OR b.shelf_location LIKE ?)'
        );
        params.push(pattern, pattern, pattern, pattern, pattern);
      }

      if (req.query.category_id !== undefined && req.query.category_id !== '') {
        if (req.query.category_id === 'none' || req.query.category_id === 'null') {
          conditions.push('b.category_id IS NULL');
        } else {
          const categoryId = parseId(req.query.category_id);
          conditions.push('b.category_id = ?');
          params.push(categoryId);
        }
      }

      if (req.query.language !== undefined && req.query.language !== '') {
        conditions.push('LOWER(b.language) = LOWER(?)');
        params.push(String(req.query.language).trim());
      }

      if (req.query.featured !== undefined && req.query.featured !== '') {
        if (req.query.featured === 'true') {
          conditions.push('b.is_featured = 1');
        } else if (req.query.featured === 'false') {
          conditions.push('b.is_featured = 0');
        } else {
          throw new AppError(400, 'El parámetro "featured" debe ser "true" o "false".');
        }
      }

      if (req.query.available !== undefined && req.query.available !== '') {
        if (req.query.available === 'true') {
          conditions.push('b.stock_available > 0');
        } else if (req.query.available === 'false') {
          conditions.push('b.stock_available = 0');
        } else {
          throw new AppError(400, 'El parámetro "available" debe ser "true" o "false".');
        }
      }

      if (req.query.reading_status !== undefined && req.query.reading_status !== '') {
        const status = String(req.query.reading_status).trim();
        if (!ALLOWED_READING_STATUS.includes(status)) {
          throw new AppError(
            400,
            `El parámetro "reading_status" debe ser: ${ALLOWED_READING_STATUS.join(', ')}.`
          );
        }
        conditions.push('b.reading_status = ?');
        params.push(status);
      }

      const sortKey =
        typeof req.query.sort === 'string' && SORT_COLUMNS[req.query.sort]
          ? req.query.sort
          : 'id';
      const orderDir = req.query.order === 'asc' ? 'ASC' : 'DESC';

      const page = req.query.page !== undefined ? Number(req.query.page) : 1;
      const limit = req.query.limit !== undefined ? Number(req.query.limit) : 20;

      if (!Number.isInteger(page) || page < 1) {
        throw new AppError(400, 'El parámetro "page" debe ser un entero mayor o igual a 1.');
      }
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new AppError(400, 'El parámetro "limit" debe ser un entero entre 1 y 100.');
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const { total } = db
        .prepare(`SELECT COUNT(*) AS total FROM books b ${whereClause}`)
        .get(...params);

      const offset = (page - 1) * limit;
      const rows = db
        .prepare(`
          ${selectBookBase}
          ${whereClause}
          ORDER BY ${SORT_COLUMNS[sortKey]} ${orderDir}
          LIMIT ? OFFSET ?
        `)
        .all(...params, limit, offset)
        .map(formatBook);

      res.json({
        data: rows,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
    },

    getById(req, res) {
      const id = parseId(req.params.id);
      const book = findById(id);
      if (!book) {
        throw new AppError(404, 'Libro no encontrado.');
      }
      res.json({ data: book });
    },

    async create(req, res, next) {
      try {
        const body = req.body ?? {};
        const title = parseRequiredText(body.title, 'title', 200);
        const author = parseRequiredText(body.author, 'author', 150);
        const isbn = parseIsbn(body.isbn);
        const publishedYear = parsePublishedYear(body.published_year);
        const publisher = parseOptionalText(body.publisher, 'publisher', 150);
        const description = parseOptionalText(body.description, 'description', 2000);
        let coverUrl = parseCoverUrl(body.cover_url);
        const shelfLocation = parseOptionalText(body.shelf_location, 'shelf_location', 100);
        const language = parseOptionalText(body.language, 'language', 60, 'Español');
        const isFeatured = parseFeatured(body.is_featured, 0);
        const contentText = parseOptionalText(body.content_text, 'content_text', 2_000_000);
        const readerUrl = parseCoverUrl(body.reader_url);
        const externalSource = parseOptionalText(body.external_source, 'external_source', 40);
        const externalId = parseOptionalText(body.external_id, 'external_id', 120);
        const categoryId = parseCategoryId(body.category_id);

        const stockTotal =
          body.stock_total !== undefined ? parseNonNegativeInt(body.stock_total, 'stock_total') : 1;
        const stockAvailable =
          body.stock_available !== undefined
            ? parseNonNegativeInt(body.stock_available, 'stock_available')
            : stockTotal;

        if (stockAvailable > stockTotal) {
          throw new AppError(
            400,
            'El stock disponible ("stock_available") no puede ser mayor que el stock total ("stock_total").'
          );
        }

        if (!coverUrl && process.env.DISABLE_AUTO_COVER !== 'true') {
          coverUrl = await findBestCoverUrl({ isbn, title, author });
        }

        const result = db
          .prepare(`
            INSERT INTO books (
              title, author, isbn, published_year, publisher, description,
              cover_url, shelf_location, language, is_featured,
              content_text, reader_url, external_source, external_id,
              category_id, stock_total, stock_available
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            title,
            author,
            isbn,
            publishedYear,
            publisher,
            description,
            coverUrl,
            shelfLocation,
            language,
            isFeatured,
            contentText,
            readerUrl,
            externalSource,
            externalId,
            categoryId,
            stockTotal,
            stockAvailable
          );

        const created = findById(Number(result.lastInsertRowid));
        res.status(201).json({ data: created });
      } catch (err) {
        next(err);
      }
    },

    update(req, res) {
      const id = parseId(req.params.id);
      const existing = findById(id);
      if (!existing) {
        throw new AppError(404, 'Libro no encontrado.');
      }

      const body = req.body ?? {};
      const updatableKeys = [
        'title',
        'author',
        'isbn',
        'published_year',
        'publisher',
        'description',
        'cover_url',
        'shelf_location',
        'language',
        'is_featured',
        'category_id',
        'stock_total',
        'stock_available',
      ];
      const hasAnyField = updatableKeys.some((key) => body[key] !== undefined);
      if (!hasAnyField) {
        throw new AppError(400, 'Debes enviar al menos un campo para actualizar el libro.');
      }

      const title =
        body.title !== undefined ? parseRequiredText(body.title, 'title', 200) : existing.title;
      const author =
        body.author !== undefined ? parseRequiredText(body.author, 'author', 150) : existing.author;
      const isbn = body.isbn !== undefined ? parseIsbn(body.isbn) : existing.isbn;
      const publishedYear =
        body.published_year !== undefined
          ? parsePublishedYear(body.published_year)
          : existing.published_year;
      const publisher =
        body.publisher !== undefined
          ? parseOptionalText(body.publisher, 'publisher', 150)
          : existing.publisher;
      const description =
        body.description !== undefined
          ? parseOptionalText(body.description, 'description', 2000)
          : existing.description;
      const coverUrl =
        body.cover_url !== undefined ? parseCoverUrl(body.cover_url) : existing.cover_url;
      const shelfLocation =
        body.shelf_location !== undefined
          ? parseOptionalText(body.shelf_location, 'shelf_location', 100)
          : existing.shelf_location;
      const language =
        body.language !== undefined
          ? parseOptionalText(body.language, 'language', 60, 'Español')
          : existing.language;
      const isFeatured =
        body.is_featured !== undefined
          ? parseFeatured(body.is_featured)
          : existing.is_featured
            ? 1
            : 0;
      const categoryId =
        body.category_id !== undefined ? parseCategoryId(body.category_id) : existing.category_id;

      const stockTotal =
        body.stock_total !== undefined
          ? parseNonNegativeInt(body.stock_total, 'stock_total')
          : existing.stock_total;
      const stockAvailable =
        body.stock_available !== undefined
          ? parseNonNegativeInt(body.stock_available, 'stock_available')
          : existing.stock_available;

      if (stockAvailable > stockTotal) {
        throw new AppError(
          400,
          'El stock disponible ("stock_available") no puede ser mayor que el stock total ("stock_total").'
        );
      }

      db.prepare(`
        UPDATE books
        SET
          title = ?,
          author = ?,
          isbn = ?,
          published_year = ?,
          publisher = ?,
          description = ?,
          cover_url = ?,
          shelf_location = ?,
          language = ?,
          is_featured = ?,
          category_id = ?,
          stock_total = ?,
          stock_available = ?,
          updated_at = datetime('now')
        WHERE id = ?
      `).run(
        title,
        author,
        isbn,
        publishedYear,
        publisher,
        description,
        coverUrl,
        shelfLocation,
        language,
        isFeatured,
        categoryId,
        stockTotal,
        stockAvailable,
        id
      );

      const updated = findById(id);
      res.json({ data: updated });
    },

    updateStock(req, res) {
      const id = parseId(req.params.id);
      const existing = findById(id);
      if (!existing) {
        throw new AppError(404, 'Libro no encontrado.');
      }

      const { stock_total, stock_available, delta_total, delta_available } = req.body ?? {};
      const hasAny =
        stock_total !== undefined ||
        stock_available !== undefined ||
        delta_total !== undefined ||
        delta_available !== undefined;

      if (!hasAny) {
        throw new AppError(
          400,
          'Envía valores absolutos ("stock_total", "stock_available") o ajustes relativos ("delta_total", "delta_available").'
        );
      }

      let nextTotal = existing.stock_total;
      if (stock_total !== undefined) {
        nextTotal = parseNonNegativeInt(stock_total, 'stock_total');
      } else if (delta_total !== undefined) {
        if (typeof delta_total !== 'number' || !Number.isInteger(delta_total)) {
          throw new AppError(400, 'El campo "delta_total" debe ser un número entero.');
        }
        nextTotal = existing.stock_total + delta_total;
      }

      let nextAvailable = existing.stock_available;
      if (stock_available !== undefined) {
        nextAvailable = parseNonNegativeInt(stock_available, 'stock_available');
      } else if (delta_available !== undefined) {
        if (typeof delta_available !== 'number' || !Number.isInteger(delta_available)) {
          throw new AppError(400, 'El campo "delta_available" debe ser un número entero.');
        }
        nextAvailable = existing.stock_available + delta_available;
      }

      if (nextTotal < 0) {
        throw new AppError(400, 'El stock total resultante no puede ser negativo.');
      }
      if (nextAvailable < 0) {
        throw new AppError(400, 'No hay suficientes ejemplares disponibles para realizar esta operación.');
      }
      if (nextAvailable > nextTotal) {
        throw new AppError(400, 'El stock disponible no puede superar el stock total.');
      }

      db.prepare(`
        UPDATE books
        SET stock_total = ?, stock_available = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(nextTotal, nextAvailable, id);

      const updated = findById(id);
      res.json({ data: updated });
    },

    toggleFeatured(req, res) {
      const id = parseId(req.params.id);
      const existing = findById(id);
      if (!existing) {
        throw new AppError(404, 'Libro no encontrado.');
      }

      const nextValue =
        req.body?.is_featured !== undefined
          ? parseFeatured(req.body.is_featured)
          : existing.is_featured
            ? 0
            : 1;

      db.prepare(`
        UPDATE books
        SET is_featured = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(nextValue, id);

      res.json({ data: findById(id) });
    },

    updateReading(req, res) {
      const id = parseId(req.params.id);
      const existing = findById(id);
      if (!existing) {
        throw new AppError(404, 'Libro no encontrado.');
      }

      const body = req.body ?? {};
      const { reading_status, rating, current_page, total_pages, personal_review } = body;
      const hasAny =
        reading_status !== undefined ||
        rating !== undefined ||
        current_page !== undefined ||
        total_pages !== undefined ||
        personal_review !== undefined;

      if (!hasAny) {
        throw new AppError(400, 'Envía al menos un campo de lectura para actualizar.');
      }

      let nextStatus = existing.reading_status;
      if (reading_status !== undefined) {
        if (!ALLOWED_READING_STATUS.includes(reading_status)) {
          throw new AppError(
            400,
            `Estado de lectura inválido. Valores permitidos: ${ALLOWED_READING_STATUS.join(', ')}.`
          );
        }
        nextStatus = reading_status;
      }

      let nextRating = existing.rating;
      if (rating !== undefined) {
        if (typeof rating !== 'number' || !Number.isInteger(rating) || rating < 0 || rating > 5) {
          throw new AppError(400, 'La calificación ("rating") debe ser un entero entre 0 y 5.');
        }
        nextRating = rating;
      }

      let nextTotalPages = existing.total_pages;
      if (total_pages !== undefined) {
        nextTotalPages = parseNonNegativeInt(total_pages, 'total_pages');
      }

      let nextCurrentPage = existing.current_page;
      if (current_page !== undefined) {
        if (typeof current_page !== 'number' || !Number.isInteger(current_page) || current_page < 1) {
          throw new AppError(400, 'El campo "current_page" debe ser un entero mayor o igual a 1.');
        }
        nextCurrentPage =
          nextTotalPages > 0 ? Math.min(current_page, nextTotalPages) : current_page;

        if (reading_status === undefined && existing.reading_status === 'unread' && nextCurrentPage >= 1) {
          nextStatus = nextTotalPages > 1 && nextCurrentPage >= nextTotalPages ? 'completed' : 'reading';
        } else if (
          reading_status === undefined &&
          existing.reading_status === 'reading' &&
          nextTotalPages > 1 &&
          nextCurrentPage >= nextTotalPages
        ) {
          nextStatus = 'completed';
        }
      }

      const nextReview =
        personal_review !== undefined
          ? parseOptionalText(personal_review, 'personal_review', 4000)
          : existing.personal_review;

      const touchLastRead =
        current_page !== undefined ||
        (reading_status !== undefined && reading_status !== 'unread');
      const nextLastRead = touchLastRead ? new Date().toISOString() : existing.last_read_at;

      db.prepare(`
        UPDATE books
        SET
          reading_status = ?,
          rating = ?,
          current_page = ?,
          total_pages = ?,
          last_read_at = ?,
          personal_review = ?,
          updated_at = datetime('now')
        WHERE id = ?
      `).run(
        nextStatus,
        nextRating,
        nextCurrentPage,
        nextTotalPages,
        nextLastRead,
        nextReview,
        id
      );

      res.json({ data: findById(id) });
    },

    listNotes(req, res) {
      const id = parseId(req.params.id);
      const existing = findById(id);
      if (!existing) {
        throw new AppError(404, 'Libro no encontrado.');
      }

      const rows = db
        .prepare(`
          SELECT id, book_id, page_number, quote, note, created_at, updated_at
          FROM book_notes
          WHERE book_id = ?
          ORDER BY created_at DESC, id DESC
        `)
        .all(id);

      res.json({ data: rows });
    },

    createNote(req, res) {
      const id = parseId(req.params.id);
      const existing = findById(id);
      if (!existing) {
        throw new AppError(404, 'Libro no encontrado.');
      }

      const body = req.body ?? {};
      const quote = parseOptionalText(body.quote, 'quote', 1500);
      const note = parseOptionalText(body.note, 'note', 3000);

      if (!note && !quote) {
        throw new AppError(400, 'Escribe una nota o una cita para guardar.');
      }

      let pageNumber = null;
      if (body.page_number !== undefined && body.page_number !== null && body.page_number !== '') {
        const parsed = Number(body.page_number);
        if (!Number.isInteger(parsed) || parsed < 1) {
          throw new AppError(400, 'El número de página debe ser un entero positivo.');
        }
        pageNumber = parsed;
      }

      const result = db
        .prepare(`
          INSERT INTO book_notes (book_id, page_number, quote, note)
          VALUES (?, ?, ?, ?)
        `)
        .run(id, pageNumber, quote, note);

      const created = db
        .prepare('SELECT id, book_id, page_number, quote, note, created_at, updated_at FROM book_notes WHERE id = ?')
        .get(Number(result.lastInsertRowid));

      res.status(201).json({ data: created });
    },

    deleteNote(req, res) {
      const bookId = parseId(req.params.id);
      const noteId = parseId(req.params.noteId);

      const note = db
        .prepare('SELECT id, book_id, page_number, quote, note FROM book_notes WHERE id = ? AND book_id = ?')
        .get(noteId, bookId);

      if (!note) {
        throw new AppError(404, 'Nota no encontrada.');
      }

      db.prepare('DELETE FROM book_notes WHERE id = ?').run(noteId);
      res.json({ message: 'Nota eliminada correctamente.', data: note });
    },

    async getDetails(req, res, next) {
      try {
        const id = parseId(req.params.id);
        const book = findById(id);
        if (!book) {
          throw new AppError(404, 'Libro no encontrado.');
        }

        const enriched = await fetchBookAndAuthorDetails({
          title: book.title,
          author: book.author,
          coverUrl: book.cover_url,
          description: book.description,
          externalSource: book.external_source,
          externalId: book.external_id,
        });

        if (!book.cover_url && enriched.cover_url) {
          db.prepare("UPDATE books SET cover_url = ?, updated_at = datetime('now') WHERE id = ?").run(
            enriched.cover_url,
            id
          );
          book.cover_url = enriched.cover_url;
        }

        res.json({
          data: {
            book,
            ...enriched,
          },
        });
      } catch (err) {
        next(err);
      }
    },

    async getContent(req, res, next) {
      try {
        const id = parseId(req.params.id);
        const raw = db
          .prepare(`
            SELECT
              b.id, b.title, b.author, b.description, b.cover_url,
              b.content_text, b.reader_url, b.external_source, b.external_id
            FROM books b
            WHERE b.id = ?
          `)
          .get(id);

        if (!raw) {
          throw new AppError(404, 'Libro no encontrado.');
        }

        const page = Math.max(1, Number(req.query.page) || 1);
        const preferOnline = req.query.prefer_online === 'true';

        if (!preferOnline && raw.content_text && raw.content_text.trim().length > 0) {
          const paged = paginateText(raw.content_text, page);
          return res.json({
            data: {
              mode: 'local_text',
              source: 'local',
              title: raw.title,
              author: raw.author,
              has_local_content: true,
              external_page_url: raw.reader_url || '',
              ...paged,
            },
          });
        }

        let onlineData;
        if (raw.external_source === 'gutendex' && raw.external_id) {
          onlineData = await fetchGutenbergBookContent({
            id: raw.external_id,
            textUrl: raw.reader_url?.includes('gutenberg.org') && raw.reader_url.endsWith('.txt') ? raw.reader_url : '',
            page,
          });
        } else if (raw.external_source === 'openlibrary' && raw.external_id) {
          onlineData = await fetchOpenLibraryWorkContent({
            workKey: raw.external_id,
            title: raw.title,
            author: raw.author,
            readerUrl: raw.reader_url,
          });
        } else {
          onlineData = await resolveBookContentByQuery({
            title: raw.title,
            author: raw.author,
            page,
          });
        }

        return res.json({
          data: {
            ...onlineData,
            title: onlineData.title || raw.title,
            author: onlineData.author || raw.author,
            description: onlineData.description || raw.description,
            has_local_content: Boolean(raw.content_text && raw.content_text.trim().length > 0),
          },
        });
      } catch (err) {
        return next(err);
      }
    },

    saveContent(req, res) {
      const id = parseId(req.params.id);
      const existing = findById(id);
      if (!existing) {
        throw new AppError(404, 'Libro no encontrado.');
      }

      const { content_text, reader_url } = req.body ?? {};
      if (content_text === undefined && reader_url === undefined) {
        throw new AppError(400, 'Envía "content_text" o "reader_url" para guardar el contenido.');
      }

      const nextText =
        content_text !== undefined
          ? parseOptionalText(content_text, 'content_text', 2_000_000)
          : undefined;
      const nextReaderUrl =
        reader_url !== undefined ? parseCoverUrl(reader_url) : existing.reader_url;

      if (nextText !== undefined) {
        db.prepare(`
          UPDATE books
          SET content_text = ?, reader_url = ?, updated_at = datetime('now')
          WHERE id = ?
        `).run(nextText, nextReaderUrl, id);
      } else {
        db.prepare(`
          UPDATE books
          SET reader_url = ?, updated_at = datetime('now')
          WHERE id = ?
        `).run(nextReaderUrl, id);
      }

      res.json({ data: findById(id) });
    },

    remove(req, res) {
      const id = parseId(req.params.id);
      const existing = findById(id);
      if (!existing) {
        throw new AppError(404, 'Libro no encontrado.');
      }

      db.prepare('DELETE FROM books WHERE id = ?').run(id);
      res.json({
        message: 'Libro eliminado correctamente.',
        data: existing,
      });
    },
  };
}
