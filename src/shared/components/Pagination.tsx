import { useEffect, useId, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const PAGE_SIZES = [10, 20, 40] as const;

export function useLocalPagination(total: number, resetKey?: string) {
  const [page, setPage] = useState(0),
    [pageSize, setPageSize] = useState(10);
  const lastPage = Math.max(0, Math.ceil(total / pageSize) - 1);
  const current = Math.min(page, lastPage);
  useEffect(() => setPage(0), [resetKey]);
  useEffect(() => {
    setPage((p) => Math.min(p, lastPage));
  }, [lastPage]);
  return {
    page: current,
    pageSize,
    setPage,
    changeSize: (size: number) => {
      setPageSize(size);
      setPage(0);
    },
    start: current * pageSize,
    end: (current + 1) * pageSize,
  };
}

export default function Pagination({
  total,
  page,
  pageSize,
  onPage,
  onSize,
  label,
  busy = false,
}: {
  total: number;
  page: number;
  pageSize: number;
  onPage: (page: number) => void;
  onSize: (size: number) => void;
  label: string;
  busy?: boolean;
}) {
  const id = useId();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav className="pagination" aria-label={'Paginación de ' + label}>
      <label className="page-size" htmlFor={id}>
        Registros por página
        <select
          id={id}
          aria-label={'Registros por página de ' + label}
          value={pageSize}
          onChange={(e) => onSize(Number(e.target.value))}
        >
          {PAGE_SIZES.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </label>
      <span>
        {total
          ? `${page * pageSize + 1}–${Math.min((page + 1) * pageSize, total)} de ${total}`
          : '0 registros'}{' '}
        · Página {page + 1} de {pages}
      </span>
      <div>
        <button
          disabled={page === 0 || busy}
          onClick={() => onPage(page - 1)}
          aria-label={'Resultados anteriores de ' + label}
        >
          <ChevronLeft size={16} />
        </button>
        <button
          disabled={page >= pages - 1 || busy}
          onClick={() => onPage(page + 1)}
          aria-label={'Resultados siguientes de ' + label}
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </nav>
  );
}
