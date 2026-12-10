import { useEffect, useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';

const CITY_NODE_POSITIONS = [
  'top-1 left-2 sm:top-2 sm:left-3 [animation-delay:80ms]',
  'top-1 right-2 sm:top-2 sm:right-3 [animation-delay:180ms]',
  'bottom-1 left-2 sm:bottom-2 sm:left-3 [animation-delay:280ms]',
  'bottom-1 right-2 sm:bottom-2 sm:right-3 [animation-delay:380ms]',
];

const SAMPLE_ANIMAL_POOL = [
  { id: 'gir-cow', label: 'Gir Dairy Cow', image: '/api/images/sample-gir-cow.jpg' },
  { id: 'jersey-cow', label: 'Jersey Cow', image: '/api/images/sample-jersey-cow.jpg' },
  { id: 'buffalo', label: 'Murrah Buffalo', image: '/api/images/sample-buffalo.jpg' },
  { id: 'buffalo-2', label: 'Water Buffalo', image: '/api/images/sample-buffalo-2.jpg' },
  { id: 'calf', label: 'Sahiwal Calf', image: '/api/images/sample-calf.jpg' },
  { id: 'calf-2', label: 'Holstein Calf', image: '/api/images/sample-calf-2.jpg' },
  { id: 'jamunapari-goat', label: 'Jamunapari Goat', image: '/api/images/sample-jamunapari-goat.jpg' },
  { id: 'osmanabadi-goat', label: 'Osmanabadi Goat', image: '/api/images/sample-osmanabadi-goat.jpg' },
  { id: 'sheep', label: 'Nellore Sheep', image: '/api/images/sample-sheep.jpg' },
  { id: 'sheep-2', label: 'Suffolk Sheep', image: '/api/images/sample-sheep-2.jpg' },
  { id: 'horse', label: 'Marwari Horse', image: '/api/images/sample-horse.jpg' },
  { id: 'horse-2', label: 'Arabian Horse', image: '/api/images/sample-horse-2.jpg' },
  { id: 'pony', label: 'Shetland Pony', image: '/api/images/sample-pony.jpg' },
  { id: 'pony-2', label: 'Welsh Pony', image: '/api/images/sample-pony-2.jpg' },
  { id: 'donkey', label: 'Farm Donkey', image: '/api/images/sample-donkey.jpg' },
  { id: 'donkey-2', label: 'Poitou Donkey', image: '/api/images/sample-donkey-2.jpg' },
  { id: 'camel', label: 'Bikaneri Camel', image: '/api/images/sample-camel.jpg' },
  { id: 'camel-2', label: 'Bactrian Camel', image: '/api/images/sample-camel-2.jpg' },
  { id: 'beagle-dog', label: 'Beagle Dog', image: '/api/images/sample-beagle-dog.jpg' },
  { id: 'dog-2', label: 'Golden Retriever', image: '/api/images/sample-dog-2.jpg' },
  { id: 'labrador-puppy', label: 'Labrador Puppy', image: '/api/images/sample-labrador-puppy.jpg' },
  { id: 'puppy', label: 'Cream Puppy', image: '/api/images/sample-puppy.jpg' },
  { id: 'persian-cat', label: 'Persian Cat', image: '/api/images/sample-persian-cat.jpg' },
  { id: 'cat-2', label: 'Siamese Cat', image: '/api/images/sample-cat-2.jpg' },
  { id: 'tabby-kitten', label: 'Tabby Kitten', image: '/api/images/sample-tabby-kitten.jpg' },
  { id: 'kitten', label: 'Blue-Eyed Kitten', image: '/api/images/sample-kitten.jpg' },
  { id: 'holland-rabbit', label: 'Holland Lop Rabbit', image: '/api/images/sample-holland-rabbit.jpg' },
  { id: 'rabbit-2', label: 'Angora Bunny', image: '/api/images/sample-rabbit-2.jpg' },
  { id: 'hamster', label: 'Syrian Hamster', image: '/api/images/sample-hamster.jpg' },
  { id: 'hamster-2', label: 'Dwarf Hamster', image: '/api/images/sample-hamster-2.jpg' },
  { id: 'guinea-pig', label: 'American Guinea Pig', image: '/api/images/sample-guinea-pig.jpg' },
  { id: 'guinea-pig-2', label: 'Abyssinian Guinea Pig', image: '/api/images/sample-guinea-pig-2.jpg' },
  { id: 'rhode-hen', label: 'Rhode Island Hen', image: '/api/images/sample-rhode-hen.jpg' },
  { id: 'desi-hen', label: 'Desi Country Hen', image: '/api/images/sample-desi-hen.jpg' },
  { id: 'rooster', label: 'Aseel Rooster', image: '/api/images/sample-rooster.jpg' },
  { id: 'rooster-2', label: 'Silkie Rooster', image: '/api/images/sample-rooster-2.jpg' },
  { id: 'peking-ducks', label: 'Peking Ducks', image: '/api/images/sample-peking-ducks.jpg' },
  { id: 'duck-2', label: 'Runner Duck', image: '/api/images/sample-duck-2.jpg' },
  { id: 'goose', label: 'Embden Goose', image: '/api/images/sample-goose.jpg' },
  { id: 'goose-2', label: 'Toulouse Goose', image: '/api/images/sample-goose-2.jpg' },
  { id: 'turkey', label: 'Broad Turkey', image: '/api/images/sample-turkey.jpg' },
  { id: 'turkey-2', label: 'Heritage Turkey', image: '/api/images/sample-turkey-2.jpg' },
  { id: 'quail', label: 'Japanese Quail', image: '/api/images/sample-quail.jpg' },
  { id: 'quail-2', label: 'Crested Quail', image: '/api/images/sample-quail-2.jpg' },
  { id: 'pigeon', label: 'Racing Pigeon', image: '/api/images/sample-pigeon.jpg' },
  { id: 'pigeon-2', label: 'Fantail Pigeon', image: '/api/images/sample-pigeon-2.jpg' },
  { id: 'budgie-pair', label: 'Budgerigar Pair', image: '/api/images/sample-budgie-pair.jpg' },
  { id: 'bird-2', label: 'Green Budgie', image: '/api/images/sample-bird-2.jpg' },
  { id: 'lovebird', label: 'Peach Lovebird', image: '/api/images/sample-lovebird.jpg' },
  { id: 'lovebird-2', label: 'Fischer Lovebird', image: '/api/images/sample-lovebird-2.jpg' },
  { id: 'cockatiel', label: 'Cockatiel', image: '/api/images/sample-cockatiel.jpg' },
  { id: 'cockatiel-2', label: 'Galah Cockatoo', image: '/api/images/sample-cockatiel-2.jpg' },
  { id: 'finch', label: 'Zebra Finch', image: '/api/images/sample-finch.jpg' },
  { id: 'finch-2', label: 'Gouldian Finch', image: '/api/images/sample-finch-2.jpg' },
  { id: 'fish', label: 'Goldfish', image: '/api/images/sample-fish.jpg' },
  { id: 'fish-2', label: 'Koi Fish', image: '/api/images/sample-fish-2.jpg' },
  { id: 'turtle', label: 'Slider Turtle', image: '/api/images/sample-turtle.jpg' },
  { id: 'turtle-2', label: 'Painted Turtle', image: '/api/images/sample-turtle-2.jpg' },
  { id: 'more-1', label: 'Domestic Ferret', image: '/api/images/sample-more-1.jpg' },
  { id: 'more-2', label: 'Silver Chinchilla', image: '/api/images/sample-more-2.jpg' },
];

function pickRandomAnimalPhotos(count) {
  const pool = [...SAMPLE_ANIMAL_POOL];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

const RING_SLOT_COUNT = 12;

export default function SplashScreen({
  areaName = 'Your Area',
  geoStatus = 'idle',
  nearbyCities = [],
  onRequestLocation,
  onComplete,
}) {
  const [fadingOut, setFadingOut] = useState(false);
  const [randomAnimals] = useState(() => pickRandomAnimalPhotos(RING_SLOT_COUNT));

  useEffect(() => {
    const fadeTimer = setTimeout(() => {
      setFadingOut(true);
    }, 1550);

    const doneTimer = setTimeout(() => {
      onComplete?.();
    }, 1850);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [onComplete]);

  const shortLocation = String(areaName || 'Your Area').split(',')[0].trim();

  const displayCities =
    nearbyCities.length > 0
      ? nearbyCities.slice(0, 4)
      : ['Nearby Farms', 'Local Sellers', 'Free Adoptions', 'Verified Pets'];

  const renderLocationButton = (extraClass = '') => (
    <button
      type="button"
      onClick={() => onRequestLocation?.()}
      title={
        geoStatus === 'denied'
          ? 'Tap to allow browser location permission'
          : shortLocation
      }
      className={`inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#D6E6DB]/30 bg-[#1B3A26]/90 px-4 py-1.5 text-xs font-bold text-white shadow-md backdrop-blur-xs transition-colors hover:border-[#F59E0B]/60 hover:bg-[#1B3A26] ${extraClass}`}
    >
      <Navigation className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
      <span className="truncate">{shortLocation}</span>
      {geoStatus === 'denied' && (
        <span className="ml-1 rounded-full bg-[#F59E0B] px-2 py-0.5 text-[10px] font-extrabold text-[#1F2933]">
          Allow GPS
        </span>
      )}
    </button>
  );

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between overflow-hidden bg-[#22462F] px-4 pt-12 pb-10 text-[#FAF7F2] transition-opacity duration-300 sm:justify-center sm:p-0 ${
        fadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      aria-label="BuyAnimals loading"
    >
      {/* Subtle Topographic Map Grid Backdrop */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-15"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="splash-map-grid"
            width="48"
            height="48"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 48 0 L 0 0 0 48"
              fill="none"
              stroke="#D6E6DB"
              strokeWidth="0.7"
            />
            <path
              d="M 0 24 Q 24 18 48 24"
              fill="none"
              stroke="#A7D7B8"
              strokeWidth="0.5"
              strokeDasharray="3 4"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#splash-map-grid)" />
      </svg>

      {/* Mobile Top Title */}
      <div className="relative z-20 flex flex-col items-center text-center sm:hidden">
        <h1 className="text-3xl font-extrabold tracking-tight text-[#FAF7F2] drop-shadow-sm">
          BuyAnimals
        </h1>
      </div>

      {/* Interactive Circular Orbit + Center Radar Arena */}
      <div className="relative flex flex-1 w-full items-center justify-center sm:flex-none">
        {/* Single Outer Circular Rotating Ring */}
        <div
          className={`pointer-events-none absolute inset-0 flex items-center justify-center transition-transform duration-300 ${
            fadingOut ? 'scale-85' : 'scale-100'
          }`}
          aria-hidden="true"
        >
          <div className="animate-orbit-cw relative h-[306px] w-[306px] rounded-full border border-dashed border-[#D6E6DB]/20 sm:h-[540px] sm:w-[540px] md:h-[600px] md:w-[600px]">
            {randomAnimals.map((animal, idx) => {
              const angleDeg = (360 / randomAnimals.length) * idx;
              return (
                <div
                  key={`${animal.id}-${idx}`}
                  style={{ transform: `rotate(${angleDeg}deg)` }}
                  className="absolute inset-0"
                >
                  <div
                    style={{ animationDelay: `${idx * 40}ms` }}
                    className="animate-splash-animal absolute -top-5 left-1/2 -translate-x-1/2 sm:-top-6 md:-top-7"
                  >
                    <div
                      style={{ transform: `rotate(${-angleDeg}deg)` }}
                      className="flex items-center justify-center"
                    >
                      <img
                        src={animal.image}
                        alt={animal.label}
                        className="animate-orbit-ccw h-10 w-10 rounded-full border-2 border-[#FAF7F2]/40 object-cover shadow-xl sm:h-12 sm:w-12 md:h-14 md:w-14"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Center Safe-Zone: Radar Sweep, 4 Nearby Cities, Emblem & Desktop Title */}
        <div className="relative z-10 flex w-full max-w-[225px] flex-col items-center text-center sm:max-w-[310px]">
          <div className="relative flex h-44 w-full items-center justify-center sm:h-48">
            {/* Rotating Conical Radar Sweep */}
            <div
              className="animate-radar-sweep pointer-events-none absolute h-36 w-36 rounded-full sm:h-44 sm:w-44"
              style={{
                background:
                  'conic-gradient(from 0deg, rgba(245, 158, 11, 0.30) 0deg, rgba(167, 215, 184, 0.14) 50deg, transparent 95deg)',
              }}
            />

            {/* Dashed Connecting Lines to Nearby Cities */}
            <svg
              viewBox="0 0 300 200"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <line
                x1="150"
                y1="100"
                x2="48"
                y2="24"
                stroke="#A7D7B8"
                strokeOpacity="0.45"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <line
                x1="150"
                y1="100"
                x2="252"
                y2="24"
                stroke="#A7D7B8"
                strokeOpacity="0.45"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <line
                x1="150"
                y1="100"
                x2="48"
                y2="176"
                stroke="#A7D7B8"
                strokeOpacity="0.45"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <line
                x1="150"
                y1="100"
                x2="252"
                y2="176"
                stroke="#A7D7B8"
                strokeOpacity="0.45"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
            </svg>

            {/* Expanding Radar Rings */}
            <span className="animate-radar-ring absolute h-24 w-24 rounded-full border border-[#A7D7B8]/55 bg-[#A7D7B8]/10 sm:h-32 sm:w-32" />
            <span className="animate-radar-ring absolute h-24 w-24 rounded-full border border-[#F59E0B]/45 [animation-delay:0.55s] sm:h-32 sm:w-32" />
            <span className="absolute h-36 w-36 rounded-full border border-dashed border-[#D6E6DB]/25 sm:h-44 sm:w-44" />

            {/* Floating Nearby City Chips */}
            {displayCities.map((city, idx) => (
              <div
                key={`${city}-${idx}`}
                className={`animate-city-node absolute flex items-center gap-1 rounded-full border border-[#D6E6DB]/30 bg-[#1B3A26]/90 px-2 py-0.5 text-[10px] font-bold text-[#FAF7F2] shadow-md backdrop-blur-xs sm:px-2.5 sm:py-1 sm:text-[11px] ${
                  CITY_NODE_POSITIONS[idx] || ''
                }`}
              >
                <MapPin className="h-2.5 w-2.5 shrink-0 text-[#F59E0B] sm:h-3 sm:w-3" />
                <span className="max-w-[74px] truncate sm:max-w-[96px]">{city}</span>
              </div>
            ))}

            {/* Center Emblem with Gentle Pulse */}
            <div className="animate-emblem-pulse relative z-10 flex flex-col items-center">
              <img
                src="/buyanimals-logo.png"
                alt="BuyAnimals emblem"
                className="h-18 w-18 object-contain drop-shadow-2xl sm:h-24 sm:w-24"
              />
            </div>
          </div>

          {/* Desktop/Tablet Title & Location Pill Inside Circle */}
          <div className="hidden flex-col items-center sm:flex">
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-[#FAF7F2] drop-shadow-sm">
              BuyAnimals
            </h1>
            {renderLocationButton('mt-2')}
          </div>
        </div>
      </div>

      {/* Mobile Bottom Location Pill (under the animals circle) */}
      <div className="relative z-20 flex flex-col items-center text-center sm:hidden">
        {renderLocationButton()}
      </div>
    </div>
  );
}
