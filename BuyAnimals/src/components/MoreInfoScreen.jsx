import { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Download,
  Flag,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Package,
  Pencil,
  Phone,
  Share2,
  ShieldAlert,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useKeyboardAvoidance } from '../hooks/useKeyboardAvoidance';
import { isOTPAllow, phonesMatch } from '../services/animalStorage';
import {
  formatDistanceLabel,
  formatListingActivityTime,
  formatListingPrice,
} from '../utils/formatters';
import OtpVerificationModal from './OtpVerificationModal';
import SameOwnerItemsSection from './SameOwnerItemsSection';
import SubpageHeader from './SubpageHeader';

function sanitizeWhatsAppNumber(numberStr) {
  return String(numberStr || '').replace(/\D/g, '');
}

function formatDateTime(isoString) {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return '';
  }
}

async function imageUrlToFile(imageUrl, breedName) {
  const safeName = (breedName || 'animal')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const filename = `${safeName || 'buyanimals'}.jpg`;

  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error('Could not fetch image for sharing');
  }
  const blob = await response.blob();
  const mimeType = blob.type && blob.type.startsWith('image/') ? blob.type : 'image/jpeg';
  return new File([blob], filename, { type: mimeType });
}

const QUICK_REPORT_REASONS = [
  'Fake or misleading listing',
  'Wrong phone or price',
  'Animal already sold',
  'Inappropriate content',
];

export default function MoreInfoScreen({
  animal,
  allAnimals = [],
  userProfile = null,
  userLocationName,
  onBack,
  onSelectAnimal,
  onEdit,
  onDelete,
  onReport,
}) {
  const [toastMessage, setToastMessage] = useState('');
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showDeleteOtpModal, setShowDeleteOtpModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportComment, setReportComment] = useState('');
  const [reportError, setReportError] = useState('');
  const [isPreparingStatus, setIsPreparingStatus] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const { isKeyboardOpen, modalOverlayStyle } = useKeyboardAvoidance();

  const isFree = animal.isFree || Number(animal.price) <= 0;
  const priceLabel = formatListingPrice(animal);
  const distanceLabel = formatDistanceLabel(animal.distanceKm);
  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? '' : prev));
    }, 2600);
  };

  const copyTextToClipboard = async (text, feedback = 'Link copied!') => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      showToast(feedback);
    } catch {
      showToast('Could not copy link');
    }
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: animal.breedName,
          text: animal.breedName,
          url: currentUrl,
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    await copyTextToClipboard(currentUrl, 'Link copied!');
  };

  const handleWhatsAppStatus = async () => {
    setIsPreparingStatus(true);
    const caption = `${animal.breedName} - ${currentUrl}`;

    try {
      const imageFile = await imageUrlToFile(animal.image, animal.breedName);
      if (
        typeof navigator !== 'undefined' &&
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({ files: [imageFile] })
      ) {
        await navigator.share({
          files: [imageFile],
          text: caption,
        });
        setIsPreparingStatus(false);
        return;
      }
    } catch (err) {
      if (err?.name === 'AbortError') {
        setIsPreparingStatus(false);
        return;
      }
    }

    setIsPreparingStatus(false);
    setShowStatusModal(true);
  };

  const handleReportSubmit = async (event) => {
    event.preventDefault();
    const trimmed = reportComment.trim();
    if (!trimmed) {
      setReportError('Please write a comment or select a reason before reporting.');
      return;
    }
    try {
      await onReport(animal.id, trimmed);
      setShowReportModal(false);
    } catch (err) {
      setReportError(err?.message || 'Could not submit report.');
    }
  };

  const waDigits = sanitizeWhatsAppNumber(animal.whatsapp || animal.phone);
  const waMessage = encodeURIComponent(
    `Hi, I am interested in this ${animal.breedName} listed on BuyAnimals: ${currentUrl}`
  );
  const waUrl = `https://wa.me/${waDigits}?text=${waMessage}`;
  const telUrl = `tel:${String(animal.phone || '').replace(/[^\d+]/g, '')}`;
  const statusCaption = `${animal.breedName} - ${currentUrl}`;

  const activityTimeLabel = formatListingActivityTime(
    animal.createdAt,
    animal.updatedAt
  );
  const quantityCount = Math.max(1, Number(animal.quantity) || 1);
  const deliveryLabel = animal.deliveryOption || 'Buyer Should Manage';

  const isListingOwner =
    Boolean(userProfile?.phone) &&
    (phonesMatch(animal.phone, userProfile.phone) ||
      phonesMatch(animal.whatsapp, userProfile.phone));

  const reportEntries = Array.isArray(animal.reportHistory) && animal.reportHistory.length > 0
    ? animal.reportHistory
    : animal.reportReason || animal.resolutionNote
    ? [
        {
          id: 'legacy-report',
          reason: animal.reportReason || '',
          reportedAt: animal.reportedAt || null,
          explanation: animal.resolutionNote || '',
          resolvedAt: animal.resolvedAt || null,
        },
      ]
    : [];

  return (
    <>
      <SubpageHeader
        title={animal.breedName}
        subtitle={`${animal.category} • ${distanceLabel}`}
        onBack={onBack}
        rightContent={
          <div className="flex items-center gap-2">
            {/* Report Button (left of Delete; icon-only on mobile) */}
            <button
              type="button"
              onClick={() => {
                setReportError('');
                setShowReportModal(true);
              }}
              aria-label="Report listing"
              title="Report listing"
              className="inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 text-xs font-bold text-amber-800 shadow-xs transition-colors hover:bg-amber-100 sm:w-auto sm:px-3.5 sm:text-sm"
            >
              <Flag className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Report</span>
            </button>

            {/* Owner-only Edit Button (left of Delete) */}
            {isListingOwner && onEdit && (
              <button
                type="button"
                onClick={() => onEdit(animal)}
                aria-label="Edit listing"
                title="Edit listing"
                className="inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-full border border-[#2D5A3D]/40 bg-[#EAF2EC] text-xs font-bold text-[#2D5A3D] shadow-xs transition-colors hover:bg-[#DCEBDD] sm:w-auto sm:px-3.5 sm:text-sm"
              >
                <Pencil className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">Edit</span>
              </button>
            )}

            {/* Delete Button (icon-only on mobile) */}
            <button
              type="button"
              disabled={isDeleting}
              onClick={async () => {
                if (isOTPAllow) {
                  setShowDeleteOtpModal(true);
                  return;
                }
                setIsDeleting(true);
                try {
                  await onDelete(animal.id, '1234');
                } catch (err) {
                  showToast(err?.message || 'Could not delete listing.');
                } finally {
                  setIsDeleting(false);
                }
              }}
              aria-label="Delete listing"
              title="Delete listing"
              className="inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-full border border-red-200 bg-white text-xs font-bold text-red-700 shadow-xs transition-colors hover:bg-red-50 disabled:opacity-50 sm:w-auto sm:px-3.5 sm:text-sm"
            >
              <Trash2 className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">
                {isDeleting ? 'Deleting…' : 'Delete'}
              </span>
            </button>
          </div>
        }
      />

      <div className="mx-auto w-full max-w-[1640px] px-3 pt-5 pb-28 sm:px-6 sm:pt-7 lg:px-8 lg:py-8">
        {/* Main Content: 1-col mobile, 2-col split on desktop */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Left: Full Animal Photo */}
          <div className="lg:col-span-6 xl:col-span-7">
            <div className="animated-photo-frame relative overflow-hidden rounded-3xl border border-[#E5DEC9] shadow-sm">
              <img
                src={animal.image}
                alt={animal.breedName}
                className="aspect-[4/3] w-full object-contain lg:max-h-[580px]"
              />
              <span
                className={`absolute top-4 left-4 inline-flex items-center rounded-full border px-4 py-1.5 text-sm font-extrabold shadow-md backdrop-blur-sm ${
                  isFree
                    ? 'border-white/35 bg-[#1F6E43]/55 text-white drop-shadow-xs'
                    : 'border-white/30 bg-[#1F2933]/55 text-white drop-shadow-xs'
                }`}
              >
                {priceLabel}
              </span>
            </div>
          </div>

          {/* Right: Details + Actions */}
          <div className="flex flex-col gap-5 lg:col-span-6 xl:col-span-5">
            <div className="rounded-3xl border border-[#E5DEC9] bg-white p-5 shadow-xs sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF2EC] px-3 py-1 text-xs font-bold text-[#2D5A3D]">
                  <Tag className="h-3.5 w-3.5" />
                  {animal.category}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F1E8] px-3 py-1 text-xs font-bold text-[#5F6C72]">
                  <MapPin className="h-3.5 w-3.5 text-[#2D5A3D]" />
                  {distanceLabel}
                </span>
              </div>

              <h2 className="mt-3 text-lg font-extrabold tracking-tight text-[#1F2933] sm:text-2xl lg:text-3xl">
                {animal.breedName}
              </h2>

              <div className="mt-1.5 flex items-baseline gap-2 sm:mt-2">
                <span
                  className={`text-lg font-extrabold sm:text-2xl ${
                    isFree ? 'text-[#1F6E43]' : 'text-[#2D5A3D]'
                  }`}
                >
                  {priceLabel}
                </span>
                {isFree && (
                  <span className="text-xs font-semibold text-[#5F6C72]">
                    Available for free adoption
                  </span>
                )}
              </div>

              <div className="mt-4 rounded-2xl border border-[#EFEAE0] bg-[#FAF7F2] p-3.5 text-sm text-[#4A555B]">
                <p className="font-semibold text-[#1F2933]">
                  {animal.areaName ? `Pickup Area: ${animal.areaName}` : 'Local Pickup'}
                </p>
                <p className="mt-0.5 text-xs text-[#6B767B]">
                  Measured {distanceLabel} from {userLocationName}
                </p>
                {animal.description && (
                  <p className="mt-2.5 border-t border-[#E6DFD1] pt-2.5 leading-relaxed">
                    {animal.description}
                  </p>
                )}
                {activityTimeLabel && (
                  <p className="mt-2.5 flex items-center gap-1.5 border-t border-[#E6DFD1] pt-2 text-[11px] font-medium text-[#6B767B]">
                    <Clock className="h-3 w-3 shrink-0" />
                    <span>{activityTimeLabel}</span>
                  </p>
                )}
              </div>

              {/* Quantity & Delivery Summary (Seller phone numbers hidden) */}
              <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl border border-[#EFEAE0] bg-[#FAF7F2] px-3 py-2.5">
                  <p className="flex items-center gap-1 font-semibold text-[#6B767B]">
                    <Package className="h-3.5 w-3.5 text-[#2D5A3D]" />
                    <span>Quantity</span>
                  </p>
                  <p className="mt-0.5 truncate font-bold text-[#1F2933]">
                    {quantityCount} {quantityCount === 1 ? 'Available' : 'Available'}
                  </p>
                </div>
                <div className="rounded-xl border border-[#EFEAE0] bg-[#FAF7F2] px-3 py-2.5">
                  <p className="flex items-center gap-1 font-semibold text-[#6B767B]">
                    <Truck className="h-3.5 w-3.5 text-[#2D5A3D]" />
                    <span>Delivery</span>
                  </p>
                  <p className="mt-0.5 truncate font-bold text-[#1F2933]">
                    {deliveryLabel}
                  </p>
                </div>
              </div>

              {/* Desktop Action Buttons */}
              <div className="mt-6 hidden flex-col gap-3 lg:flex">
                <div className="grid grid-cols-2 gap-3">
                  <a
                    href={telUrl}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#2D5A3D] bg-white px-4 py-3 text-sm font-bold text-[#2D5A3D] transition-colors hover:bg-[#EAF2EC]"
                  >
                    <Phone className="h-4 w-4" />
                    <span>Call Owner</span>
                  </a>
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-bold text-[#0D2E1B] shadow-xs transition-colors hover:bg-[#1EBE5B]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>WhatsApp Chat</span>
                  </a>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={handleShare}
                    className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D8CFBE] bg-[#FAF7F2] px-4 py-2.5 text-sm font-bold text-[#1F2933] transition-colors hover:border-[#2D5A3D] hover:bg-[#EAF2EC]"
                  >
                    <Share2 className="h-4 w-4 text-[#2D5A3D]" />
                    <span>Share</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleWhatsAppStatus}
                    disabled={isPreparingStatus}
                    className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#2D5A3D] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#22462F] disabled:opacity-60"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>{isPreparingStatus ? 'Preparing…' : 'WhatsApp Status'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Mobile Secondary Share Card */}
            <div className="flex items-center gap-2.5 rounded-2xl border border-[#E5DEC9] bg-white p-3.5 lg:hidden">
              <button
                type="button"
                onClick={handleShare}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#D8CFBE] bg-[#FAF7F2] px-3 py-2 text-sm font-bold text-[#1F2933] active:scale-[0.98]"
              >
                <Share2 className="h-4 w-4 text-[#2D5A3D]" />
                <span>Share</span>
              </button>
              <button
                type="button"
                onClick={handleWhatsAppStatus}
                disabled={isPreparingStatus}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#2D5A3D] px-3 py-2 text-sm font-bold text-white active:scale-[0.98] disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                <span>{isPreparingStatus ? 'Preparing…' : 'WA Status'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Same Owner Items (Latest 5 other listings matching this owner's contact) */}
        <SameOwnerItemsSection
          currentAnimal={animal}
          allAnimals={allAnimals}
          onSelectAnimal={onSelectAnimal}
        />

        {/* Owner-Only Private Reports & Explanations Section */}
        {isListingOwner && reportEntries.length > 0 && (
          <section className="mt-6 rounded-3xl border border-[#E5DEC9] bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                  <ShieldAlert className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-[#1F2933]">
                    Reports ({reportEntries.length})
                  </h3>
                  <p className="text-xs font-medium text-[#5F6C72]">
                    Visible only to you while logged in as {userProfile.phone}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-[#EAF2EC] px-3 py-1 text-xs font-bold text-[#2D5A3D]">
                Owner Only
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              {reportEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="space-y-3 rounded-2xl border border-[#E8E0D1] bg-[#FAF7F2] p-4"
                >
                  {entry.reason && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-amber-900 uppercase">
                          <Flag className="h-3.5 w-3.5" />
                          Report Comment
                        </span>
                        {entry.reportedAt && (
                          <span className="text-[11px] font-medium text-amber-800">
                            {formatDateTime(entry.reportedAt)}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-amber-950">
                        {entry.reason}
                      </p>
                    </div>
                  )}

                  {entry.explanation && (
                    <div className="rounded-xl border border-[#DCE8DF] bg-[#F3F8F4] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide text-[#2D5A3D] uppercase">
                          <MessageSquareText className="h-3.5 w-3.5" />
                          Your Explanation
                        </span>
                        {entry.resolvedAt && (
                          <span className="text-[11px] font-medium text-[#4A6B55]">
                            {formatDateTime(entry.resolvedAt)}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-[#1F3A29]">
                        {entry.explanation}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Mobile Sticky Bottom Action Bar */}
        {!isKeyboardOpen && (
          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#E5DEC9] bg-white/95 px-4 py-3 backdrop-blur-md lg:hidden">
            <div className="mx-auto flex max-w-xl items-center gap-3">
              <a
                href={telUrl}
                className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#2D5A3D] bg-white px-4 py-2.5 text-sm font-bold text-[#2D5A3D] active:scale-[0.98]"
              >
                <Phone className="h-4 w-4" />
                <span>Call</span>
              </a>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[48px] flex-[1.4] items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-bold text-[#0D2E1B] shadow-sm active:scale-[0.98]"
              >
                <MessageCircle className="h-4 w-4" />
                <span>WhatsApp Chat</span>
              </a>
            </div>
          </div>
        )}

        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#1F2933] px-5 py-2.5 text-sm font-bold text-white shadow-lg lg:bottom-8 animate-fade-in">
            <span className="inline-flex items-center gap-2">
              <Check className="h-4 w-4 text-[#4ADE80]" />
              {toastMessage}
            </span>
          </div>
        )}

        {/* Desktop Fallback Modal for WhatsApp Status */}
        {showStatusModal && (
          <div
            style={modalOverlayStyle}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="wa-status-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowStatusModal(false);
            }}
          >
            <div className="max-h-full w-full overflow-y-auto rounded-t-2xl bg-[#FAF7F2] shadow-2xl sm:max-w-md sm:rounded-2xl animate-fade-in">
              <div className="flex items-center justify-between border-b border-[#E5DEC9] bg-white px-5 py-4">
                <h2
                  id="wa-status-modal-title"
                  className="text-base font-bold text-[#1F2933]"
                >
                  Post to WhatsApp Status
                </h2>
                <button
                  type="button"
                  onClick={() => setShowStatusModal(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#5F6C72] hover:bg-[#F2EDE4]"
                  aria-label="Close status preview"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4 p-5">
                <p className="text-xs leading-relaxed text-[#5F6C72]">
                  Direct file sharing to WhatsApp Status is supported on mobile browsers. On desktop, save the photo below and copy the caption to post manually:
                </p>

                <div className="overflow-hidden rounded-2xl border border-[#E5DEC9] bg-white">
                  <img
                    src={animal.image}
                    alt={animal.breedName}
                    className="aspect-[4/3] w-full object-contain animated-photo-frame"
                  />
                  <div className="border-t border-[#EFEAE0] bg-[#FAF7F2] px-3.5 py-2.5 text-xs font-semibold text-[#1F2933] break-all">
                    {statusCaption}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <a
                    href={animal.image}
                    download={`${animal.breedName.replace(/\s+/g, '-').toLowerCase()}.jpg`}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D8CFBE] bg-white px-3 py-2.5 text-sm font-bold text-[#1F2933] hover:bg-[#F5F1E8]"
                  >
                    <Download className="h-4 w-4 text-[#2D5A3D]" />
                    <span>Save Photo</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => copyTextToClipboard(statusCaption, 'Caption & link copied!')}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#2D5A3D] px-3 py-2.5 text-sm font-bold text-white hover:bg-[#22462F]"
                  >
                    <Copy className="h-4 w-4" />
                    <span>Copy Caption</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Report Listing Modal */}
        {showReportModal && (
          <div
            style={modalOverlayStyle}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px] sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowReportModal(false);
            }}
          >
            <div className="max-h-full w-full overflow-y-auto rounded-t-2xl bg-[#FAF7F2] shadow-2xl sm:max-w-md sm:rounded-2xl animate-fade-in">
              <div className="flex items-center justify-between border-b border-[#E5DEC9] bg-white px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                    <Flag className="h-4 w-4" />
                  </span>
                  <div>
                    <h2
                      id="report-modal-title"
                      className="text-base font-extrabold text-[#1F2933]"
                    >
                      Report Listing
                    </h2>
                    <p className="text-xs text-[#5F6C72]">
                      Reported items are hidden from all users
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  aria-label="Close report modal"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#5F6C72] hover:bg-[#F2EDE4]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleReportSubmit} className="space-y-4 p-5">
                <div>
                  <p className="text-xs font-bold tracking-wide text-[#5F6C72] uppercase">
                    Quick Reasons
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {QUICK_REPORT_REASONS.map((reason) => (
                      <button
                        key={reason}
                        type="button"
                        onClick={() => {
                          setReportComment(reason);
                          setReportError('');
                        }}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                          reportComment === reason
                            ? 'border-amber-600 bg-amber-100 text-amber-900'
                            : 'border-[#D8CFBE] bg-white text-[#4A555B] hover:bg-[#F5F1E8]'
                        }`}
                      >
                        {reason}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="report-comment"
                    className="block text-xs font-bold tracking-wide text-[#1F2933] uppercase"
                  >
                    Comment about this listing <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    id="report-comment"
                    rows={3}
                    value={reportComment}
                    onChange={(e) => {
                      setReportComment(e.target.value);
                      setReportError('');
                    }}
                    placeholder="Tell us what is wrong with this listing..."
                    className="mt-1.5 w-full rounded-xl border border-[#D8CFBE] bg-white px-3.5 py-2.5 text-sm font-medium text-[#1F2933] placeholder:text-[#9AA3A7] focus:border-[#2D5A3D] focus:outline-none"
                  />
                  {reportError && (
                    <p className="mt-1 text-xs font-bold text-red-600">
                      {reportError}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowReportModal(false)}
                    className="min-h-[44px] flex-1 rounded-xl border border-[#D8CFBE] bg-white px-4 py-2 text-sm font-bold text-[#5F6C72] hover:bg-[#F5F1E8]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[44px] flex-[1.4] rounded-xl bg-amber-600 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-amber-700"
                  >
                    Submit Report
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete OTP Verification Modal */}
        {showDeleteOtpModal && (
          <OtpVerificationModal
            title="Verify OTP to Delete"
            description={`To remove "${animal.breedName}", verify the OTP sent to the listing owner's phone number.`}
            phone="Listing owner's contact"
            confirmLabel="Verify & Delete"
            confirmTone="danger"
            onVerified={async (otp) => {
              await onDelete(animal.id, otp);
              setShowDeleteOtpModal(false);
            }}
            onClose={() => setShowDeleteOtpModal(false)}
          />
        )}
      </div>
    </>
  );
}
