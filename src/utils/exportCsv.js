function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportBooksToCsv(books, libraryName = 'biblioteca') {
  const headers = [
    'ID',
    'Título',
    'Autor',
    'Categoría',
    'ISBN',
    'Año',
    'Editorial',
    'Idioma',
    'Ubicación',
    'Stock total',
    'Disponibles',
    'Destacado',
    'Estado de lectura',
    'Calificación',
    'Página actual',
    'Páginas totales',
    'Reseña personal',
    'URL Portada',
    'Descripción',
  ];

  const statusLabels = {
    unread: 'Por leer',
    reading: 'Leyendo',
    completed: 'Leído',
  };

  const rows = books.map((b) => [
    b.id,
    b.title,
    b.author,
    b.category_name || 'Sin categoría',
    b.isbn || '',
    b.published_year ?? '',
    b.publisher || '',
    b.language || '',
    b.shelf_location || '',
    b.stock_total,
    b.stock_available,
    b.is_featured ? 'Sí' : 'No',
    statusLabels[b.reading_status] || 'Por leer',
    b.rating ? `${b.rating}/5` : '',
    b.current_page || 1,
    b.total_pages || '',
    b.personal_review || '',
    b.cover_url || '',
    b.description || '',
  ]);

  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];

  // UTF-8 BOM ensures Excel preserves accents and Spanish characters
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });

  const slug = libraryName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'biblioteca';

  const dateTag = new Date().toISOString().slice(0, 10);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `catalogo-${slug}-${dateTag}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
