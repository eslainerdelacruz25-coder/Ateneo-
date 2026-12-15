import { DEFAULT_SETTINGS } from '../db/seed.js';
import { AppError } from '../middlewares/errorHandler.js';

const ALLOWED_ENUMS = {
  logo_icon: ['book', 'columns', 'feather', 'bookmark', 'sparkles'],
  theme_mode: ['light', 'dark'],
  accent_palette: ['walnut', 'cognac', 'cacao', 'terracotta'],
  font_style: ['editorial', 'modern'],
};

export function createSettingsController(db) {
  function readAll() {
    const rows = db.prepare('SELECT key, value FROM settings').all();
    const map = { ...DEFAULT_SETTINGS };
    for (const row of rows) {
      if (row.key in map) {
        if (ALLOWED_ENUMS[row.key] && !ALLOWED_ENUMS[row.key].includes(row.value)) {
          continue;
        }
        map[row.key] = row.value;
      }
    }
    return map;
  }

  return {
    get(_req, res) {
      res.json({ data: readAll() });
    },

    update(req, res) {
      const body = req.body ?? {};
      const keys = Object.keys(DEFAULT_SETTINGS);
      const entriesToSave = [];

      for (const key of keys) {
        if (body[key] === undefined) continue;

        if (typeof body[key] !== 'string') {
          throw new AppError(400, `El ajuste "${key}" debe ser una cadena de texto.`);
        }

        const value = body[key].trim();

        if (key === 'library_name') {
          if (value.length === 0 || value.length > 60) {
            throw new AppError(400, 'El nombre de la biblioteca debe tener entre 1 y 60 caracteres.');
          }
        } else if (key === 'library_subtitle') {
          if (value.length > 140) {
            throw new AppError(400, 'El subtítulo no puede superar los 140 caracteres.');
          }
        } else if (ALLOWED_ENUMS[key] && !ALLOWED_ENUMS[key].includes(value)) {
          throw new AppError(
            400,
            `Valor inválido para "${key}". Valores permitidos: ${ALLOWED_ENUMS[key].join(', ')}.`
          );
        }

        entriesToSave.push([key, value]);
      }

      if (entriesToSave.length === 0) {
        throw new AppError(400, 'No se enviaron ajustes válidos para actualizar.');
      }

      const upsert = db.prepare(`
        INSERT INTO settings (key, value, updated_at)
        VALUES (?, ?, datetime('now'))
        ON CONFLICT(key) DO UPDATE SET
          value = excluded.value,
          updated_at = datetime('now')
      `);

      db.exec('BEGIN');
      try {
        for (const [key, value] of entriesToSave) {
          upsert.run(key, value);
        }
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }

      res.json({ data: readAll() });
    },
  };
}
