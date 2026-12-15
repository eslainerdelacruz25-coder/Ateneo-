import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDatabase } from './database.js';

export const DEFAULT_SETTINGS = {
  library_name: 'Ateneo',
  library_subtitle: 'Gestión de catálogo, estanterías y acervo bibliográfico',
  logo_icon: 'book',
  theme_mode: 'dark',
  accent_palette: 'walnut',
  font_style: 'editorial',
};

const initialCategories = [
  { name: 'Novela', description: 'Narrativa literaria de ficción y clásicos universales.' },
  { name: 'Ciencia Ficción', description: 'Futurismo, distopías y exploración espacial.' },
  { name: 'Programación', description: 'Desarrollo de software, algoritmos y arquitectura.' },
  { name: 'Historia', description: 'Ensayos, crónicas y estudios históricos.' },
  { name: 'Ciencia', description: 'Divulgación científica, física, biología y matemáticas.' },
];

const initialBooks = [
  {
    title: 'Cien años de soledad',
    author: 'Gabriel García Márquez',
    isbn: '978-0307474728',
    published_year: 1967,
    publisher: 'Editorial Sudamericana',
    description: 'La saga de la familia Buendía en el pueblo ficticio de Macondo.',
    cover_url: 'https://covers.openlibrary.org/b/isbn/9780307474728-L.jpg?default=false',
    shelf_location: 'Sala A · Estante 01',
    language: 'Español',
    is_featured: 1,
    category: 'Novela',
    stock_total: 5,
    stock_available: 4,
  },
  {
    title: 'Dune',
    author: 'Frank Herbert',
    isbn: '978-0441172719',
    published_year: 1965,
    publisher: 'Chilton Books',
    description: 'Política, ecología y poder en el planeta desértico Arrakis.',
    cover_url: 'https://covers.openlibrary.org/b/isbn/9780441172719-L.jpg?default=false',
    shelf_location: 'Sala B · Estante 04',
    language: 'Inglés',
    is_featured: 1,
    category: 'Ciencia Ficción',
    stock_total: 3,
    stock_available: 3,
  },
  {
    title: 'Clean Code',
    author: 'Robert C. Martin',
    isbn: '978-0132350884',
    published_year: 2008,
    publisher: 'Prentice Hall',
    description: 'Manual de buenas prácticas para escribir código limpio y mantenible.',
    cover_url: 'https://covers.openlibrary.org/b/isbn/9780132350884-L.jpg?default=false',
    shelf_location: 'Sala Técnica · Estante 02',
    language: 'Inglés',
    is_featured: 0,
    category: 'Programación',
    stock_total: 4,
    stock_available: 2,
  },
  {
    title: 'Sapiens: De animales a dioses',
    author: 'Yuval Noah Harari',
    isbn: '978-8499926223',
    published_year: 2011,
    publisher: 'Debate',
    description: 'Un recorrido por la historia evolutiva y cultural de la humanidad.',
    cover_url: 'https://covers.openlibrary.org/b/isbn/9788499926223-L.jpg?default=false',
    shelf_location: 'Sala A · Estante 07',
    language: 'Español',
    is_featured: 0,
    category: 'Historia',
    stock_total: 3,
    stock_available: 3,
  },
  {
    title: 'Breve historia del tiempo',
    author: 'Stephen Hawking',
    isbn: '978-8498920550',
    published_year: 1988,
    publisher: 'Crítica',
    description: 'Introducción accesible al origen del universo, los agujeros negros y el tiempo.',
    cover_url: 'https://covers.openlibrary.org/b/isbn/9788498920550-L.jpg?default=false',
    shelf_location: 'Sala C · Estante 03',
    language: 'Español',
    is_featured: 0,
    category: 'Ciencia',
    stock_total: 2,
    stock_available: 1,
  },
];

export function seedSettingsIfEmpty(db) {
  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
  );
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    insertSetting.run(key, value);
  }
}

export function seedIfEmpty(db) {
  seedSettingsIfEmpty(db);

  const { count } = db.prepare('SELECT COUNT(*) AS count FROM categories').get();
  if (count > 0) {
    // Backfill shelf_location/language/cover_url gently on original seeded ISBNs if empty
    const backfill = db.prepare(`
      UPDATE books
      SET shelf_location = CASE WHEN shelf_location = '' THEN ? ELSE shelf_location END,
          language = CASE WHEN language = '' THEN ? ELSE language END,
          cover_url = CASE WHEN cover_url = '' THEN ? ELSE cover_url END
      WHERE isbn = ?
    `);
    for (const book of initialBooks) {
      backfill.run(book.shelf_location, book.language, book.cover_url, book.isbn);
    }
    return false;
  }

  const insertCategory = db.prepare(
    'INSERT INTO categories (name, description) VALUES (?, ?)'
  );
  const insertBook = db.prepare(`
    INSERT INTO books (
      title, author, isbn, published_year, publisher, description,
      cover_url, shelf_location, language, is_featured,
      category_id, stock_total, stock_available
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN');
  try {
    const categoryIds = new Map();
    for (const cat of initialCategories) {
      const result = insertCategory.run(cat.name, cat.description);
      categoryIds.set(cat.name, Number(result.lastInsertRowid));
    }

    for (const book of initialBooks) {
      insertBook.run(
        book.title,
        book.author,
        book.isbn,
        book.published_year,
        book.publisher,
        book.description,
        book.cover_url,
        book.shelf_location,
        book.language,
        book.is_featured,
        categoryIds.get(book.category) ?? null,
        book.stock_total,
        book.stock_available
      );
    }

    db.exec('COMMIT');
    return true;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

const isDirectRun =
  process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

if (isDirectRun) {
  const db = createDatabase();
  const seeded = seedIfEmpty(db);
  console.log(seeded ? 'Base de datos inicializada con datos de ejemplo.' : 'La base de datos ya contiene registros (ajustes y campos verificados).');
  db.close();
}
