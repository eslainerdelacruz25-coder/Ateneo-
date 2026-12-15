import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultDbPath = path.resolve(__dirname, '../../data/biblioteca.db');

export function createDatabase(dbPath = process.env.DB_PATH || defaultDbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  initializeSchema(db);
  migrateSchema(db);
  return db;
}

export function initializeSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      isbn TEXT UNIQUE,
      published_year INTEGER,
      publisher TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      cover_url TEXT NOT NULL DEFAULT '',
      shelf_location TEXT NOT NULL DEFAULT '',
      language TEXT NOT NULL DEFAULT 'Español',
      is_featured INTEGER NOT NULL DEFAULT 0 CHECK (is_featured IN (0, 1)),
      content_text TEXT NOT NULL DEFAULT '',
      reader_url TEXT NOT NULL DEFAULT '',
      external_source TEXT NOT NULL DEFAULT '',
      external_id TEXT NOT NULL DEFAULT '',
      reading_status TEXT NOT NULL DEFAULT 'unread' CHECK (reading_status IN ('unread', 'reading', 'completed')),
      rating INTEGER NOT NULL DEFAULT 0 CHECK (rating >= 0 AND rating <= 5),
      current_page INTEGER NOT NULL DEFAULT 1 CHECK (current_page >= 1),
      total_pages INTEGER NOT NULL DEFAULT 0 CHECK (total_pages >= 0),
      last_read_at TEXT NOT NULL DEFAULT '',
      personal_review TEXT NOT NULL DEFAULT '',
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      stock_total INTEGER NOT NULL DEFAULT 1 CHECK (stock_total >= 0),
      stock_available INTEGER NOT NULL DEFAULT 1 CHECK (stock_available >= 0 AND stock_available <= stock_total),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_books_category_id ON books(category_id);
    CREATE INDEX IF NOT EXISTS idx_books_title ON books(title);
    CREATE INDEX IF NOT EXISTS idx_books_author ON books(author);

    CREATE TABLE IF NOT EXISTS book_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      page_number INTEGER,
      quote TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_book_notes_book_id ON book_notes(book_id);
  `);
}

function migrateSchema(db) {
  const columns = new Set(
    db.prepare('PRAGMA table_info(books)').all().map((col) => col.name)
  );

  if (!columns.has('cover_url')) {
    db.exec("ALTER TABLE books ADD COLUMN cover_url TEXT NOT NULL DEFAULT '';");
  }
  if (!columns.has('shelf_location')) {
    db.exec("ALTER TABLE books ADD COLUMN shelf_location TEXT NOT NULL DEFAULT '';");
  }
  if (!columns.has('language')) {
    db.exec("ALTER TABLE books ADD COLUMN language TEXT NOT NULL DEFAULT 'Español';");
  }
  if (!columns.has('is_featured')) {
    db.exec('ALTER TABLE books ADD COLUMN is_featured INTEGER NOT NULL DEFAULT 0 CHECK (is_featured IN (0, 1));');
  }
  if (!columns.has('content_text')) {
    db.exec("ALTER TABLE books ADD COLUMN content_text TEXT NOT NULL DEFAULT '';");
  }
  if (!columns.has('reader_url')) {
    db.exec("ALTER TABLE books ADD COLUMN reader_url TEXT NOT NULL DEFAULT '';");
  }
  if (!columns.has('external_source')) {
    db.exec("ALTER TABLE books ADD COLUMN external_source TEXT NOT NULL DEFAULT '';");
  }
  if (!columns.has('external_id')) {
    db.exec("ALTER TABLE books ADD COLUMN external_id TEXT NOT NULL DEFAULT '';");
  }
  if (!columns.has('reading_status')) {
    db.exec("ALTER TABLE books ADD COLUMN reading_status TEXT NOT NULL DEFAULT 'unread' CHECK (reading_status IN ('unread', 'reading', 'completed'));");
  }
  if (!columns.has('rating')) {
    db.exec('ALTER TABLE books ADD COLUMN rating INTEGER NOT NULL DEFAULT 0 CHECK (rating >= 0 AND rating <= 5);');
  }
  if (!columns.has('current_page')) {
    db.exec('ALTER TABLE books ADD COLUMN current_page INTEGER NOT NULL DEFAULT 1 CHECK (current_page >= 1);');
  }
  if (!columns.has('total_pages')) {
    db.exec('ALTER TABLE books ADD COLUMN total_pages INTEGER NOT NULL DEFAULT 0 CHECK (total_pages >= 0);');
  }
  if (!columns.has('last_read_at')) {
    db.exec("ALTER TABLE books ADD COLUMN last_read_at TEXT NOT NULL DEFAULT '';");
  }
  if (!columns.has('personal_review')) {
    db.exec("ALTER TABLE books ADD COLUMN personal_review TEXT NOT NULL DEFAULT '';");
  }
}
