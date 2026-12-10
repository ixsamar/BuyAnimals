import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import {
  Camera,
  Check,
  ChevronDown,
  Crop,
  Crosshair,
  ImagePlus,
  Loader2,
  MapPin,
  Minus,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Truck,
  X,
} from 'lucide-react';
import {
  fetchAnimalByIdApi,
  isOTPAllow,
  phonesMatch,
} from '../services/animalStorage';
import { reverseGeocodeArea, searchLocations } from '../hooks/useGeolocation';
import { useKeyboardAvoidance } from '../hooks/useKeyboardAvoidance';
import { DELIVERY_OPTIONS } from '../utils/formatters';
import CategorySelectorModal from './CategorySelectorModal';
import OtpVerificationModal from './OtpVerificationModal';
import PhotoCropModal from './PhotoCropModal';
import SubpageHeader from './SubpageHeader';

function toTitleCaseWords(value) {
  return String(value || '').replace(
    /(^|\s+)([a-z])/g,
    (_, space, ch) => `${space}${ch.toUpperCase()}`
  );
}

function toSentenceFirstLetterUpper(value) {
  return String(value || '').replace(
    /^(\s*)([a-z])/,
    (_, leading, ch) => `${leading}${ch.toUpperCase()}`
  );
}

function formatPriceWithCommas(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('en-IN');
}

function parsePriceDigits(value) {
  return Number(String(value || '').replace(/\D/g, '')) || 0;
}

function MiniMapController({ coords }) {
  const map = useMap();

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 120);
    return () => clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    map.setView([coords.lat, coords.lng], map.getZoom(), { animate: true });
  }, [coords.lat, coords.lng, map]);

  return null;
}

function MiniMapPin({ coords, onMove }) {
  const markerRef = useRef(null);

  useMapEvents({
    click(event) {
      onMove(event.latlng.lat, event.latlng.lng);
    },
  });

  const eventHandlers = useMemo(
    () => ({
      dragend() {
        const marker = markerRef.current;
        if (marker) {
          const next = marker.getLatLng();
          onMove(next.lat, next.lng);
        }
      },
    }),
    [onMove]
  );

  return (
    <Marker
      draggable
      position={[coords.lat, coords.lng]}
      ref={markerRef}
      eventHandlers={eventHandlers}
    />
  );
}

export default function AddItemScreen({
  editAnimalId = null,
  categories,
  initialLocation,
  defaultPhone = '',
  onDetectCurrentLocation,
  onCreateCategory,
  onCancel,
  onSubmitListing,
  onUpdateListing,
}) {
  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const defaultCategory = categories?.[0]?.id || 'Cows';

  const [photoBase64, setPhotoBase64] = useState('');
  const [cropSource, setCropSource] = useState(null); // { src, isObjectUrl }
  const [breedName, setBreedName] = useState('');
  const [category, setCategory] = useState(defaultCategory);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  const [isFree, setIsFree] = useState(false);
  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [deliveryOption, setDeliveryOption] = useState(DELIVERY_OPTIONS[0].id);
  const [phone, setPhone] = useState(defaultPhone);
  const [sameAsContact, setSameAsContact] = useState(true);
  const [whatsapp, setWhatsapp] = useState('');
  const [description, setDescription] = useState('');
  const { isKeyboardOpen } = useKeyboardAvoidance();

  const [coords, setCoords] = useState({
    lat: initialLocation.lat,
    lng: initialLocation.lng,
  });
  const [areaName, setAreaName] = useState(initialLocation.areaName);
  const [isLocatingPin, setIsLocatingPin] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [isLocationSearchOpen, setIsLocationSearchOpen] = useState(false);
  const [isSearchingLocation, setIsSearchingLocation] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchAttempted, setSearchAttempted] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const [pendingListing, setPendingListing] = useState(null);
  const [isPublishingDirect, setIsPublishingDirect] = useState(false);
  const [isLoadingEdit, setIsLoadingEdit] = useState(Boolean(editAnimalId));
  const [loadedEditAnimal, setLoadedEditAnimal] = useState(null);

  const isEditMode = Boolean(editAnimalId);

  const populateFormFromAnimal = (animalData) => {
    if (!animalData) return;
    setPhotoBase64(animalData.image || '');
    setBreedName(animalData.breedName || '');
    setCategory(animalData.category || defaultCategory);
    const freeFlag =
      Boolean(animalData.isFree) || Number(animalData.price) <= 0;
    setIsFree(freeFlag);
    setPrice(
      freeFlag ? '' : formatPriceWithCommas(String(animalData.price || ''))
    );
    setQuantity(String(Math.max(1, Number(animalData.quantity) || 1)));
    setDeliveryOption(animalData.deliveryOption || DELIVERY_OPTIONS[0].id);

    const contactPhone = animalData.phone || '';
    const waPhone = animalData.whatsapp || '';
    const isSamePhone = !waPhone || phonesMatch(contactPhone, waPhone);
    setPhone(contactPhone);
    setSameAsContact(isSamePhone);
    setWhatsapp(isSamePhone ? '' : waPhone);
    setDescription(animalData.description || '');

    if (
      typeof animalData.lat === 'number' &&
      typeof animalData.lng === 'number'
    ) {
      setCoords({ lat: animalData.lat, lng: animalData.lng });
    }
    setAreaName(animalData.areaName || initialLocation.areaName);
  };

  useEffect(() => {
    if (!editAnimalId) {
      return undefined;
    }

    let active = true;

    fetchAnimalByIdApi(editAnimalId)
      .then((animalData) => {
        if (!active) return;
        if (!animalData) {
          setErrorMessage('Listing not found.');
          return;
        }
        setLoadedEditAnimal(animalData);
        populateFormFromAnimal(animalData);
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(err?.message || 'Could not load listing details.');
        }
      })
      .finally(() => {
        if (active) {
          setIsLoadingEdit(false);
        }
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editAnimalId]);

  const closeCropModal = () => {
    setCropSource((prev) => {
      if (prev?.isObjectUrl && prev.src) {
        URL.revokeObjectURL(prev.src);
      }
      return null;
    });
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setErrorMessage('');
    const objectUrl = URL.createObjectURL(file);
    setCropSource((prev) => {
      if (prev?.isObjectUrl && prev.src) {
        URL.revokeObjectURL(prev.src);
      }
      return { src: objectUrl, isObjectUrl: true };
    });
    event.target.value = '';
  };

  const handleCreateNewCategory = async () => {
    const clean = newCategoryName.trim();
    if (!clean) return;
    const createdId = await onCreateCategory?.(clean);
    if (createdId) {
      setCategory(createdId);
    }
    setNewCategoryName('');
    setIsAddingCategory(false);
  };

  const handlePinMove = async (lat, lng) => {
    setCoords({ lat, lng });
    setSearchResults([]);
    setIsLocatingPin(true);
    const resolved = await reverseGeocodeArea(lat, lng);
    setAreaName(resolved);
    setIsLocatingPin(false);
  };

  const handleUseCurrentLocation = async () => {
    setIsLocatingPin(true);
    setSearchResults([]);
    const detected = await onDetectCurrentLocation();
    if (detected) {
      setCoords({ lat: detected.lat, lng: detected.lng });
      setAreaName(detected.areaName);
    }
    setIsLocatingPin(false);
  };

  const handleSearchLocation = async () => {
    if (!searchQuery.trim()) return;
    setIsSearchingLocation(true);
    setSearchAttempted(true);
    const results = await searchLocations(searchQuery);
    setSearchResults(results);
    setIsSearchingLocation(false);
  };

  const handleSelectSearchResult = (item) => {
    setCoords({ lat: item.lat, lng: item.lng });
    setAreaName(item.areaName);
    setSearchResults([]);
    setSearchAttempted(false);
    setIsLocationSearchOpen(false);
  };

  const handleDiscard = () => {
    setErrorMessage('');
    setSearchQuery('');
    setIsLocationSearchOpen(false);
    setSearchResults([]);
    setSearchAttempted(false);

    if (isEditMode && loadedEditAnimal) {
      populateFormFromAnimal(loadedEditAnimal);
      return;
    }

    setPhotoBase64('');
    setBreedName('');
    setCategory(defaultCategory);
    setIsAddingCategory(false);
    setNewCategoryName('');
    setIsFree(false);
    setPrice('');
    setQuantity('1');
    setDeliveryOption(DELIVERY_OPTIONS[0].id);
    setPhone(defaultPhone);
    setSameAsContact(true);
    setWhatsapp('');
    setDescription('');
    setCoords({ lat: initialLocation.lat, lng: initialLocation.lng });
    setAreaName(initialLocation.areaName);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');

    if (!photoBase64) {
      setErrorMessage('Please upload 1 clear photo of the animal.');
      return;
    }
    if (!breedName.trim()) {
      setErrorMessage('Please enter the breed or animal name.');
      return;
    }
    const numericPrice = parsePriceDigits(price);
    if (!isFree && numericPrice <= 0) {
      setErrorMessage('Please enter a valid price or switch on "Free".');
      return;
    }
    if (!phone.trim()) {
      setErrorMessage('Please enter a contact phone number.');
      return;
    }
    const effectiveWhatsapp = sameAsContact ? phone.trim() : whatsapp.trim();
    if (!effectiveWhatsapp) {
      setErrorMessage('Please enter a WhatsApp number.');
      return;
    }

    const numericQty = Math.max(1, parseInt(quantity, 10) || 1);

    const listingPayload = {
      breedName: toTitleCaseWords(breedName).trim(),
      category,
      price: isFree ? 0 : numericPrice,
      isFree,
      quantity: numericQty,
      deliveryOption,
      phone: phone.trim(),
      whatsapp: effectiveWhatsapp,
      image: photoBase64,
      lat: coords.lat,
      lng: coords.lng,
      areaName,
      description: toSentenceFirstLetterUpper(description).trim(),
    };

    if (!isOTPAllow) {
      setIsPublishingDirect(true);
      try {
        if (isEditMode && onUpdateListing) {
          await onUpdateListing(editAnimalId, listingPayload, '1234');
        } else {
          await onSubmitListing(listingPayload, '1234');
        }
      } catch (err) {
        setErrorMessage(
          err?.message ||
            (isEditMode ? 'Failed to update listing.' : 'Failed to publish listing.')
        );
      } finally {
        setIsPublishingDirect(false);
      }
      return;
    }

    setPendingListing(listingPayload);
  };

  const selectedCatObj =
    categories?.find((cat) => cat.id === category) || {
      id: category,
      label: category,
      emoji: '🐾',
    };

  const renderActionButtons = (isMobileBar = false) => (
    <div
      className={
        isMobileBar
          ? 'mx-auto flex max-w-xl items-center gap-2'
          : 'hidden items-center gap-2 sm:flex'
      }
    >
      <button
        type="button"
        onClick={onCancel}
        className={`inline-flex items-center justify-center rounded-full border border-[#D8CFBE] bg-white font-bold text-[#5F6C72] transition-colors hover:bg-[#FAF7F2] ${
          isMobileBar ? 'min-h-[44px] flex-1 px-3 text-xs' : 'min-h-[40px] px-4 text-xs sm:text-sm'
        }`}
      >
        Cancel
      </button>

      <button
        type="button"
        onClick={handleDiscard}
        className={`inline-flex items-center justify-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 font-bold text-amber-800 transition-colors hover:bg-amber-100 ${
          isMobileBar ? 'min-h-[44px] flex-1 px-3 text-xs' : 'min-h-[40px] px-4 text-xs sm:text-sm'
        }`}
      >
        <RotateCcw className="h-3.5 w-3.5" />
        <span>Discard</span>
      </button>

      <button
        type="submit"
        form="post-animal-form"
        disabled={isPublishingDirect || isLoadingEdit}
        className={`inline-flex items-center justify-center gap-1.5 rounded-full bg-[#2D5A3D] font-bold text-white shadow-sm transition-colors hover:bg-[#22462F] active:scale-[0.98] disabled:opacity-60 ${
          isMobileBar ? 'min-h-[44px] flex-[1.4] px-4 text-xs' : 'min-h-[40px] px-5 text-xs sm:text-sm'
        }`}
      >
        {isPublishingDirect ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Check className="h-4 w-4" />
        )}
        <span>
          {isPublishingDirect
            ? isEditMode
              ? 'Saving…'
              : 'Publishing…'
            : isEditMode
            ? 'Save Changes'
            : 'Publish'}
        </span>
      </button>
    </div>
  );

  return (
    <>
      <SubpageHeader
        title={isEditMode ? 'Edit Animal Listing' : 'Post Animal Listing'}
        subtitle={
          isEditMode
            ? 'Update listing details • Preloaded from server'
            : 'No login required • Ready in 1 step'
        }
        onBack={onCancel}
        rightContent={renderActionButtons(false)}
      />

      <div className="mx-auto w-full max-w-[1640px] px-3 pt-5 pb-28 sm:px-6 sm:py-7 lg:px-8">
        {isLoadingEdit ? (
          <div className="flex min-h-[45vh] flex-col items-center justify-center gap-3 rounded-3xl border border-[#E5DEC9] bg-white p-8">
            <Loader2 className="h-8 w-8 animate-spin text-[#2D5A3D]" />
            <p className="text-sm font-semibold text-[#5F6C72]">
              Loading listing details…
            </p>
          </div>
        ) : (
        <form id="post-animal-form" onSubmit={handleSubmit} className="space-y-5">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
            >
              {errorMessage}
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
            {/* Section 1: Animal Photo */}
            <div className="flex flex-col rounded-3xl border border-[#E5DEC9] bg-white p-4 shadow-xs sm:p-5 lg:col-span-5">
              <div className="flex items-center justify-between gap-2 border-b border-[#F2EDE4] pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2D5A3D] text-xs font-extrabold text-white">
                    1
                  </span>
                  <div>
                    <label className="block text-sm font-extrabold text-[#1F2933]">
                      Animal Photo <span className="text-red-600">*</span>
                    </label>
                    <p className="text-[11px] text-[#6B767B]">
                      Clear daylight photo works best
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-[#F3EFE6] px-2.5 py-1 text-[11px] font-bold text-[#5F6C72]">
                  1 photo max
                </span>
              </div>

              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />

              {photoBase64 ? (
                <div className="animated-photo-frame relative mt-4 flex-1 overflow-hidden rounded-2xl border border-[#D8CFBE]">
                  <div className="relative aspect-[4/3] h-full w-full min-h-[240px]">
                    <img
                      src={photoBase64}
                      alt="Selected animal preview"
                      className="h-full w-full object-contain"
                    />
                    {/* Mobile: Crop/Zoom + Camera + Gallery */}
                    <div className="absolute right-3 bottom-3 flex items-center gap-1.5 sm:hidden">
                      <button
                        type="button"
                        onClick={() =>
                          setCropSource({ src: photoBase64, isObjectUrl: false })
                        }
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-[#1F2933] shadow-md backdrop-blur-xs active:scale-[0.98]"
                      >
                        <Crop className="h-3.5 w-3.5 text-[#2D5A3D]" />
                        <span>Crop</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#2D5A3D]/95 px-3 py-1.5 text-xs font-bold text-white shadow-md backdrop-blur-xs active:scale-[0.98]"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        <span>Camera</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => galleryInputRef.current?.click()}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#1F2933]/90 px-3 py-1.5 text-xs font-bold text-white shadow-md backdrop-blur-xs active:scale-[0.98]"
                      >
                        <ImagePlus className="h-3.5 w-3.5" />
                        <span>Gallery</span>
                      </button>
                    </div>
                    {/* Desktop: Crop / Zoom + Replace Photo */}
                    <div className="absolute right-3 bottom-3 hidden items-center gap-2 sm:flex">
                      <button
                        type="button"
                        onClick={() =>
                          setCropSource({ src: photoBase64, isObjectUrl: false })
                        }
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-bold text-[#1F2933] shadow-md backdrop-blur-xs transition-colors hover:bg-white"
                      >
                        <Crop className="h-3.5 w-3.5 text-[#2D5A3D]" />
                        <span>Crop / Zoom</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => galleryInputRef.current?.click()}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#1F2933]/85 px-3.5 py-1.5 text-xs font-bold text-white shadow-md backdrop-blur-xs transition-colors hover:bg-[#1F2933]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Replace Photo</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* Mobile View: 2 explicit options — Capture Camera & Choose Gallery */}
                  <div className="animated-photo-frame mt-4 flex min-h-[220px] w-full flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-[#B7C7BA] p-5 text-center sm:hidden">
                    <div className="rounded-2xl bg-white/90 px-4 py-2 backdrop-blur-xs">
                      <p className="text-sm font-bold text-[#1F2933]">
                        Add Animal Photo
                      </p>
                      <p className="mt-0.5 text-[11px] font-medium text-[#5F6C72]">
                        Crop &amp; zoom neatly for the 4:3 card
                      </p>
                    </div>

                    <div className="grid w-full max-w-xs grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="flex min-h-[54px] flex-col items-center justify-center gap-1.5 rounded-2xl bg-[#2D5A3D] px-3 py-3 text-xs font-bold text-white shadow-sm active:scale-[0.98]"
                      >
                        <Camera className="h-5 w-5" />
                        <span>Take Photo</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => galleryInputRef.current?.click()}
                        className="flex min-h-[54px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-[#D8CFBE] bg-white px-3 py-3 text-xs font-bold text-[#1F2933] shadow-sm active:scale-[0.98]"
                      >
                        <ImagePlus className="h-5 w-5 text-[#2D5A3D]" />
                        <span>From Gallery</span>
                      </button>
                    </div>
                  </div>

                  {/* Desktop View */}
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="animated-photo-frame mt-4 hidden min-h-[240px] w-full flex-1 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[#B7C7BA] p-6 text-center transition-all hover:border-[#2D5A3D] active:scale-[0.99] sm:flex"
                  >
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/95 text-[#2D5A3D] shadow-sm">
                      <Camera className="h-7 w-7" />
                    </div>
                    <div className="rounded-2xl bg-white/85 px-4 py-2 backdrop-blur-xs">
                      <p className="text-sm font-bold text-[#1F2933]">
                        Tap to capture or choose photo
                      </p>
                      <p className="mt-0.5 flex items-center justify-center gap-1 text-xs text-[#5F6C72]">
                        <ImagePlus className="h-3.5 w-3.5" />
                        <span>Crop &amp; zoom neatly for the 4:3 card</span>
                      </p>
                    </div>
                  </button>
                </>
              )}
            </div>

            {/* Section 2: Animal & Contact Details */}
            <div className="flex flex-col rounded-3xl border border-[#E5DEC9] bg-white p-4 shadow-xs sm:p-5 lg:col-span-7">
              <div className="flex items-center gap-2.5 border-b border-[#F2EDE4] pb-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2D5A3D] text-xs font-extrabold text-white">
                  2
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-[#1F2933]">
                    Animal &amp; Contact Details
                  </h2>
                  <p className="text-[11px] text-[#6B767B]">
                    Fill in breed, category, price, and direct contact info
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-1 flex-col justify-between space-y-4">
                {/* Row 1: Breed Name + Category + Price (Uniform baseline alignment) */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <div>
                    <div className="flex min-h-[24px] items-center justify-between">
                      <label
                        htmlFor="breed-name"
                        className="text-xs font-bold tracking-wide text-[#1F2933] uppercase"
                      >
                        Breed Name <span className="text-red-600">*</span>
                      </label>
                    </div>
                    <input
                      id="breed-name"
                      type="text"
                      value={breedName}
                      onChange={(e) => setBreedName(toTitleCaseWords(e.target.value))}
                      placeholder="e.g. Gir Cow, Kamju Pitta"
                      className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#D8CFBE] bg-[#FAF7F2] px-3.5 py-2.5 text-sm font-medium text-[#1F2933] placeholder:text-[#9AA3A7] focus:border-[#2D5A3D] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex min-h-[24px] items-center justify-between gap-2">
                      <label
                        htmlFor="animal-category"
                        className="text-xs font-bold tracking-wide text-[#1F2933] uppercase"
                      >
                        Category <span className="text-red-600">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsAddingCategory((prev) => !prev)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#EAF2EC] px-2.5 py-0.5 text-[11px] font-bold text-[#2D5A3D] transition-colors hover:bg-[#DCEBDD]"
                      >
                        {isAddingCategory ? (
                          <>
                            <X className="h-3 w-3" />
                            <span>Close</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-3 w-3" />
                            <span>New</span>
                          </>
                        )}
                      </button>
                    </div>

                    {isAddingCategory ? (
                      <div className="mt-1.5 flex gap-1.5">
                        <input
                          type="text"
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleCreateNewCategory();
                            }
                          }}
                          placeholder="Category name..."
                          className="min-h-[46px] min-w-0 flex-1 rounded-xl border border-[#2D5A3D] bg-white px-3 py-2 text-sm font-medium text-[#1F2933] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleCreateNewCategory}
                          disabled={!newCategoryName.trim()}
                          className="min-h-[46px] shrink-0 rounded-xl bg-[#2D5A3D] px-3.5 text-xs font-bold text-white hover:bg-[#22462F] disabled:opacity-50"
                        >
                          Add
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        id="animal-category"
                        onClick={() => setIsCategoryModalOpen(true)}
                        className="mt-1.5 flex min-h-[46px] w-full items-center justify-between gap-2 rounded-xl border border-[#D8CFBE] bg-[#FAF7F2] px-3.5 py-2.5 text-left text-sm font-semibold text-[#1F2933] transition-colors hover:border-[#2D5A3D] hover:bg-white focus:border-[#2D5A3D] focus:outline-none"
                      >
                        <span className="flex min-w-0 items-center gap-2 truncate">
                          <span className="text-lg leading-none" aria-hidden="true">
                            {selectedCatObj.emoji}
                          </span>
                          <span className="truncate">{selectedCatObj.label}</span>
                        </span>
                        <ChevronDown className="h-4 w-4 shrink-0 text-[#5F6C72]" />
                      </button>
                    )}
                  </div>

                  <div className="sm:col-span-2 xl:col-span-1">
                    <div className="flex min-h-[24px] items-center justify-between gap-2">
                      <label
                        htmlFor="listing-price"
                        className="text-xs font-bold tracking-wide text-[#1F2933] uppercase"
                      >
                        Price {isFree ? '(Free)' : <span className="text-red-600">*</span>}
                      </label>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={isFree}
                        onClick={() => {
                          setIsFree((prev) => !prev);
                          if (!isFree) setPrice('');
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors ${
                          isFree
                            ? 'bg-[#1F6E43] text-white'
                            : 'border border-[#D8CFBE] bg-[#FAF7F2] text-[#5F6C72]'
                        }`}
                      >
                        <span>Free</span>
                        <span
                          className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                            isFree ? 'bg-white/30' : 'bg-[#D8CFBE]'
                          }`}
                        >
                          <span
                            className={`inline-block h-2.5 w-2.5 transform rounded-full bg-white transition-transform ${
                              isFree ? 'translate-x-3.5' : 'translate-x-1'
                            }`}
                          />
                        </span>
                      </button>
                    </div>

                    {isFree ? (
                      <div className="mt-1.5 flex min-h-[46px] items-center rounded-xl border border-[#1F6E43]/30 bg-[#EAF2EC] px-3.5 text-sm font-bold text-[#1F6E43]">
                        Free Adoption
                      </div>
                    ) : (
                      <div className="relative mt-1.5">
                        <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-bold text-[#5F6C72]">
                          ₹
                        </span>
                        <input
                          id="listing-price"
                          type="text"
                          inputMode="numeric"
                          value={price}
                          onChange={(e) =>
                            setPrice(formatPriceWithCommas(e.target.value))
                          }
                          placeholder="Amount in INR"
                          className="min-h-[46px] w-full rounded-xl border border-[#D8CFBE] bg-[#FAF7F2] py-2.5 pr-3.5 pl-8 text-sm font-semibold text-[#1F2933] placeholder:text-[#9AA3A7] focus:border-[#2D5A3D] focus:bg-white focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Row 2: Quantity + Contact Phone + WhatsApp Number */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <div>
                    <div className="flex min-h-[24px] items-center justify-between gap-2">
                      <label
                        htmlFor="animal-quantity"
                        className="flex items-center gap-1 text-xs font-bold tracking-wide text-[#1F2933] uppercase"
                      >
                        <Package className="h-3.5 w-3.5 text-[#2D5A3D]" />
                        <span>Quantity</span>
                      </label>
                      <span className="text-[11px] font-medium text-[#6B767B]">
                        Min 1
                      </span>
                    </div>
                    <div className="mt-1.5 flex min-h-[46px] items-center overflow-hidden rounded-xl border border-[#D8CFBE] bg-[#FAF7F2]">
                      <button
                        type="button"
                        onClick={() => {
                          const current = parseInt(quantity, 10) || 1;
                          setQuantity(String(Math.max(1, current - 1)));
                        }}
                        aria-label="Decrease quantity"
                        className="flex h-[44px] w-11 shrink-0 items-center justify-center border-r border-[#D8CFBE] bg-white text-[#1F2933] transition-colors hover:bg-[#EAF2EC] active:bg-[#DCEBDD]"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <input
                        id="animal-quantity"
                        type="number"
                        min="1"
                        step="1"
                        inputMode="numeric"
                        value={quantity}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/[^\d]/g, '');
                          setQuantity(raw);
                        }}
                        onBlur={() => {
                          const parsed = parseInt(quantity, 10);
                          setQuantity(String(!parsed || parsed < 1 ? 1 : parsed));
                        }}
                        className="h-[44px] w-full bg-transparent px-2 text-center text-sm font-bold text-[#1F2933] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const current = parseInt(quantity, 10) || 0;
                          setQuantity(String(current + 1));
                        }}
                        aria-label="Increase quantity"
                        className="flex h-[44px] w-11 shrink-0 items-center justify-center border-l border-[#D8CFBE] bg-white text-[#1F2933] transition-colors hover:bg-[#EAF2EC] active:bg-[#DCEBDD]"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex min-h-[24px] items-center">
                      <label
                        htmlFor="contact-phone"
                        className="text-xs font-bold tracking-wide text-[#1F2933] uppercase"
                      >
                        Contact Phone <span className="text-red-600">*</span>
                      </label>
                    </div>
                    <input
                      id="contact-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. +91 98480 12345"
                      className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#D8CFBE] bg-[#FAF7F2] px-3.5 py-2.5 text-sm font-medium text-[#1F2933] placeholder:text-[#9AA3A7] focus:border-[#2D5A3D] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2 xl:col-span-1">
                    <div className="flex min-h-[24px] flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="whatsapp-phone"
                        className="text-xs font-bold tracking-wide text-[#1F2933] uppercase"
                      >
                        WhatsApp <span className="text-red-600">*</span>
                      </label>

                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-bold text-[#2D5A3D]">
                        <input
                          type="checkbox"
                          checked={sameAsContact}
                          onChange={(e) => setSameAsContact(e.target.checked)}
                          className="h-3.5 w-3.5 rounded border-[#D8CFBE] accent-[#2D5A3D]"
                        />
                        <span>Same as contact</span>
                      </label>
                    </div>

                    <input
                      id="whatsapp-phone"
                      type="tel"
                      disabled={sameAsContact}
                      value={sameAsContact ? phone : whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="e.g. +91 98480 12345"
                      className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#D8CFBE] bg-[#FAF7F2] px-3.5 py-2.5 text-sm font-medium text-[#1F2933] placeholder:text-[#9AA3A7] focus:border-[#2D5A3D] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-65"
                    />
                  </div>
                </div>

                {/* Row 3: Delivery Options (3 options) */}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#1F2933] uppercase">
                      <Truck className="h-3.5 w-3.5 text-[#2D5A3D]" />
                      <span>Delivery Option</span>
                    </span>
                    <span className="text-[11px] font-semibold text-[#2D5A3D]">
                      {deliveryOption}
                    </span>
                  </div>

                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {DELIVERY_OPTIONS.map((opt) => {
                      const isSelected = deliveryOption === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDeliveryOption(opt.id)}
                          className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition-all ${
                            isSelected
                              ? 'border-[#2D5A3D] bg-[#EAF2EC] ring-1 ring-[#2D5A3D]'
                              : 'border-[#E2DACB] bg-[#FAF7F2] hover:border-[#C2B79E] hover:bg-white'
                          }`}
                        >
                          <span className="text-xs font-extrabold text-[#1F2933]">
                            {opt.label}
                          </span>
                          <span className="text-[11px] font-medium text-[#5F6C72]">
                            {opt.hint}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Row 3: Short Description */}
                <div>
                  <label
                    htmlFor="listing-notes"
                    className="block text-xs font-bold tracking-wide text-[#1F2933] uppercase"
                  >
                    Short Description{' '}
                    <span className="font-medium text-[#6B767B] normal-case">
                      (Optional)
                    </span>
                  </label>
                  <textarea
                    id="listing-notes"
                    rows={3}
                    value={description}
                    onChange={(e) =>
                      setDescription(toSentenceFirstLetterUpper(e.target.value))
                    }
                    placeholder="Share age, vaccination status, milk yield, temperament, or feeding habits..."
                    className="mt-1.5 w-full rounded-xl border border-[#D8CFBE] bg-[#FAF7F2] px-3.5 py-2.5 text-sm font-medium text-[#1F2933] placeholder:text-[#9AA3A7] focus:border-[#2D5A3D] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Pickup Location */}
            <div className="rounded-3xl border border-[#E5DEC9] bg-white p-4 shadow-xs sm:p-5 lg:col-span-12">
              <div className="flex items-center justify-between gap-2.5 border-b border-[#F2EDE4] pb-3.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#2D5A3D] text-xs font-extrabold text-white">
                    3
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-[#1F2933]">
                      Pickup Location
                    </p>
                    <p className="truncate text-xs font-semibold text-[#2D5A3D]">
                      <MapPin className="mr-1 inline-block h-3.5 w-3.5" />
                      {isLocatingPin ? 'Updating area…' : areaName}
                    </p>
                  </div>
                </div>

                {/* Right-side actions: Search toggle icon + My Current Location */}
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsLocationSearchOpen((prev) => !prev)}
                    aria-label="Search pickup location"
                    aria-expanded={isLocationSearchOpen}
                    title="Search area, village, or city"
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
                      isLocationSearchOpen
                        ? 'border-[#2D5A3D] bg-[#2D5A3D] text-white'
                        : 'border-[#D8CFBE] bg-[#FAF7F2] text-[#2D5A3D] hover:border-[#2D5A3D] hover:bg-[#EAF2EC]'
                    }`}
                  >
                    <Search className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    disabled={isLocatingPin}
                    aria-label="Use my current location"
                    title="Use my current location"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#2D5A3D]/30 bg-[#EAF2EC] text-xs font-bold text-[#2D5A3D] transition-colors hover:bg-[#DCEBDD] disabled:opacity-60 sm:w-auto sm:px-3"
                  >
                    {isLocatingPin ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Crosshair className="h-4 w-4" />
                    )}
                    <span className="hidden sm:inline">My Current Location</span>
                  </button>
                </div>
              </div>

              {isLocationSearchOpen && (
                <div className="mt-3 flex gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6B767B]" />
                    <input
                      type="text"
                      autoFocus
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        if (!e.target.value.trim()) {
                          setSearchResults([]);
                          setSearchAttempted(false);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSearchLocation();
                        }
                      }}
                      placeholder="Search area, village, or city..."
                      className="min-h-[42px] w-full rounded-xl border border-[#D8CFBE] bg-[#FAF7F2] py-2 pr-3 pl-9 text-sm font-medium text-[#1F2933] placeholder:text-[#9AA3A7] focus:border-[#2D5A3D] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSearchLocation}
                    disabled={isSearchingLocation || !searchQuery.trim()}
                    className="inline-flex min-h-[42px] shrink-0 items-center rounded-xl bg-[#2D5A3D] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#22462F] disabled:opacity-50"
                  >
                    {isSearchingLocation ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      'Search'
                    )}
                  </button>
                </div>
              )}

              {searchResults.length > 0 && (
                <div className="mt-3 max-h-44 overflow-y-auto rounded-2xl border border-[#D8CFBE] bg-[#FAF7F2] shadow-sm">
                  {searchResults.map((item, idx) => (
                    <button
                      key={`${item.lat}-${item.lng}-${idx}`}
                      type="button"
                      onClick={() => handleSelectSearchResult(item)}
                      className="flex w-full items-start gap-2.5 border-b border-[#EFEAE0] px-4 py-2.5 text-left text-xs last:border-b-0 hover:bg-[#EAF2EC]"
                    >
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2D5A3D]" />
                      <div className="min-w-0">
                        <p className="font-bold text-[#1F2933]">{item.areaName}</p>
                        <p className="truncate text-[11px] text-[#6B767B]">
                          {item.displayName}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {searchAttempted && !isSearchingLocation && searchResults.length === 0 && (
                <p className="mt-2.5 text-xs font-medium text-[#6B767B]">
                  No matching places found. Try a nearby town or city name.
                </p>
              )}

              <div className="mt-3.5 overflow-hidden rounded-2xl border border-[#D8CFBE] bg-[#EFEAE0]">
                <div className="h-56 w-full sm:h-64">
                  <MapContainer
                    center={[coords.lat, coords.lng]}
                    zoom={13}
                    scrollWheelZoom={false}
                    className="h-full w-full"
                  >
                    <TileLayer
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                      url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <MiniMapController coords={coords} />
                    <MiniMapPin coords={coords} onMove={handlePinMove} />
                  </MapContainer>
                </div>
              </div>

              <p className="mt-2.5 text-[11px] font-medium text-[#6B767B]">
                Tap anywhere on the map to select your location.
              </p>
            </div>
          </div>
        </form>
        )}
      </div>

      {/* Mobile Sticky Bottom Action Bar */}
      {!isKeyboardOpen && !isLoadingEdit && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E5DEC9] bg-white/95 px-3 py-3 backdrop-blur-md sm:hidden">
          {renderActionButtons(true)}
        </div>
      )}

      {/* Photo Crop & Zoom Modal */}
      {cropSource?.src && (
        <PhotoCropModal
          imageSrc={cropSource.src}
          onApply={(croppedDataUrl) => {
            setPhotoBase64(croppedDataUrl);
            closeCropModal();
          }}
          onClose={closeCropModal}
        />
      )}

      {/* Searchable Multi-Column Category Picker Modal */}
      <CategorySelectorModal
        isOpen={isCategoryModalOpen}
        title="Select Animal Category"
        subtitle="Search, browse all categories, or create a new one"
        categories={categories}
        selectedCategory={category}
        allowCreate
        onCreateCategory={onCreateCategory}
        onSelectCategory={(catId) => setCategory(catId)}
        onClose={() => setIsCategoryModalOpen(false)}
      />

      {/* Contact Phone OTP Verification Modal before Publishing / Saving */}
      {pendingListing && (
        <OtpVerificationModal
          title={isEditMode ? 'Verify Phone to Save' : 'Verify Phone to Publish'}
          description="We sent a 4-digit verification OTP to your Contact Phone number."
          phone={pendingListing.phone}
          confirmLabel={isEditMode ? 'Verify & Save' : 'Verify & Publish'}
          confirmTone="primary"
          onVerified={async (otp) => {
            if (isEditMode && onUpdateListing) {
              await onUpdateListing(editAnimalId, pendingListing, otp);
            } else {
              await onSubmitListing(pendingListing, otp);
            }
            setPendingListing(null);
          }}
          onClose={() => setPendingListing(null)}
        />
      )}
    </>
  );
}
