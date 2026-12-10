import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function PaginationBar({
  currentPage,
  totalPages,
  onPageChange,
}) {
  if (totalPages <= 1) {
    return null;
  }

  const windowSize = Math.min(3, totalPages);
  const startPage = Math.max(
    1,
    Math.min(currentPage - 1, totalPages - windowSize + 1)
  );
  const visiblePages = Array.from(
    { length: windowSize },
    (_, index) => startPage + index
  );

  return (
    <nav
      className="mt-6 flex flex-nowrap items-center justify-center gap-1.5 sm:mt-8 sm:gap-2"
      aria-label="Listings pagination"
    >
      <button
        type="button"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-[#D8CFBE] bg-white px-2.5 text-xs font-semibold text-[#1F2933] shadow-xs transition-colors hover:border-[#2D5A3D] hover:bg-[#EAF2EC] disabled:cursor-not-allowed disabled:opacity-45 sm:h-11 sm:rounded-xl sm:px-3.5 sm:text-sm"
      >
        <ChevronLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        <span>Previous</span>
      </button>

      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
        {visiblePages.map((page) => {
          const isActive = page === currentPage;
          return (
            <button
              key={page}
              type="button"
              onClick={() => onPageChange(page)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex h-9 min-w-[36px] items-center justify-center rounded-lg px-2 text-xs font-bold transition-all sm:h-11 sm:min-w-[44px] sm:rounded-xl sm:px-3 sm:text-sm ${
                isActive
                  ? 'bg-[#2D5A3D] text-white shadow-sm'
                  : 'border border-[#D8CFBE] bg-white text-[#1F2933] hover:border-[#2D5A3D] hover:bg-[#EAF2EC]'
              }`}
            >
              {page}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-[#D8CFBE] bg-white px-2.5 text-xs font-semibold text-[#1F2933] shadow-xs transition-colors hover:border-[#2D5A3D] hover:bg-[#EAF2EC] disabled:cursor-not-allowed disabled:opacity-45 sm:h-11 sm:rounded-xl sm:px-3.5 sm:text-sm"
      >
        <span>Next</span>
        <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
      </button>
    </nav>
  );
}
