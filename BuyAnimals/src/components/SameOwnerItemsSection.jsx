import { useMemo } from 'react';
import { Layers, Phone } from 'lucide-react';
import { phonesMatch } from '../services/animalStorage';
import AnimalCard from './AnimalCard';

export default function SameOwnerItemsSection({
  currentAnimal,
  allAnimals = [],
  onSelectAnimal,
}) {
  const currentAnimalId = currentAnimal?.id || '';
  const ownerPhone = currentAnimal?.phone || currentAnimal?.whatsapp || '';

  const { totalOwnerPosts, otherPostsCount, latestFiveItems } = useMemo(() => {
    if (!ownerPhone || !Array.isArray(allAnimals) || allAnimals.length === 0) {
      return { totalOwnerPosts: 0, otherPostsCount: 0, latestFiveItems: [] };
    }

    const matchingOwnerPosts = allAnimals.filter(
      (item) =>
        phonesMatch(item.phone, ownerPhone) || phonesMatch(item.whatsapp, ownerPhone)
    );

    const otherItems = matchingOwnerPosts
      .filter((item) => item.id !== currentAnimalId)
      .sort((a, b) => {
        const aTime = Date.parse(a.createdAt || a.updatedAt || '') || 0;
        const bTime = Date.parse(b.createdAt || b.updatedAt || '') || 0;
        if (bTime !== aTime) {
          return bTime - aTime;
        }
        return (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity);
      });

    return {
      totalOwnerPosts: matchingOwnerPosts.length,
      otherPostsCount: otherItems.length,
      latestFiveItems: otherItems.slice(0, 5),
    };
  }, [allAnimals, currentAnimalId, ownerPhone]);

  if (!ownerPhone || latestFiveItems.length === 0) {
    return null;
  }

  return (
    <section className="mt-6 rounded-3xl border border-[#E5DEC9] bg-white p-4 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] pb-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF2EC] text-[#2D5A3D]">
            <Layers className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-base font-extrabold text-[#1F2933] sm:text-lg">
              Same Owner Items
            </h3>
            <p className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#5F6C72]">
              <span className="inline-flex items-center gap-1 font-semibold text-[#2D5A3D]">
                <Phone className="h-3 w-3" />
                {ownerPhone}
              </span>
              <span>•</span>
              <span>
                {totalOwnerPosts} total {totalOwnerPosts === 1 ? 'post' : 'posts'}
              </span>
            </p>
          </div>
        </div>

        <span className="rounded-full bg-[#FAF7F2] px-3 py-1 text-xs font-bold text-[#4A555B] ring-1 ring-[#E5DEC9]">
          Latest {latestFiveItems.length} of {otherPostsCount} other{' '}
          {otherPostsCount === 1 ? 'item' : 'items'}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 lg:gap-5">
        {latestFiveItems.map((item) => (
          <AnimalCard
            key={item.id}
            animal={item}
            onSelect={onSelectAnimal}
          />
        ))}
      </div>
    </section>
  );
}
