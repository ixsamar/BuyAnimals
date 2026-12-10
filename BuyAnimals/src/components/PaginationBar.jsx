import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function PaginationBar({
  currentPage,
  totalPages,
  onPageChange,
}) {
  if (totalPages <= 1) {
    return null;
  }

  const pages = Array.from({ length: totalPages }, (_, index) => index + 1);

  return (
    <nav
      className="mt-8 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2"
      aria-label="Listings pagination"
    >
      <button
        type="button"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#D8CFBE] bg-white px-3.5 py-2 text-sm font-semibold text-[#1F2933] shadow-xs transition-colors hover:border-[#2D5A3D] hover:bg-[#EAF2EC] disabled:cursor-not-allowed disabled:opacity-45"
      >
        <ChevronLeft className="h-4 w-4" />
        <span>Previous</span>
      </button>

      <div className="flex items-center gap-1.5">
        {pages.map((page) => {
          const isActive = page === currentPage;
          return (
            <button
              key={page}
              type="button"
              onClick={() => onPageChange(page)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex h-11 min-w-[44px] items-center justify-center rounded-xl px-3 text-sm font-bold transition-all ${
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
        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#D8CFBE] bg-white px-3.5 py-2 text-sm font-semibold text-[#1F2933] shadow-xs transition-colors hover:border-[#2D5A3D] hover:bg-[#EAF2EC] disabled:cursor-not-allowed disabled:opacity-45"
      >
        <span>Next</span>
        <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
}
