import { Button } from '@heroui/react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import type { ReactNode } from 'react';

type Props = {
  pagina: number;
  totalPaginas: number;
  onPageChange: (pagina: number) => void;
  isLoading?: boolean;
  showPageNumbers?: boolean;
  maxVisiblePages?: number;
  className?: string;
  renderInfo?: (pagina: number, totalPaginas: number) => ReactNode;
};

export function Pagination({
  pagina,
  totalPaginas,
  onPageChange,
  isLoading = false,
  showPageNumbers = true,
  maxVisiblePages = 5,
  className,
  renderInfo,
}: Props) {
  if (totalPaginas <= 1) {
    return null;
  }

  const goToPage = (p: number) => {
    if (p >= 1 && p <= totalPaginas && p !== pagina && !isLoading) {
      onPageChange(p);
    }
  };

  const pages = showPageNumbers
    ? (() => {
        const pages: number[] = [];
        const half = Math.floor(maxVisiblePages / 2);
        let start = Math.max(1, pagina - half);
        const end = Math.min(totalPaginas, start + maxVisiblePages - 1);

        if (end - start + 1 < maxVisiblePages) {
          start = Math.max(1, end - maxVisiblePages + 1);
        }

        for (let i = start; i <= end; i++) {
          pages.push(i);
        }
        return pages;
      })()
    : [];

  return (
    <nav
      aria-label="Paginación"
      className={`flex flex-col items-center justify-between gap-3 sm:flex-row ${className ?? ''}`}
    >
      {renderInfo ? (
        <div className="w-full text-sm text-primary-dark/60 sm:order-1 sm:w-auto">
          {renderInfo(pagina, totalPaginas)}
        </div>
      ) : null}

      <div className="flex items-center gap-1 sm:order-2">
        <Button
          variant="ghost"
          size="sm"
          isDisabled={pagina === 1 || isLoading}
          onPress={() => goToPage(1)}
          aria-label="Primera página"
        >
          <ChevronsLeft className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          isDisabled={pagina === 1 || isLoading}
          onPress={() => goToPage(pagina - 1)}
          aria-label="Página anterior"
        >
          <ChevronLeft className="size-4" />
        </Button>

        {showPageNumbers && (
          <div
            className="flex items-center gap-1"
            role="group"
            aria-label="Páginas"
          >
            {pages.length > 0 && pages[0] > 1 && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  isDisabled={isLoading}
                  onPress={() => goToPage(1)}
                  aria-label="Página 1"
                >
                  1
                </Button>
                {pages[0] > 2 && (
                  <span
                    className="px-2 text-primary-dark/40"
                    aria-hidden="true"
                  >
                    …
                  </span>
                )}
              </>
            )}

            {pages.map((p) => (
              <Button
                key={p}
                variant={p === pagina ? 'primary' : 'ghost'}
                size="sm"
                isDisabled={p === pagina || isLoading}
                onPress={() => goToPage(p)}
                aria-label={`Página ${p}`}
                aria-current={p === pagina ? 'page' : undefined}
              >
                {p}
              </Button>
            ))}

            {pages.length > 0 && pages[pages.length - 1] < totalPaginas && (
              <>
                {pages[pages.length - 1] < totalPaginas - 1 && (
                  <span
                    className="px-2 text-primary-dark/40"
                    aria-hidden="true"
                  >
                    …
                  </span>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  isDisabled={isLoading}
                  onPress={() => goToPage(totalPaginas)}
                  aria-label={`Página ${totalPaginas}`}
                >
                  {totalPaginas}
                </Button>
              </>
            )}
          </div>
        )}

        <Button
          variant="ghost"
          size="sm"
          isDisabled={pagina === totalPaginas || isLoading}
          onPress={() => goToPage(pagina + 1)}
          aria-label="Página siguiente"
        >
          <ChevronRight className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          isDisabled={pagina === totalPaginas || isLoading}
          onPress={() => goToPage(totalPaginas)}
          aria-label="Última página"
        >
          <ChevronsRight className="size-4" />
        </Button>
      </div>
    </nav>
  );
}
