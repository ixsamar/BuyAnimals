import { ArrowLeft } from 'lucide-react';

export default function SubpageHeader({
  title,
  subtitle = '',
  onBack,
  rightContent = null,
}) {
  return (
    <div className="sticky top-0 z-30 border-b border-[#E5DEC9] bg-[#FAF7F2]/95 shadow-2xs backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[1640px] items-center justify-between gap-3 px-3 py-2.5 sm:px-6 sm:py-3 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D8CFBE] bg-white text-[#1F2933] shadow-xs transition-colors hover:border-[#2D5A3D] hover:bg-[#EAF2EC] active:scale-95"
          >
            <ArrowLeft className="h-5 w-5 text-[#2D5A3D]" />
          </button>

          <div className="min-w-0">
            <h1 className="truncate text-base font-extrabold tracking-tight text-[#1F2933] sm:text-xl">
              {title}
            </h1>
            {subtitle && (
              <p className="truncate text-[11px] font-medium text-[#6B767B] sm:text-xs">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {rightContent && <div className="shrink-0">{rightContent}</div>}
      </div>
    </div>
  );
}
