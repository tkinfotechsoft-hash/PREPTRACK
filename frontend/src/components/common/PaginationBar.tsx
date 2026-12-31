import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

export function usePagination<T>(items: T[], initialPageSize = 10) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [totalPages, page]);

  const paginatedItems = useMemo(() => {
    const start = (page - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, page, pageSize]);

  return {
    page,
    setPage,
    pageSize,
    setPageSize: (size: number) => {
      setPageSize(size);
      setPage(1);
    },
    totalItems,
    totalPages,
    paginatedItems,
  };
}

interface PaginationBarProps {
  page: number;
  totalPages: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  page,
  totalPages,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
}) => {
  if (totalItems === 0) return null;

  const startItem = (page - 1) * pageSize + 1;
  const endItem = Math.min(totalItems, page * pageSize);

  return (
    <div
      className="erp-card p-card flex-between mt-16"
      style={{ padding: '10px 14px', fontSize: 12.5 }}
    >
      <div className="flex-row">
        <span className="text-muted">Rows:</span>
        <select
          className="form-control"
          style={{ width: 'auto', minHeight: 32, padding: '4px 8px', fontSize: 12.5 }}
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          aria-label="Rows per page"
        >
          {[5, 10, 20, 50, 100].map((sz) => (
            <option key={sz} value={sz}>
              {sz}
            </option>
          ))}
        </select>
        <span className="text-muted">
          Showing <strong>{startItem}–{endItem}</strong> of <strong>{totalItems}</strong>
        </span>
      </div>

      <div className="flex-row">
        <button
          type="button"
          className="btn btn-secondary btn-sm btn-icon"
          disabled={page <= 1}
          onClick={() => onPageChange(1)}
          data-tooltip="First Page"
          aria-label="First Page"
        >
          <ChevronsLeft size={15} />
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm btn-icon"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          data-tooltip="Previous Page"
          aria-label="Previous Page"
        >
          <ChevronLeft size={15} />
        </button>
        <span className="text-muted" style={{ padding: '0 6px', fontWeight: 600 }}>
          {page} / {totalPages}
        </span>
        <button
          type="button"
          className="btn btn-secondary btn-sm btn-icon"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          data-tooltip="Next Page"
          aria-label="Next Page"
        >
          <ChevronRight size={15} />
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm btn-icon"
          disabled={page >= totalPages}
          onClick={() => onPageChange(totalPages)}
          data-tooltip="Last Page"
          aria-label="Last Page"
        >
          <ChevronsRight size={15} />
        </button>
      </div>
    </div>
  );
};
