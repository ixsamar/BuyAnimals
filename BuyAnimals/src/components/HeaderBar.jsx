import { ChevronDown, LayoutDashboard, LayoutGrid, Loader2, MapPin, Plus, User } from 'lucide-react';
import { isAdminPhone } from '../services/animalStorage';

function BrandEmblem() {
  return (
    <img
      src="/buyanimals-logo.png"
      alt="BuyAnimals emblem"
      className="h-10 w-10 shrink-0 object-contain drop-shadow-xs"
    />
  );
}

function UserProfileButton({ userProfile, onClick, compact = false }) {
  const sizeClass = compact ? 'h-10 w-10' : 'h-11 w-11';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={
        userProfile ? `Open profile (${userProfile.phone})` : 'Login with phone number'
      }
      title={userProfile ? `Account: ${userProfile.name || userProfile.phone}` : 'Login with Phone'}
      className={`relative flex ${sizeClass} shrink-0 items-center justify-center overflow-hidden rounded-full border transition-all active:scale-95 ${
        userProfile
          ? 'border-[#2D5A3D] bg-[#EAF2EC] text-[#2D5A3D] shadow-xs hover:bg-[#DCEBDD]'
          : 'border-[#D8CFBE] bg-white text-[#1F2933] shadow-xs hover:border-[#2D5A3D] hover:bg-[#F3F8F4]'
      }`}
    >
      {userProfile?.photo ? (
        <img
          src={userProfile.photo}
          alt={userProfile.name || 'User avatar'}
          className="h-full w-full object-cover"
        />
      ) : (
        <User className="h-5 w-5" />
      )}
    </button>
  );
}

export default function HeaderBar({
  areaName,
  isLocating,
  selectedCategory,
  userProfile,
  onOpenLocationPicker,
  onOpenCategorySelector,
  onOpenAddItem,
  onOpenUserAccount,
  onOpenDashboard,
  onGoHome,
}) {
  const isEligibleAdmin = Boolean(userProfile?.phone) && isAdminPhone(userProfile.phone);
  return (
    <header className="sticky top-0 z-30 border-b border-[#E5DEC9] bg-[#FAF7F2]/95 shadow-2xs backdrop-blur-md">
      <div className="mx-auto w-full max-w-[1640px] px-3 py-2.5 sm:px-6 sm:py-3 lg:px-8">
        {/* Mobile Layout (< md): Clean 2-row header with full brand + wide location/category bar */}
        <div className="flex flex-col gap-2.5 md:hidden">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onGoHome}
              className="flex cursor-pointer items-center gap-2.5 text-left active:opacity-80"
              title="BuyAnimals Home"
            >
              <BrandEmblem />
              <div className="leading-tight">
                <span className="block text-base font-extrabold tracking-tight text-[#1F2933]">
                  BuyAnimals
                </span>
                <span className="block text-[11px] font-semibold text-[#5F6C72]">
                  Local pets &amp; livestock
                </span>
              </div>
            </button>

            <div className="flex items-center gap-1.5">
              {isEligibleAdmin && (
                <button
                  type="button"
                  onClick={onOpenDashboard}
                  aria-label="Open Backend Dashboard"
                  title="Backend Dashboard"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#2D5A3D] bg-[#EAF2EC] text-[#2D5A3D] shadow-xs transition-colors hover:bg-[#DCEBDD] active:scale-95"
                >
                  <LayoutDashboard className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={onOpenAddItem}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#2D5A3D] text-white shadow-sm transition-transform active:scale-95"
                aria-label="Post a new animal listing"
              >
                <Plus className="h-5 w-5 stroke-[2.5]" />
              </button>

              <UserProfileButton
                userProfile={userProfile}
                onClick={onOpenUserAccount}
                compact
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenLocationPicker}
              className="flex min-h-[42px] min-w-0 flex-1 items-center gap-1.5 rounded-xl border border-[#D8CFBE] bg-white px-3 py-2 text-left text-xs font-semibold text-[#1F2933] shadow-2xs active:scale-[0.99]"
              aria-label={`Change location, current: ${areaName}`}
            >
              {isLocating ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#2D5A3D]" />
              ) : (
                <MapPin className="h-4 w-4 shrink-0 text-[#2D5A3D]" />
              )}
              <span className="truncate">
                {isLocating ? 'Locating…' : areaName}
              </span>
              <ChevronDown className="ml-auto h-3.5 w-3.5 shrink-0 text-[#5F6C72]" />
            </button>

            <button
              type="button"
              onClick={onOpenCategorySelector}
              className={`flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold shadow-2xs active:scale-[0.99] ${
                selectedCategory !== 'All'
                  ? 'border-[#2D5A3D] bg-[#EAF2EC] text-[#2D5A3D]'
                  : 'border-[#D8CFBE] bg-white text-[#1F2933]'
              }`}
              aria-label={`Filter category, current: ${selectedCategory}`}
            >
              <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-[#2D5A3D]" />
              <span>{selectedCategory}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
            </button>
          </div>
        </div>

        {/* Desktop Layout (>= md): Wide single-row bar */}
        <div className="hidden items-center justify-between gap-4 md:flex">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <button
              type="button"
              onClick={onGoHome}
              className="flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl pr-2 text-left transition-opacity hover:opacity-85"
              title="BuyAnimals Home"
            >
              <BrandEmblem />
              <div className="leading-tight">
                <span className="block text-lg font-extrabold tracking-tight text-[#1F2933]">
                  BuyAnimals
                </span>
                <span className="block text-[11px] font-medium text-[#5F6C72]">
                  Local pets &amp; livestock
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenLocationPicker}
              className="flex min-h-[44px] max-w-sm items-center gap-2 rounded-full border border-[#D8CFBE] bg-white px-4 py-2 text-left text-sm font-semibold text-[#1F2933] shadow-xs transition-all hover:border-[#2D5A3D] hover:bg-[#F3F8F4] active:scale-[0.98]"
              aria-label={`Change location, current: ${areaName}`}
            >
              {isLocating ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#2D5A3D]" />
              ) : (
                <MapPin className="h-4 w-4 shrink-0 text-[#2D5A3D]" />
              )}
              <span className="truncate">
                {isLocating ? 'Locating…' : areaName}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#5F6C72]" />
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={onOpenCategorySelector}
              className={`flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold shadow-xs transition-all active:scale-[0.98] ${
                selectedCategory !== 'All'
                  ? 'border-[#2D5A3D] bg-[#EAF2EC] text-[#2D5A3D]'
                  : 'border-[#D8CFBE] bg-white text-[#1F2933] hover:border-[#2D5A3D] hover:bg-[#F3F8F4]'
              }`}
              aria-label={`Filter category, current: ${selectedCategory}`}
            >
              <LayoutGrid className="h-4 w-4 shrink-0 text-[#2D5A3D]" />
              <span>{selectedCategory}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
            </button>

            {isEligibleAdmin && (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#2D5A3D] bg-[#EAF2EC] px-4 py-2 text-sm font-bold text-[#2D5A3D] shadow-xs transition-colors hover:bg-[#DCEBDD] active:scale-[0.98]"
                aria-label="Open Backend Dashboard"
              >
                <LayoutDashboard className="h-4 w-4 shrink-0" />
                <span>Dashboard</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenAddItem}
              className="flex h-11 items-center gap-1.5 rounded-full bg-[#2D5A3D] px-5 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#22462F] active:scale-95"
              aria-label="Post a new animal listing"
            >
              <span>Post</span>
              <Plus className="h-4 w-4" />
            </button>

            <UserProfileButton
              userProfile={userProfile}
              onClick={onOpenUserAccount}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
