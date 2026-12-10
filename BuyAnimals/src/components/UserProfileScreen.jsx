import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Flag,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  compressImageToBase64,
  isAdminPhone,
  isOTPAllow,
} from '../services/animalStorage';
import { useKeyboardAvoidance } from '../hooks/useKeyboardAvoidance';
import { formatListingPrice } from '../utils/formatters';
import AnimalCard from './AnimalCard';
import OtpVerificationModal from './OtpVerificationModal';
import SubpageHeader from './SubpageHeader';

export default function UserProfileScreen({
  userProfile,
  userListings,
  reportedListings,
  onBack,
  onSaveProfile,
  onOpenDashboard,
  onLogout,
  onSelectListing,
  onKeepReportedListing,
  onDeleteReportedListing,
  onOpenAddItem,
}) {
  const fileInputRef = useRef(null);
  const { modalOverlayStyle } = useKeyboardAvoidance();

  const [name, setName] = useState(userProfile.name || '');
  const [email, setEmail] = useState(userProfile.email || '');
  const [description, setDescription] = useState(userProfile.description || '');
  const [photo, setPhoto] = useState(userProfile.photo || '');
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  const isProfileEdited =
    name !== (userProfile.name || '') ||
    email !== (userProfile.email || '') ||
    description !== (userProfile.description || '') ||
    photo !== (userProfile.photo || '');

  // Reported listing review & resolution state
  const [activeReportedItem, setActiveReportedItem] = useState(null);
  const [explanation, setExplanation] = useState('');
  const [explanationError, setExplanationError] = useState('');
  const [pendingDeleteReported, setPendingDeleteReported] = useState(null);

  const handlePhotoChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setPhotoError('');
    setIsProcessingPhoto(true);
    try {
      const base64 = await compressImageToBase64(file);
      setPhoto(base64);
      setIsEditingProfile(true);
    } catch (err) {
      setPhotoError(err?.message || 'Could not load image.');
    } finally {
      setIsProcessingPhoto(false);
      event.target.value = '';
    }
  };

  const handleSubmitProfile = async (event) => {
    event.preventDefault();
    await onSaveProfile({
      ...userProfile,
      name: name.trim(),
      email: email.trim(),
      description: description.trim(),
      photo,
    });
    setIsEditingProfile(false);
  };

  const handleOpenReportReview = (item) => {
    setActiveReportedItem(item);
    setExplanation(item.resolutionNote || '');
    setExplanationError('');
  };

  const handleKeepListing = async (event) => {
    event.preventDefault();
    const clean = explanation.trim();
    if (!clean) {
      setExplanationError('Please enter a short explanation to keep and restore this listing.');
      return;
    }
    try {
      await onKeepReportedListing(activeReportedItem.id, clean);
      setActiveReportedItem(null);
      setExplanation('');
      setExplanationError('');
    } catch (err) {
      setExplanationError(err?.message || 'Could not restore listing.');
    }
  };

  const isAdmin = isAdminPhone(userProfile.phone);

  return (
    <>
      <SubpageHeader
        title={userProfile.name || 'My Account'}
        subtitle={userProfile.phone}
        onBack={onBack}
        rightContent={
          <div className="flex items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#2D5A3D] bg-[#EAF2EC] px-3.5 py-1.5 text-xs font-bold text-[#2D5A3D] shadow-xs transition-colors hover:bg-[#DCEBDD] sm:text-sm"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Dashboard</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-red-200 bg-white px-3.5 py-1.5 text-xs font-bold text-red-700 shadow-xs transition-colors hover:bg-red-50 sm:text-sm"
            >
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </button>
          </div>
        }
      />

      <div className="mx-auto w-full max-w-[1640px] space-y-8 px-3 py-5 sm:px-6 sm:py-7 lg:px-8">
        {/* Top Section: User Number + Profile Editor */}
        <form
          onSubmit={handleSubmitProfile}
          className="rounded-3xl border border-[#E5DEC9] bg-white p-5 shadow-xs sm:p-6"
        >
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            {/* Avatar & Verified Phone */}
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#EFEAE0] bg-[#FAF7F2] p-5 text-center lg:col-span-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />

              <div className="relative">
                <div className="animated-photo-frame flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-4 border-white shadow-md">
                  {isProcessingPhoto ? (
                    <Loader2 className="h-7 w-7 animate-spin text-[#2D5A3D]" />
                  ) : photo ? (
                    <img
                      src={photo}
                      alt={name || 'Profile avatar'}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <User className="h-12 w-12 text-[#2D5A3D]" />
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Upload profile photo"
                  className="absolute right-0 bottom-0 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-[#2D5A3D] text-white shadow-md transition-colors hover:bg-[#22462F]"
                >
                  <Camera className="h-4 w-4" />
                </button>
              </div>

              {photoError && (
                <p className="text-xs font-bold text-red-600">{photoError}</p>
              )}

              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF2EC] px-3 py-1 text-xs font-extrabold text-[#2D5A3D]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verified Phone
                </span>
                <p className="mt-2 flex items-center justify-center gap-1.5 text-lg font-extrabold text-[#1F2933]">
                  <Phone className="h-4 w-4 text-[#2D5A3D]" />
                  <span>{userProfile.phone}</span>
                </p>
                {userProfile.lastLocationArea && (
                  <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#5F6C72] shadow-2xs">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#2D5A3D]" />
                    <span className="max-w-[200px] truncate">
                      {userProfile.lastLocationArea}
                    </span>
                  </p>
                )}
              </div>
            </div>

            {/* Editable Profile Details */}
            <div className="space-y-4 lg:col-span-8">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-extrabold text-[#1F2933]">
                    Profile Details
                  </h2>
                  <p className="truncate text-xs text-[#6B767B]">
                    Add your name, Gmail, photo, and a short description
                  </p>
                </div>

                {isProfileEdited ? (
                  <button
                    type="submit"
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#2D5A3D] px-4 py-1.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#22462F] sm:h-[42px] sm:px-5 sm:text-sm"
                  >
                    <Check className="h-4 w-4" />
                    <span>Save Profile</span>
                  </button>
                ) : isEditingProfile ? (
                  <button
                    type="button"
                    onClick={() => setIsEditingProfile(false)}
                    className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full border border-[#D8CFBE] bg-[#FAF7F2] px-4 py-1.5 text-xs font-bold text-[#5F6C72] transition-colors hover:bg-[#EFEAE0] sm:h-[42px] sm:px-5 sm:text-sm"
                  >
                    <span>Cancel</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsEditingProfile(true)}
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-[#2D5A3D] bg-white px-4 py-1.5 text-xs font-bold text-[#2D5A3D] shadow-xs transition-colors hover:bg-[#EAF2EC] sm:h-[42px] sm:px-5 sm:text-sm"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="profile-name"
                    className="block text-xs font-bold tracking-wide text-[#1F2933] uppercase"
                  >
                    Your Name
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    disabled={!isEditingProfile}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your name"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D8CFBE] bg-[#FAF7F2] px-3.5 py-2 text-sm font-medium text-[#1F2933] placeholder:text-[#9AA3A7] focus:border-[#2D5A3D] focus:bg-white focus:outline-none disabled:cursor-default disabled:bg-[#FAF7F2]/80 disabled:text-[#3A434A]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-email"
                    className="block text-xs font-bold tracking-wide text-[#1F2933] uppercase"
                  >
                    Gmail / Email
                  </label>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B767B]" />
                    <input
                      id="profile-email"
                      type="email"
                      disabled={!isEditingProfile}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="yourname@gmail.com"
                      className="min-h-[44px] w-full rounded-xl border border-[#D8CFBE] bg-[#FAF7F2] py-2 pr-3.5 pl-10 text-sm font-medium text-[#1F2933] placeholder:text-[#9AA3A7] focus:border-[#2D5A3D] focus:bg-white focus:outline-none disabled:cursor-default disabled:bg-[#FAF7F2]/80 disabled:text-[#3A434A]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="profile-description"
                  className="block text-xs font-bold tracking-wide text-[#1F2933] uppercase"
                >
                  Description
                </label>
                <textarea
                  id="profile-description"
                  rows={3}
                  disabled={!isEditingProfile}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Write about your farm, pets, or location..."
                  className="mt-1.5 w-full rounded-xl border border-[#D8CFBE] bg-[#FAF7F2] px-3.5 py-2 text-sm font-medium text-[#1F2933] placeholder:text-[#9AA3A7] focus:border-[#2D5A3D] focus:bg-white focus:outline-none disabled:cursor-default disabled:bg-[#FAF7F2]/80 disabled:text-[#3A434A]"
                />
              </div>
            </div>
          </div>
        </form>

        {/* Row 1: Active User Listings */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#1F2933] sm:text-xl">
                Your Listings ({userListings.length})
              </h2>
              <p className="text-xs font-medium text-[#5F6C72]">
                All active animal cards linked to {userProfile.phone}
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenAddItem}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#2D5A3D] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#22462F] sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Post Listing</span>
            </button>
          </div>

          {userListings.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 lg:gap-5">
              {userListings.map((animal) => (
                <AnimalCard
                  key={animal.id}
                  animal={animal}
                  onSelect={onSelectListing}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-[#D8CFBE] bg-white px-6 py-10 text-center">
              <p className="text-base font-extrabold text-[#1F2933]">
                No active listings found for {userProfile.phone}
              </p>
              <p className="mt-1 text-xs text-[#5F6C72] sm:text-sm">
                Any listing posted with this phone number will automatically appear here.
              </p>
              <button
                type="button"
                onClick={onOpenAddItem}
                className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#2D5A3D] px-5 py-2 text-sm font-bold text-white hover:bg-[#22462F]"
              >
                <Plus className="h-4 w-4" />
                <span>Post Your First Animal</span>
              </button>
            </div>
          )}
        </section>

        {/* Row 2: Reported Listings */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                  reportedListings.length > 0
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-[#EAF2EC] text-[#2D5A3D]'
                }`}
              >
                <Flag className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-lg font-extrabold text-[#1F2933] sm:text-xl">
                  Reported Listings ({reportedListings.length})
                </h2>
                <p className="text-xs font-medium text-[#5F6C72]">
                  Review user report reasons — add an explanation to keep, or delete permanently
                </p>
              </div>
            </div>
          </div>

          {reportedListings.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 lg:gap-5">
              {reportedListings.map((animal) => (
                <button
                  key={animal.id}
                  type="button"
                  onClick={() => handleOpenReportReview(animal)}
                  className="group flex w-full flex-col overflow-hidden rounded-2xl border-2 border-amber-300 bg-white text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-amber-500 hover:shadow-md active:scale-[0.99]"
                >
                  <div className="animated-photo-frame relative aspect-[4/3] w-full overflow-hidden">
                    <img
                      src={animal.image}
                      alt={animal.breedName}
                      className="h-full w-full object-contain opacity-90 transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-amber-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-sm sm:text-[11px]">
                      <AlertTriangle className="h-3 w-3" />
                      Reported
                    </span>
                    <span className="absolute top-2 right-2 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold text-[#1F2933] shadow-xs sm:text-[11px]">
                      {formatListingPrice(animal)}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-2 p-3 sm:p-3.5">
                    <div>
                      <h3 className="line-clamp-1 text-sm font-bold text-[#1F2933] sm:text-base">
                        {animal.breedName}
                      </h3>
                      <div className="mt-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] leading-snug text-amber-900">
                        <span className="font-extrabold">Reason: </span>
                        <span className="line-clamp-2">
                          {animal.reportReason || 'No reason provided'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#F1ECE2] pt-2 text-[11px] font-extrabold text-amber-800 sm:text-xs">
                      <span>Review action</span>
                      <span>Resolve →</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
              <></>
            // <div className="flex items-center gap-3 rounded-2xl border border-[#DCE8DF] bg-[#F3F8F4] px-4 py-3.5 text-sm font-semibold text-[#2D5A3D]">
            //   <CheckCircle2 className="h-5 w-5 shrink-0" />
            //   <span>
            //     No reported listings — all posts linked to {userProfile.phone} are in good standing.
            //   </span>
            // </div>
          )}
        </section>
      </div>

      {/* Reported Listing Review Modal */}
      {activeReportedItem && (
        <div
          style={modalOverlayStyle}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-reported-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveReportedItem(null);
          }}
        >
          <div className="flex max-h-full w-full flex-col overflow-hidden rounded-t-2xl bg-[#FAF7F2] shadow-2xl sm:max-h-[92vh] sm:max-w-lg sm:rounded-2xl animate-fade-in">
            <div className="flex items-center justify-between border-b border-[#E5DEC9] bg-white px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div>
                  <h2
                    id="review-reported-title"
                    className="text-base font-extrabold text-[#1F2933]"
                  >
                    Review Reported Listing
                  </h2>
                  <p className="text-xs text-[#5F6C72]">
                    {activeReportedItem.breedName} • {formatListingPrice(activeReportedItem)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveReportedItem(null)}
                aria-label="Close review modal"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#5F6C72] hover:bg-[#F2EDE4]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto p-5">
              {/* Listing Preview + Report Reason */}
              <div className="flex items-center gap-3.5 rounded-2xl border border-[#E5DEC9] bg-white p-3">
                <img
                  src={activeReportedItem.image}
                  alt={activeReportedItem.breedName}
                  className="animated-photo-frame h-20 w-24 shrink-0 rounded-xl object-contain"
                />
                <div className="min-w-0 flex-1">
                  <span className="inline-block rounded-full bg-[#EAF2EC] px-2.5 py-0.5 text-[11px] font-bold text-[#2D5A3D]">
                    {activeReportedItem.category}
                  </span>
                  <h3 className="mt-1 truncate text-base font-extrabold text-[#1F2933]">
                    {activeReportedItem.breedName}
                  </h3>
                  <p className="text-xs font-semibold text-[#5F6C72]">
                    {activeReportedItem.areaName || 'Local Pickup'} •{' '}
                    {formatListingPrice(activeReportedItem)}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
                <p className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-amber-900 uppercase">
                  <Flag className="h-3.5 w-3.5" />
                  <span>Reported Reason</span>
                </p>
                <p className="mt-1.5 text-sm font-semibold text-amber-950">
                  {activeReportedItem.reportReason || 'No reason details provided.'}
                </p>
                {activeReportedItem.reportedAt && (
                  <p className="mt-1 text-[11px] font-medium text-amber-800">
                    Reported on{' '}
                    {new Date(activeReportedItem.reportedAt).toLocaleString(undefined, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </p>
                )}
              </div>

              {/* Keep with Explanation Form */}
              <form onSubmit={handleKeepListing} className="space-y-3">
                <div>
                  <label
                    htmlFor="owner-explanation"
                    className="block text-xs font-bold tracking-wide text-[#1F2933] uppercase"
                  >
                    Explanation to Keep Listing <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    id="owner-explanation"
                    rows={3}
                    value={explanation}
                    onChange={(e) => {
                      setExplanation(e.target.value);
                      setExplanationError('');
                    }}
                    placeholder="Explain how the issue is resolved or clarify details (e.g. Verified vaccination & accurate price)..."
                    className="mt-1.5 w-full rounded-xl border border-[#D8CFBE] bg-white px-3.5 py-2.5 text-sm font-medium text-[#1F2933] placeholder:text-[#9AA3A7] focus:border-[#2D5A3D] focus:outline-none"
                  />
                  {explanationError && (
                    <p className="mt-1 text-xs font-bold text-red-600">
                      {explanationError}
                    </p>
                  )}
                </div>

                <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row">
                  <button
                    type="button"
                    onClick={async () => {
                      const target = activeReportedItem;
                      setActiveReportedItem(null);
                      if (isOTPAllow) {
                        setPendingDeleteReported(target);
                        return;
                      }
                      await onDeleteReportedListing(target.id, '1234');
                    }}
                    className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-bold text-red-700 transition-colors hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Delete Listing</span>
                  </button>

                  <button
                    type="submit"
                    className="inline-flex min-h-[46px] flex-[1.5] items-center justify-center gap-1.5 rounded-xl bg-[#2D5A3D] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#22462F]"
                  >
                    <Check className="h-4 w-4" />
                    <span>Keep &amp; Restore</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* OTP Modal for Deleting a Reported Listing */}
      {pendingDeleteReported && (
        <OtpVerificationModal
          title="Verify OTP to Delete"
          description={`To permanently delete "${pendingDeleteReported.breedName}", verify the OTP sent to your phone number.`}
          phone={pendingDeleteReported.phone || userProfile.phone}
          confirmLabel="Verify & Delete"
          confirmTone="danger"
          onVerified={async (otp) => {
            await onDeleteReportedListing(pendingDeleteReported.id, otp);
            setPendingDeleteReported(null);
          }}
          onClose={() => setPendingDeleteReported(null)}
        />
      )}
    </>
  );
}
