# API de Gestión de Biblioteca

API REST construida con **Node.js**, **Express 5** y **SQLite (`node:sqlite`)** para administrar libros, categorías y stock.

## Ejecución

Desde la raíz del proyecto:

```powershell
# Modo desarrollo con recarga automática (puerto 3001)
npm run dev:api

# Producción
npm run start:api

# Ejecutar pruebas automatizadas
npm run test:api
```

Al iniciar por primera vez se crea `server/data/biblioteca.db` y se cargan 5 categorías y 5 libros de ejemplo.

## Endpoints

### Estado
- `GET /api/health` — Estado del servicio y estadísticas generales del catálogo.

### Categorías (`/api/categories`)
- `GET /api/categories` — Lista categorías con `books_count`. Soporta `?search=texto`.
- `GET /api/categories/:id` — Obtiene una categoría por ID.
- `POST /api/categories` — Crea una categoría (`{ "name": "Ensayo", "description": "..." }`).
- `PUT /api/categories/:id` — Actualiza `name` y/o `description`.
- `DELETE /api/categories/:id` — Elimina la categoría (los libros asociados se conservan con `category_id: null`).

### Libros (`/api/books`)
- `GET /api/books` — Lista libros con paginación, búsqueda y filtros:
  - `search`: busca en título, autor, ISBN o editorial
  - `category_id`: filtra por ID de categoría (`none` para libros sin categoría)
  - `available`: `true` (con stock disponible) o `false` (agotados)
  - `sort`: `id`, `title`, `author`, `published_year`, `stock_total`, `stock_available`, `created_at`
  - `order`: `asc` o `desc`
  - `page` (defecto `1`) y `limit` (defecto `20`, máximo `100`)
- `GET /api/books/:id` — Obtiene un libro por ID con `category_name`.
- `POST /api/books` — Crea un libro:
  ```json
  {
    "title": "El Aleph",
    "author": "Jorge Luis Borges",
    "isbn": "978-8420633114",
    "published_year": 1949,
    "publisher": "Editorial Losada",
    "description": "Colección de cuentos fantásticos.",
    "category_id": 1,
    "stock_total": 3,
    "stock_available": 3
  }
  ```
- `PUT /api/books/:id` — Actualiza campos del libro.
- `PATCH /api/books/:id/stock` — Ajusta stock de forma relativa o absoluta:
  - Relativo: `{ "delta_available": -1 }` o `{ "delta_total": 2, "delta_available": 2 }`
  - Absoluto: `{ "stock_total": 5, "stock_available": 4 }`
- `DELETE /api/books/:id` — Elimina un libro.
