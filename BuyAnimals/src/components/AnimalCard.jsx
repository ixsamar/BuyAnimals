import { useState } from 'react';
import { Check, MapPin, Share2 } from 'lucide-react';
import { formatDistanceLabel, formatListingPrice } from '../utils/formatters';

export default function AnimalCard({ animal, onSelect }) {
  const [copied, setCopied] = useState(false);

  const isFree = animal.isFree || Number(animal.price) <= 0;
  const priceLabel = formatListingPrice(animal);
  const distanceLabel = formatDistanceLabel(animal.distanceKm);

  const handleShare = async (event) => {
    event.stopPropagation();

    const listingUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/Listing/${encodeURIComponent(animal.id)}`
        : `/Listing/${encodeURIComponent(animal.id)}`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: animal.breedName,
          text: animal.breedName,
          url: listingUrl,
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(listingUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = listingUrl;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure in restricted contexts
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(animal)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(animal);
        }
      }}
      className="group flex w-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#E7E0D3] bg-white text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C9BFA8] hover:shadow-md active:scale-[0.99]"
    >
      {/* 4:3 Photo Container with animated gradient backdrop for uncropped images */}
      <div className="animated-photo-frame relative aspect-[4/3] w-full overflow-hidden">
        <img
          src={animal.image}
          alt={animal.breedName}
          loading="lazy"
          className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
        />

        {/* Top Badge: Free or Price (Balanced frosted glass style) */}
        <span
          className={`absolute top-2 left-2 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide shadow-sm backdrop-blur-sm sm:top-2.5 sm:left-2.5 sm:px-3 sm:py-1 sm:text-xs ${
            isFree
              ? 'border-white/35 bg-[#1F6E43]/55 text-white drop-shadow-xs'
              : 'border-white/30 bg-[#1F2933]/55 text-white drop-shadow-xs'
          }`}
        >
          {priceLabel}
        </span>

        {/* Category Pill (Balanced frosted glass style) */}
        <span className="absolute top-2 right-2 rounded-full border border-white/50 bg-white/55 px-2 py-0.5 text-[10px] font-extrabold text-[#1F2933] shadow-xs backdrop-blur-sm sm:top-2.5 sm:right-2.5 sm:px-2.5 sm:py-1 sm:text-[11px]">
          {animal.category}
        </span>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between gap-1.5 p-2.5 sm:gap-2 sm:p-3.5">
        <div>
          <h3 className="line-clamp-1 text-sm font-bold text-[#1F2933] group-hover:text-[#2D5A3D] sm:text-base">
            {animal.breedName}
          </h3>
          {animal.areaName && (
            <p className="mt-0.5 line-clamp-1 text-[11px] font-medium text-[#6B767B] sm:text-xs">
              {animal.areaName}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[#F1ECE2] pt-2 text-[11px] font-semibold text-[#2D5A3D] sm:pt-2.5 sm:text-xs">
          <span className="inline-flex min-w-0 items-center gap-1 truncate">
            <MapPin className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
            <span className="truncate">{distanceLabel}</span>
          </span>

          <button
            type="button"
            onClick={handleShare}
            aria-label={`Share ${animal.breedName}`}
            title="Share listing"
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold transition-colors ${
              copied
                ? 'bg-[#EAF2EC] text-[#1F6E43]'
                : 'bg-[#FAF7F2] text-[#2D5A3D] hover:bg-[#EAF2EC]'
            }`}
          >
            {copied ? (
              <>
                <Check className="h-3 w-3" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Share2 className="h-3 w-3" />
                <span>Share</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
