import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { createDatabase } from '../src/db/database.js';
import { seedIfEmpty } from '../src/db/seed.js';

describe('API de Gestión de Biblioteca', () => {
  let db;
  let server;
  let baseUrl;

  before(async () => {
    process.env.DISABLE_AUTO_COVER = 'true';
    db = createDatabase(':memory:');
    seedIfEmpty(db);
    const app = createApp(db);

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  async function request(path, options = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
      headers: { 'Content-Type': 'application/json', ...options.headers },
      ...options,
    });
    const body = await res.json();
    return { status: res.status, body };
  }

  it('GET /api/health devuelve estado ok y estadísticas iniciales', async () => {
    const { status, body } = await request('/api/health');
    assert.equal(status, 200);
    assert.equal(body.status, 'ok');
    assert.equal(body.stats.total_categories, 5);
    assert.equal(body.stats.total_books, 5);
    assert.equal(body.stats.featured_books, 2);
    assert.equal(body.stats.total_copies, 17);
    assert.equal(body.stats.available_copies, 13);
  });

  it('GET/PUT /api/settings permite personalizar identidad y tema', async () => {
    const getRes = await request('/api/settings');
    assert.equal(getRes.status, 200);
    assert.equal(getRes.body.data.library_name, 'Ateneo');
    assert.equal(getRes.body.data.accent_palette, 'walnut');

    const updateRes = await request('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({
        library_name: 'Biblioteca Alejandría',
        library_subtitle: 'Archivo personal y sala de lectura',
        accent_palette: 'cognac',
        theme_mode: 'dark',
        logo_icon: 'columns',
      }),
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.data.library_name, 'Biblioteca Alejandría');
    assert.equal(updateRes.body.data.accent_palette, 'cognac');
    assert.equal(updateRes.body.data.theme_mode, 'dark');

    const badTheme = await request('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({ accent_palette: 'neon-pink' }),
    });
    assert.equal(badTheme.status, 400);
  });

  it('CRUD completo de categorías y validaciones', async () => {
    const listRes = await request('/api/categories');
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.length, 5);
    assert.equal(typeof listRes.body.data[0].books_count, 'number');

    const createRes = await request('/api/categories', {
      method: 'POST',
      body: JSON.stringify({ name: 'Poesía', description: 'Obras poéticas y antologías.' }),
    });
    assert.equal(createRes.status, 201);
    const createdId = createRes.body.data.id;
    assert.equal(createRes.body.data.name, 'Poesía');

    // Duplicado (case-insensitive)
    const dupRes = await request('/api/categories', {
      method: 'POST',
      body: JSON.stringify({ name: 'poesía' }),
    });
    assert.equal(dupRes.status, 409);

    // Actualización
    const updateRes = await request(`/api/categories/${createdId}`, {
      method: 'PUT',
      body: JSON.stringify({ description: 'Poesía clásica y contemporánea.' }),
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.data.description, 'Poesía clásica y contemporánea.');

    // Búsqueda
    const searchRes = await request('/api/categories?search=poes');
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.data.length, 1);

    // Eliminación
    const deleteRes = await request(`/api/categories/${createdId}`, { method: 'DELETE' });
    assert.equal(deleteRes.status, 200);

    const notFoundRes = await request(`/api/categories/${createdId}`);
    assert.equal(notFoundRes.status, 404);
  });

  it('CRUD de libros, búsqueda, filtros, paginación y control de stock', async () => {
    // Crear libro con campos extendidos
    const createRes = await request('/api/books', {
      method: 'POST',
      body: JSON.stringify({
        title: 'El Aleph',
        author: 'Jorge Luis Borges',
        isbn: '978-8420633114',
        published_year: 1949,
        publisher: 'Editorial Losada',
        cover_url: 'https://example.com/aleph.jpg',
        shelf_location: 'Sala Sur · Estante 09',
        language: 'Español',
        is_featured: true,
        category_id: 1,
        stock_total: 2,
        stock_available: 2,
      }),
    });
    assert.equal(createRes.status, 201);
    const bookId = createRes.body.data.id;
    assert.equal(createRes.body.data.category_name, 'Novela');
    assert.equal(createRes.body.data.shelf_location, 'Sala Sur · Estante 09');
    assert.equal(createRes.body.data.language, 'Español');
    assert.equal(createRes.body.data.is_featured, true);

    // Filtrar por destacados e idioma
    const featRes = await request('/api/books?featured=true&language=Español');
    assert.equal(featRes.status, 200);
    assert.ok(featRes.body.data.some((b) => b.id === bookId));

    // Toggle destacado
    const toggleFeatRes = await request(`/api/books/${bookId}/featured`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    });
    assert.equal(toggleFeatRes.status, 200);
    assert.equal(toggleFeatRes.body.data.is_featured, false);

    // ISBN duplicado
    const dupIsbnRes = await request('/api/books', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Duplicado',
        author: 'Otro Autor',
        isbn: '978-8420633114',
      }),
    });
    assert.equal(dupIsbnRes.status, 409);

    // Stock disponible mayor que total -> 400
    const badStockCreate = await request('/api/books', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Inválido',
        author: 'Autor',
        stock_total: 1,
        stock_available: 3,
      }),
    });
    assert.equal(badStockCreate.status, 400);

    // Búsqueda y paginación
    const searchRes = await request('/api/books?search=Borges&page=1&limit=10');
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.data.length, 1);
    assert.equal(searchRes.body.pagination.total, 1);

    // Ajuste de stock relativo (prestar 2 ejemplares hasta agotar)
    const lendRes = await request(`/api/books/${bookId}/stock`, {
      method: 'PATCH',
      body: JSON.stringify({ delta_available: -2 }),
    });
    assert.equal(lendRes.status, 200);
    assert.equal(lendRes.body.data.stock_available, 0);

    // Intentar prestar uno más sin stock disponible -> 400
    const overLendRes = await request(`/api/books/${bookId}/stock`, {
      method: 'PATCH',
      body: JSON.stringify({ delta_available: -1 }),
    });
    assert.equal(overLendRes.status, 400);

    // Filtrar agotados (available=false)
    const outOfStockRes = await request('/api/books?available=false');
    assert.equal(outOfStockRes.status, 200);
    assert.equal(outOfStockRes.body.data.length, 1);
    assert.equal(outOfStockRes.body.data[0].id, bookId);

    // Comprar 1 copia nueva y devolver 1 copia
    const restockRes = await request(`/api/books/${bookId}/stock`, {
      method: 'PATCH',
      body: JSON.stringify({ delta_total: 1, delta_available: 2 }),
    });
    assert.equal(restockRes.status, 200);
    assert.equal(restockRes.body.data.stock_total, 3);
    assert.equal(restockRes.body.data.stock_available, 2);

    // Actualización PUT
    const updateRes = await request(`/api/books/${bookId}`, {
      method: 'PUT',
      body: JSON.stringify({ description: 'Cuentos clásicos argentinos.' }),
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.data.description, 'Cuentos clásicos argentinos.');

    // Eliminar libro
    const deleteRes = await request(`/api/books/${bookId}`, { method: 'DELETE' });
    assert.equal(deleteRes.status, 200);

    const afterDeleteRes = await request(`/api/books/${bookId}`);
    assert.equal(afterDeleteRes.status, 404);
  });

  it('Permite guardar y leer contenido paginado en un libro local y valida /api/explore', async () => {
    const sampleChapter = Array.from({ length: 120 }, (_, i) => `Párrafo ${i + 1}: En un lugar de la Mancha, de cuyo nombre no quiero acordarme.`).join('\n\n');

    const saveRes = await request('/api/books/1/content', {
      method: 'PUT',
      body: JSON.stringify({ content_text: sampleChapter }),
    });
    assert.equal(saveRes.status, 200);
    assert.equal(saveRes.body.data.has_local_content, true);

    const page1 = await request('/api/books/1/content?page=1');
    assert.equal(page1.status, 200);
    assert.equal(page1.body.data.mode, 'local_text');
    assert.ok(page1.body.data.total_pages >= 2);
    assert.ok(page1.body.data.content.includes('Párrafo 1:'));

    const page2 = await request('/api/books/1/content?page=2');
    assert.equal(page2.status, 200);
    assert.equal(page2.body.data.page, 2);
    assert.notEqual(page2.body.data.content, page1.body.data.content);

    // Validaciones en /api/explore/search
    const shortQuery = await request('/api/explore/search?q=a');
    assert.equal(shortQuery.status, 400);

    const badSource = await request('/api/explore/search?q=quijote&source=invalida');
    assert.equal(badSource.status, 400);
  });

  it('Gestiona progreso de lectura, calificación, reseña y notas/citas por libro', async () => {
    // Actualizar progreso de página -> cambia automáticamente a "reading"
    const progressRes = await request('/api/books/1/reading', {
      method: 'PATCH',
      body: JSON.stringify({
        current_page: 4,
        total_pages: 20,
        rating: 5,
        personal_review: 'Obra maestra del realismo mágico.',
      }),
    });
    assert.equal(progressRes.status, 200);
    assert.equal(progressRes.body.data.reading_status, 'reading');
    assert.equal(progressRes.body.data.current_page, 4);
    assert.equal(progressRes.body.data.total_pages, 20);
    assert.equal(progressRes.body.data.rating, 5);
    assert.equal(progressRes.body.data.personal_review, 'Obra maestra del realismo mágico.');

    // Filtrar por estado de lectura
    const readingList = await request('/api/books?reading_status=reading');
    assert.equal(readingList.status, 200);
    assert.ok(readingList.body.data.some((b) => b.id === 1));

    // Calificación fuera de rango -> 400
    const badRating = await request('/api/books/1/reading', {
      method: 'PATCH',
      body: JSON.stringify({ rating: 7 }),
    });
    assert.equal(badRating.status, 400);

    // Crear nota con cita y página
    const createNote = await request('/api/books/1/notes', {
      method: 'POST',
      body: JSON.stringify({
        quote: 'Muchos años después, frente al pelotón de fusilamiento...',
        note: 'Uno de los inicios más memorables de la literatura.',
        page_number: 1,
      }),
    });
    assert.equal(createNote.status, 201);
    const noteId = createNote.body.data.id;

    // Verificar listado y notes_count
    const notesList = await request('/api/books/1/notes');
    assert.equal(notesList.status, 200);
    assert.equal(notesList.body.data.length, 1);

    const bookWithCount = await request('/api/books/1');
    assert.equal(bookWithCount.body.data.notes_count, 1);

    // Eliminar nota
    const delNote = await request(`/api/books/1/notes/${noteId}`, { method: 'DELETE' });
    assert.equal(delNote.status, 200);

    const notesAfter = await request('/api/books/1/notes');
    assert.equal(notesAfter.body.data.length, 0);
  });

  it('Maneja rutas inexistentes y JSON malformado correctamente', async () => {
    const notFound = await request('/api/ruta-inexistente');
    assert.equal(notFound.status, 404);

    const badJson = await fetch(`${baseUrl}/api/books`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{ json invalido',
    });
    assert.equal(badJson.status, 400);
  });
});
