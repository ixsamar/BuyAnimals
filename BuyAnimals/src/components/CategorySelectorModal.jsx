import { useState } from 'react';
import { Check, LayoutGrid, Plus, Search, X } from 'lucide-react';
import { useKeyboardAvoidance } from '../hooks/useKeyboardAvoidance';

export default function CategorySelectorModal({
  isOpen,
  title = 'Browse by Category',
  subtitle = 'Choose an animal type to filter nearby listings',
  categories,
  selectedCategory,
  categoryCounts = null,
  allowCreate = false,
  onCreateCategory = null,
  onSelectCategory,
  onClose,
}) {
  const [filterText, setFilterText] = useState('');
  const { modalOverlayStyle } = useKeyboardAvoidance();

  if (!isOpen) return null;

  const q = filterText.trim().toLowerCase();
  const visibleCategories = q
    ? categories.filter(
        (cat) =>
          cat.label.toLowerCase().includes(q) ||
          cat.description?.toLowerCase().includes(q)
      )
    : categories;

  const handleCreate = async (nameToCreate) => {
    const clean = String(nameToCreate || '').trim();
    if (!clean || !onCreateCategory) return;
    const createdId = await onCreateCategory(clean);
    setFilterText('');
    if (createdId) {
      onSelectCategory(createdId);
      onClose();
    }
  };

  return (
    <div
      style={modalOverlayStyle}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-selector-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-full w-full flex-col overflow-hidden rounded-t-2xl bg-[#FAF7F2] shadow-2xl sm:max-h-[88vh] sm:max-w-5xl sm:rounded-2xl animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5DEC9] bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF2EC] text-[#2D5A3D]">
              <LayoutGrid className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="category-selector-title"
                className="text-base font-bold text-[#1F2933]"
              >
                {title} ({categories.filter((c) => c.id !== 'All').length})
              </h2>
              <p className="text-xs text-[#5F6C72]">{subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#5F6C72] transition-colors hover:bg-[#F2EDE4] hover:text-[#1F2933]"
            aria-label="Close category selector"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Quick Search Filter */}
        <div className="border-b border-[#EFEAE0] bg-white px-4 py-3 sm:px-5">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B767B]" />
              <input
                type="text"
                autoFocus
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && allowCreate && visibleCategories.length === 0) {
                    e.preventDefault();
                    handleCreate(filterText);
                  }
                }}
                placeholder="Search category (e.g. Horses, Rabbits, Quails, Fish)..."
                className="min-h-[42px] w-full rounded-xl border border-[#D8CFBE] bg-[#FAF7F2] py-2 pr-8 pl-9 text-sm font-medium text-[#1F2933] placeholder:text-[#9AA3A7] focus:border-[#2D5A3D] focus:bg-white focus:outline-none"
              />
              {filterText && (
                <button
                  type="button"
                  onClick={() => setFilterText('')}
                  aria-label="Clear category search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1 text-[#6B767B] hover:bg-[#EFEAE0]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {allowCreate && filterText.trim() && visibleCategories.length === 0 && (
              <button
                type="button"
                onClick={() => handleCreate(filterText)}
                className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-[#2D5A3D] px-4 text-xs font-bold text-white hover:bg-[#22462F]"
              >
                <Plus className="h-4 w-4" />
                <span>Add &ldquo;{filterText.trim()}&rdquo;</span>
              </button>
            )}
          </div>
        </div>

        {/* Multi-Row Category Grid */}
        <div className="grid grid-cols-2 gap-2.5 overflow-y-auto p-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 sm:gap-3 sm:p-5">
          {visibleCategories.length > 0 ? (
            visibleCategories.map((category) => {
              const isSelected = selectedCategory === category.id;
              const count = categoryCounts?.[category.id];

              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => {
                    onSelectCategory(category.id);
                    onClose();
                  }}
                  className={`relative flex min-h-[84px] flex-col items-start justify-between rounded-2xl border p-3 text-left transition-all active:scale-[0.98] ${
                    isSelected
                      ? 'border-[#2D5A3D] bg-[#EAF2EC] ring-2 ring-[#2D5A3D]/20'
                      : 'border-[#E5DEC9] bg-white hover:border-[#2D5A3D]/50 hover:bg-[#F6FAF7]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-2xl leading-none" aria-hidden="true">
                      {category.emoji}
                    </span>
                    {isSelected ? (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2D5A3D] text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    ) : typeof count === 'number' ? (
                      <span className="rounded-full bg-[#F3EFE6] px-2 py-0.5 text-[11px] font-bold text-[#6B767B]">
                        {count}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-2">
                    <p className="text-sm font-bold text-[#1F2933]">
                      {category.label}
                    </p>
                    <p className="line-clamp-1 text-[11px] font-medium text-[#6B767B]">
                      {category.description}
                    </p>
                  </div>
                </button>
              );
            })
          ) : (
            <div className="col-span-full py-10 text-center">
              <p className="text-sm font-bold text-[#1F2933]">
                No category matching &ldquo;{filterText}&rdquo;
              </p>
              {allowCreate && filterText.trim() && (
                <button
                  type="button"
                  onClick={() => handleCreate(filterText)}
                  className="mt-3 inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#2D5A3D] px-5 py-2 text-xs font-bold text-white hover:bg-[#22462F]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Create &ldquo;{filterText.trim()}&rdquo; Category</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
