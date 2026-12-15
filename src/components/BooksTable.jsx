import { BookCover } from './BookCover';
import {
  BookOpenIcon,
  EditIcon,
  MinusIcon,
  PlusIcon,
  SlidersIcon,
  StarIcon,
  TrashIcon,
} from './Icons';

export function BooksTable({
  books,
  busyStockId,
  onSelect,
  onRead,
  onQuickStock,
  onToggleFeatured,
  onOpenStockModal,
  onEdit,
  onDelete,
}) {
  return (
    <div className="table-wrap">
      <table className="books-table">
        <thead>
          <tr>
            <th aria-label="Destacado" />
            <th>Obra</th>
            <th>Colección</th>
            <th>Ubicación e idioma</th>
            <th>Existencias</th>
            <th className="text-right">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {books.map((book) => {
            const busy = busyStockId === book.id;
            const stockStatus =
              book.stock_available === 0
                ? 'out'
                : book.stock_available === 1
                  ? 'low'
                  : 'ok';

            return (
              <tr key={book.id} className={book.is_featured ? 'table-row--featured' : ''}>
                <td className="table-star-cell">
                  <button
                    type="button"
                    className={`star-btn ${book.is_featured ? 'star-btn--active' : ''}`}
                    onClick={() => onToggleFeatured(book)}
                    title={book.is_featured ? 'Quitar de destacados' : 'Marcar como destacado'}
                    aria-label={book.is_featured ? `Quitar ${book.title} de destacados` : `Destacar ${book.title}`}
                  >
                    <StarIcon size={14} filled={book.is_featured} />
                  </button>
                </td>
                <td>
                  <button
                    type="button"
                    className="table-book-trigger"
                    onClick={() => onSelect?.(book)}
                  >
                    <BookCover title={book.title} author={book.author} coverUrl={book.cover_url} size="sm" />
                    <div className="table-book-info">
                      <strong>{book.title}</strong>
                      <span>
                        {book.author}
                        {book.published_year ? ` · ${book.published_year}` : ''}
                      </span>
                      {book.isbn && <small className="mono">{book.isbn}</small>}
                    </div>
                  </button>
                </td>
                <td>
                  <span className="category-eyebrow">
                    {book.category_name || 'Sin categoría'}
                  </span>
                </td>
                <td>
                  <div className="table-location">
                    <span>{book.shelf_location || 'Sin asignar'}</span>
                    <small>{book.language || '—'}</small>
                  </div>
                </td>
                <td>
                  <div className="table-stock">
                    <span className={`status-indicator status-indicator--${stockStatus}`}>
                      <span className="status-indicator__dot" />
                      <span className="tabular">{book.stock_available} / {book.stock_total}</span>
                    </span>
                    <div className="table-stock-btns">
                      <button
                        type="button"
                        className="btn btn--subtle btn--icon"
                        disabled={busy || book.stock_available <= 0}
                        onClick={() => onQuickStock(book, -1)}
                        title="Prestar (-1)"
                        aria-label={`Prestar ${book.title}`}
                      >
                        <MinusIcon size={12} />
                      </button>
                      <button
                        type="button"
                        className="btn btn--subtle btn--icon"
                        disabled={busy || book.stock_available >= book.stock_total}
                        onClick={() => onQuickStock(book, 1)}
                        title="Devolver (+1)"
                        aria-label={`Devolver ${book.title}`}
                      >
                        <PlusIcon size={12} />
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--icon"
                        onClick={() => onOpenStockModal(book)}
                        title="Ajustar stock"
                        aria-label={`Ajustar stock de ${book.title}`}
                      >
                        <SlidersIcon size={13} />
                      </button>
                    </div>
                  </div>
                </td>
                <td className="text-right">
                  <div className="table-actions">
                    <button
                      type="button"
                      className="btn btn--subtle btn--sm"
                      onClick={() => onRead(book)}
                      title="Leer contenido"
                    >
                      <BookOpenIcon size={13} />
                      Leer
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--icon"
                      onClick={() => onEdit(book)}
                      title="Editar obra"
                      aria-label={`Editar ${book.title}`}
                    >
                      <EditIcon size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn--danger-ghost btn--icon"
                      onClick={() => onDelete(book)}
                      title="Eliminar obra"
                      aria-label={`Eliminar ${book.title}`}
                    >
                      <TrashIcon size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
