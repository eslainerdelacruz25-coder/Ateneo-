export class AppError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'El cuerpo de la petición no es un JSON válido.',
    });
  }

  if (err?.code === 'ERR_SQLITE_ERROR' || String(err?.message || '').includes('UNIQUE constraint failed')) {
    const msg = String(err.message || '');
    if (msg.includes('categories.name')) {
      return res.status(409).json({ error: 'Ya existe una categoría con ese nombre.' });
    }
    if (msg.includes('books.isbn')) {
      return res.status(409).json({ error: 'Ya existe un libro registrado con ese ISBN.' });
    }
    if (msg.includes('CHECK constraint failed')) {
      return res.status(400).json({ error: 'Los valores de stock no cumplen las restricciones válidas.' });
    }
  }

  console.error(err);
  return res.status(500).json({
    error: 'Error interno del servidor.',
  });
}
