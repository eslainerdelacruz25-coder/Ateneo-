import { AppError } from '../middlewares/errorHandler.js';

function parseId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, 'El identificador debe ser un número entero positivo.');
  }
  return id;
}

export function createCategoriesController(db) {
  const selectWithCount = `
    SELECT
      c.id,
      c.name,
      c.description,
      c.created_at,
      c.updated_at,
      COUNT(b.id) AS books_count
    FROM categories c
    LEFT JOIN books b ON b.category_id = c.id
  `;

  function findById(id) {
    return db
      .prepare(`${selectWithCount} WHERE c.id = ? GROUP BY c.id`)
      .get(id);
  }

  return {
    list(req, res) {
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

      let rows;
      if (search) {
        const pattern = `%${search}%`;
        rows = db
          .prepare(`
            ${selectWithCount}
            WHERE c.name LIKE ? OR c.description LIKE ?
            GROUP BY c.id
            ORDER BY c.name ASC
          `)
          .all(pattern, pattern);
      } else {
        rows = db
          .prepare(`
            ${selectWithCount}
            GROUP BY c.id
            ORDER BY c.name ASC
          `)
          .all();
      }

      res.json({ data: rows });
    },

    getById(req, res) {
      const id = parseId(req.params.id);
      const category = findById(id);

      if (!category) {
        throw new AppError(404, 'Categoría no encontrada.');
      }

      res.json({ data: category });
    },

    create(req, res) {
      const { name, description = '' } = req.body ?? {};

      if (typeof name !== 'string' || name.trim().length === 0) {
        throw new AppError(400, 'El nombre de la categoría es obligatorio.');
      }
      if (name.trim().length > 100) {
        throw new AppError(400, 'El nombre de la categoría no puede superar los 100 caracteres.');
      }
      if (typeof description !== 'string') {
        throw new AppError(400, 'La descripción debe ser una cadena de texto.');
      }

      const result = db
        .prepare('INSERT INTO categories (name, description) VALUES (?, ?)')
        .run(name.trim(), description.trim());

      const created = findById(Number(result.lastInsertRowid));
      res.status(201).json({ data: created });
    },

    update(req, res) {
      const id = parseId(req.params.id);
      const existing = findById(id);
      if (!existing) {
        throw new AppError(404, 'Categoría no encontrada.');
      }

      const { name, description } = req.body ?? {};
      if (name === undefined && description === undefined) {
        throw new AppError(400, 'Debes enviar al menos "name" o "description" para actualizar.');
      }

      const nextName = name !== undefined ? name : existing.name;
      const nextDescription = description !== undefined ? description : existing.description;

      if (typeof nextName !== 'string' || nextName.trim().length === 0) {
        throw new AppError(400, 'El nombre de la categoría no puede estar vacío.');
      }
      if (nextName.trim().length > 100) {
        throw new AppError(400, 'El nombre de la categoría no puede superar los 100 caracteres.');
      }
      if (typeof nextDescription !== 'string') {
        throw new AppError(400, 'La descripción debe ser una cadena de texto.');
      }

      db.prepare(`
        UPDATE categories
        SET name = ?, description = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(nextName.trim(), nextDescription.trim(), id);

      const updated = findById(id);
      res.json({ data: updated });
    },

    remove(req, res) {
      const id = parseId(req.params.id);
      const existing = findById(id);
      if (!existing) {
        throw new AppError(404, 'Categoría no encontrada.');
      }

      db.prepare('DELETE FROM categories WHERE id = ?').run(id);
      res.json({
        message: 'Categoría eliminada correctamente.',
        data: existing,
      });
    },
  };
}
