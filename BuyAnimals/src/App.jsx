import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Mail, Sparkles } from 'lucide-react';
import AddItemScreen from './components/AddItemScreen';
import AdminDashboardScreen from './components/AdminDashboardScreen';
import AnimalCard from './components/AnimalCard';
import CategorySelectorModal from './components/CategorySelectorModal';
import HeaderBar from './components/HeaderBar';
import LocationPickerModal from './components/LocationPickerModal';
import MoreInfoScreen from './components/MoreInfoScreen';
import PaginationBar from './components/PaginationBar';
import PhoneLoginModal from './components/PhoneLoginModal';
import PrivacyPolicyScreen from './components/PrivacyPolicyScreen';
import SplashScreen from './components/SplashScreen';
import TermsConditionsScreen from './components/TermsConditionsScreen';
import UserProfileScreen from './components/UserProfileScreen';
import { useGeolocation } from './hooks/useGeolocation';
import {
  calculateDistanceKm,
  clearStoredAuthPhone,
  createAnimalApi,
  createCustomCategoryApi,
  deleteAnimalApi,
  fetchAnimals,
  fetchAppConfigApi,
  fetchCustomCategories,
  fetchUserProfileApi,
  getOrCreateVisitorId,
  getStoredAuthPhone,
  isAdminPhone,
  loginWithPhoneApi,
  phonesMatch,
  reportAnimalApi,
  resolveListingIdFromSlug,
  resolveReportedAnimalApi,
  saveUserProfileApi,
  toShortEditId,
  trackVisitApi,
  updateAnimalApi,
  updateUserLocationApi,
} from './services/animalStorage';

const ITEMS_PER_PAGE = 15;

function parseRouteFromBrowser() {
  if (typeof window === 'undefined') {
    return { screen: 'home', animalId: null };
  }

  const rawPath = window.location.pathname.replace(/\/+$/, '') || '/';
  const lowerPath = rawPath.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const legacyListingId = params.get('listing');
  const categoryParam = params.get('category')?.trim() || 'All';

  if (lowerPath === '/postanimallisting') {
    return { screen: 'add', animalId: null, category: 'All' };
  }
  if (lowerPath.startsWith('/edit/')) {
    const slug = decodeURIComponent(rawPath.slice('/edit/'.length));
    const resolved = resolveListingIdFromSlug(slug);
    if (resolved) {
      return { screen: 'add', animalId: resolved, category: 'All' };
    }
  }
  if (lowerPath.startsWith('/postanimallisting/')) {
    const slug = decodeURIComponent(rawPath.slice('/postanimallisting/'.length));
    const resolved = resolveListingIdFromSlug(slug);
    if (resolved) {
      return { screen: 'add', animalId: resolved, category: 'All' };
    }
  }
  if (lowerPath === '/dashboard') {
    return { screen: 'dashboard', animalId: null, category: 'All' };
  }
  if (lowerPath === '/profile') {
    return { screen: 'profile', animalId: null, category: 'All' };
  }
  if (lowerPath === '/privacypolicy') {
    return { screen: 'privacy', animalId: null, category: 'All' };
  }
  if (lowerPath === '/termsandconditions') {
    return { screen: 'terms', animalId: null, category: 'All' };
  }
  if (lowerPath.startsWith('/listing/')) {
    const id = decodeURIComponent(rawPath.slice('/listing/'.length));
    if (id) {
      return { screen: 'detail', animalId: id, category: 'All' };
    }
  }
  if (legacyListingId) {
    return { screen: 'detail', animalId: legacyListingId, category: 'All' };
  }

  return { screen: 'home', animalId: null, category: categoryParam };
}

function buildPathnameForScreen(screen, animalId) {
  switch (screen) {
    case 'add':
      return animalId
        ? `/Edit/${encodeURIComponent(toShortEditId(animalId))}`
        : '/PostAnimalListing';
    case 'dashboard':
      return '/dashboard';
    case 'profile':
      return '/Profile';
    case 'privacy':
      return '/PrivacyPolicy';
    case 'terms':
      return '/TermsAndConditions';
    case 'detail':
      return animalId ? `/Listing/${encodeURIComponent(animalId)}` : '/';
    default:
      return '/';
  }
}

export default function App() {
  const initialRoute = useMemo(() => parseRouteFromBrowser(), []);

  const [showSplash, setShowSplash] = useState(() => initialRoute.screen === 'home');
  const [animals, setAnimals] = useState([]);
  const [categories, setCategories] = useState([]);
  const [backendDefaultLocation, setBackendDefaultLocation] = useState(null);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [apiError, setApiError] = useState('');
  const [userProfile, setUserProfile] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(
    () => initialRoute.category || 'All'
  );
  const [currentPage, setCurrentPage] = useState(1);

  // Screens: 'home' | 'detail' | 'add' | 'profile' | 'dashboard' | 'privacy' | 'terms'
  const [activeScreen, setActiveScreen] = useState(initialRoute.screen);
  const [selectedAnimalId, setSelectedAnimalId] = useState(initialRoute.animalId);

  // Modals & toast
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [toast, setToast] = useState('');

  const {
    location,
    isLocating,
    geoStatus,
    nearbyPlaces,
    detectCurrentLocation,
    updateUserLocation,
  } = useGeolocation(backendDefaultLocation);

  const showToast = useCallback((message) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? '' : prev));
    }, 2600);
  }, []);

  const navigateTo = useCallback((screen, animalId = null, replace = false) => {
    setActiveScreen(screen);
    setSelectedAnimalId(animalId);

    if (typeof window !== 'undefined') {
      const nextPath = buildPathnameForScreen(screen, animalId);
      const url = new URL(window.location.href);
      url.pathname = nextPath;
      url.searchParams.delete('listing');
      if (screen !== 'home') {
        url.searchParams.delete('category');
      }

      if (url.toString() !== window.location.href) {
        if (replace) {
          window.history.replaceState({ screen, animalId }, '', url.toString());
        } else {
          window.history.pushState({ screen, animalId }, '', url.toString());
        }
      }
    }

    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  // Listen for browser Back / Forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const nextRoute = parseRouteFromBrowser();
      setActiveScreen(nextRoute.screen);
      setSelectedAnimalId(nextRoute.animalId);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Normalize initial canonical URL (e.g. /?listing=id -> /Listing/id)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const canonical = buildPathnameForScreen(activeScreen, selectedAnimalId);
    if (
      window.location.pathname !== canonical ||
      window.location.search.includes('listing=')
    ) {
      const url = new URL(window.location.href);
      url.pathname = canonical;
      url.searchParams.delete('listing');
      window.history.replaceState(
        { screen: activeScreen, animalId: selectedAnimalId },
        '',
        url.toString()
      );
    }
  }, [activeScreen, selectedAnimalId]);

  // Load config, categories, listings, and session from Python SQLite backend
  useEffect(() => {
    let active = true;

    async function loadInitialData() {
      setIsLoadingData(true);
      setApiError('');
      try {
        const [configData, loadedAnimals] = await Promise.all([
          fetchAppConfigApi(),
          fetchAnimals(),
        ]);

        if (!active) return;
        if (configData?.defaultLocation) {
          setBackendDefaultLocation(configData.defaultLocation);
        }

        const baseCategories = Array.isArray(configData?.categories)
          ? configData.categories
          : [];
        const existingIds = new Set(baseCategories.map((c) => c.id.toLowerCase()));
        const extraFromAnimals = [];
        for (const item of loadedAnimals) {
          if (item?.category && !existingIds.has(item.category.toLowerCase())) {
            existingIds.add(item.category.toLowerCase());
            extraFromAnimals.push({
              id: item.category,
              label: item.category,
              emoji: '🐾',
              description: `${item.category} listings`,
            });
          }
        }
        const withoutMore = baseCategories.filter((c) => c.id !== 'More');
        const moreCat = baseCategories.filter((c) => c.id === 'More');
        setCategories([...withoutMore, ...extraFromAnimals, ...moreCat]);
        setAnimals(loadedAnimals);

        const storedPhone = getStoredAuthPhone();
        if (storedPhone) {
          try {
            const profile = await fetchUserProfileApi(storedPhone);
            if (active && profile) {
              setUserProfile(profile);
            }
          } catch {
            clearStoredAuthPhone();
          }
        }
      } catch (err) {
        if (!active) return;
        setApiError(
          err?.message || 'Unable to connect to BuyAnimalsBackend server.'
        );
      } finally {
        if (active) {
          setIsLoadingData(false);
        }
      }
    }

    loadInitialData();
    return () => {
      active = false;
    };
  }, []);

  // Sync active user's last updated location to SQLite whenever logged-in user or location changes
  const loggedInPhone = userProfile?.phone || '';
  const locLat = location?.lat;
  const locLng = location?.lng;
  const locArea = location?.areaName || '';

  // Track unique visitor + page visits (Day / Week / Month / Year analytics + optional GA4)
  const lastVisitRef = useRef({ path: '', time: 0 });
  const currentPathname =
    typeof window !== 'undefined'
      ? `${window.location.pathname}${window.location.search}`
      : '/';

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (activeScreen === 'dashboard') return;

    const now = Date.now();
    if (
      lastVisitRef.current.path === currentPathname &&
      now - lastVisitRef.current.time < 4000
    ) {
      return;
    }
    lastVisitRef.current = { path: currentPathname, time: now };

    const visitorId = getOrCreateVisitorId();
    const deviceType = window.innerWidth < 768 ? 'Mobile' : 'Desktop';
    const areaToLog = locArea && locArea !== 'Locating…' ? locArea : '';

    trackVisitApi({
      visitorId,
      phone: loggedInPhone,
      pagePath: currentPathname,
      areaName: areaToLog,
      deviceType,
    });

    if (typeof window.gtag === 'function') {
      window.gtag('event', 'page_view', {
        page_path: currentPathname,
        page_title: document.title,
      });
    }
  }, [activeScreen, currentPathname, loggedInPhone, locArea]);

  useEffect(() => {
    if (
      !loggedInPhone ||
      typeof locLat !== 'number' ||
      typeof locLng !== 'number' ||
      !locArea ||
      locArea === 'Locating…'
    ) {
      return;
    }

    let active = true;
    updateUserLocationApi(loggedInPhone, {
      lat: locLat,
      lng: locLng,
      areaName: locArea,
    })
      .then((updated) => {
        if (active && updated) {
          setUserProfile((prev) =>
            prev
              ? {
                  ...prev,
                  lastLocationArea: updated.lastLocationArea,
                  lastLat: updated.lastLat,
                  lastLng: updated.lastLng,
                  locationUpdatedAt: updated.locationUpdatedAt,
                }
              : prev
          );
        }
      })
      .catch(() => {
        // Non-blocking background sync
      });

    return () => {
      active = false;
    };
  }, [loggedInPhone, locLat, locLng, locArea]);
  // Hide reported listings; place recently added listings at top (newest first), then nearest first
  const animalsWithDistance = useMemo(() => {
    return animals
      .filter((animal) => !animal.isReported)
      .map((animal) => ({
        ...animal,
        distanceKm: calculateDistanceKm(
          location.lat,
          location.lng,
          animal.lat,
          animal.lng
        ),
      }))
      .sort((a, b) => {
        const aIsRecent =
          Boolean(a.isUserCreated) ||
          (typeof a.id === 'string' && !a.id.startsWith('sample-'));
        const bIsRecent =
          Boolean(b.isUserCreated) ||
          (typeof b.id === 'string' && !b.id.startsWith('sample-'));

        if (aIsRecent && bIsRecent) {
          const aCreated = Date.parse(a.createdAt || '') || 0;
          const bCreated = Date.parse(b.createdAt || '') || 0;
          return bCreated - aCreated;
        }
        if (aIsRecent) return -1;
        if (bIsRecent) return 1;

        return a.distanceKm - b.distanceKm;
      });
  }, [animals, location.lat, location.lng]);

  const allFilterCategories = categories;

  const allListingCategories = useMemo(
    () => categories.filter((c) => c.id !== 'All'),
    [categories]
  );

  // Counts per category for CategorySelectorModal
  const categoryCounts = useMemo(() => {
    const counts = { All: animalsWithDistance.length };
    for (const cat of allFilterCategories) {
      if (cat.id !== 'All') {
        counts[cat.id] = 0;
      }
    }
    for (const animal of animalsWithDistance) {
      counts[animal.category] = (counts[animal.category] || 0) + 1;
    }
    return counts;
  }, [animalsWithDistance, allFilterCategories]);

  // Filtered list for active category
  const filteredAnimals = useMemo(() => {
    if (selectedCategory === 'All') {
      return animalsWithDistance;
    }
    return animalsWithDistance.filter((a) => a.category === selectedCategory);
  }, [animalsWithDistance, selectedCategory]);

  // Pagination slice (15 items per page)
  const totalPages = Math.max(1, Math.ceil(filteredAnimals.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedAnimals = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredAnimals.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredAnimals, safePage]);

  const selectedAnimal = useMemo(() => {
    return animalsWithDistance.find((a) => a.id === selectedAnimalId) || null;
  }, [animalsWithDistance, selectedAnimalId]);

  const userListings = useMemo(() => {
    if (!userProfile?.phone) return [];
    return animalsWithDistance.filter(
      (a) =>
        phonesMatch(a.phone, userProfile.phone) ||
        phonesMatch(a.whatsapp, userProfile.phone)
    );
  }, [animalsWithDistance, userProfile]);

  const userReportedListings = useMemo(() => {
    if (!userProfile?.phone) return [];
    return animals
      .filter(
        (a) =>
          Boolean(a.isReported) &&
          (phonesMatch(a.phone, userProfile.phone) ||
            phonesMatch(a.whatsapp, userProfile.phone))
      )
      .map((animal) => ({
        ...animal,
        distanceKm: calculateDistanceKm(
          location.lat,
          location.lng,
          animal.lat,
          animal.lng
        ),
      }));
  }, [animals, userProfile, location.lat, location.lng]);

  const handleSelectCategory = (category) => {
    setSelectedCategory(category);
    setCurrentPage(1);
    if (typeof window !== 'undefined' && activeScreen === 'home') {
      const url = new URL(window.location.href);
      if (category && category !== 'All') {
        url.searchParams.set('category', category);
      } else {
        url.searchParams.delete('category');
      }
      window.history.replaceState({ screen: 'home', animalId: null }, '', url.toString());
    }
  };

  const handleCreateCategory = async (name) => {
    const cleanName = String(name || '').trim();
    if (!cleanName) return null;
    const existing = allFilterCategories.find(
      (cat) => cat.id.toLowerCase() === cleanName.toLowerCase()
    );
    if (existing) {
      return existing.id;
    }
    const created = await createCustomCategoryApi(cleanName);
    const updatedCategories = await fetchCustomCategories();
    if (updatedCategories.length > 0) {
      setCategories(updatedCategories);
    }
    if (created) {
      showToast(`Category "${created.label}" added`);
      return created.id;
    }
    return null;
  };

  const handleOpenDetail = (animal) => {
    navigateTo('detail', animal.id);
  };

  const handleGoHome = () => {
    navigateTo('home');
  };

  const handleBrandHomeReset = () => {
    setSelectedCategory('All');
    setCurrentPage(1);
    navigateTo('home');
  };

  const handleAddListing = async (listingData, otp) => {
    const created = await createAnimalApi(listingData, otp);
    if (created) {
      setAnimals((prev) => [created, ...prev]);
    }
    setSelectedCategory('All');
    setCurrentPage(1);
    navigateTo('home');
    showToast('Listing posted nearby!');
  };

  const handleEditListing = (animal) => {
    navigateTo('add', animal.id);
  };

  const handleUpdateListing = async (id, listingData, otp) => {
    const updated = await updateAnimalApi(id, listingData, otp);
    const resolvedId = updated?.id || id;
    if (updated) {
      setAnimals((prev) =>
        prev.map((item) => (item.id === resolvedId ? updated : item))
      );
    }
    navigateTo('detail', resolvedId);
    showToast('Listing updated!');
  };

  const handleDeleteListing = async (id, otp) => {
    await deleteAnimalApi(id, otp);
    setAnimals((prev) => prev.filter((item) => item.id !== id));
    navigateTo('home');
    showToast('Listing deleted');
  };

  const handleReportListing = async (id, reason) => {
    const updated = await reportAnimalApi(id, reason);
    if (updated) {
      setAnimals((prev) => prev.map((item) => (item.id === id ? updated : item)));
    }
    navigateTo('home');
    showToast('Listing reported and hidden');
  };

  const handleKeepReportedListing = async (id, explanation) => {
    const updated = await resolveReportedAnimalApi(id, explanation);
    if (updated) {
      setAnimals((prev) => prev.map((item) => (item.id === id ? updated : item)));
    }
    showToast('Listing restored to active listings!');
  };

  const handleDeleteFromProfile = async (id, otp) => {
    await deleteAnimalApi(id, otp);
    setAnimals((prev) => prev.filter((item) => item.id !== id));
    showToast('Reported listing deleted');
  };

  const handleDeleteFromDashboard = async (id, otp) => {
    await deleteAnimalApi(id, otp);
    setAnimals((prev) => prev.filter((item) => item.id !== id));
    showToast('Listing deleted');
  };

  const handleOpenUserAccount = () => {
    if (userProfile) {
      navigateTo('profile');
    } else {
      setIsLoginModalOpen(true);
    }
  };

  const handleLoginSuccess = async (phone, otp) => {
    const profile = await loginWithPhoneApi(phone, otp, location);
    setUserProfile(profile);
    setIsLoginModalOpen(false);
    navigateTo('profile');
    showToast(`Logged in as ${profile.phone}`);
  };

  const handleSaveProfile = async (nextProfile) => {
    const saved = await saveUserProfileApi({
      ...nextProfile,
      lastLocationArea: location.areaName,
      lastLat: location.lat,
      lastLng: location.lng,
    });
    setUserProfile(saved);
    showToast('Profile saved!');
  };

  const handleLogout = () => {
    clearStoredAuthPhone();
    setUserProfile(null);
    navigateTo('home');
    showToast('Logged out');
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const splashNearbyCities = useMemo(() => {
    const currentShort = String(location.areaName || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const seen = new Set(currentShort ? [currentShort] : []);
    const list = [];

    for (const place of nearbyPlaces) {
      const clean = String(place || '').split(',')[0].trim();
      const key = clean.toLowerCase();
      if (clean && !seen.has(key)) {
        seen.add(key);
        list.push(clean);
        if (list.length >= 4) return list;
      }
    }

    // Fallback only to truly closest listings (never far-away recent posts)
    const nearestListings = [...animalsWithDistance]
      .filter((a) => typeof a.distanceKm === 'number' && a.distanceKm <= 60)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    for (const item of nearestListings) {
      const clean = String(item.areaName || '').split(',')[0].trim();
      const key = clean.toLowerCase();
      if (clean && !seen.has(key)) {
        seen.add(key);
        list.push(clean);
        if (list.length >= 4) break;
      }
    }
    return list;
  }, [nearbyPlaces, animalsWithDistance, location.areaName]);

  const resolvedScreen =
    activeScreen === 'detail' && !isLoadingData && !selectedAnimal
      ? 'home'
      : activeScreen === 'profile' && !isLoadingData && !userProfile
      ? 'home'
      : activeScreen;

  // Keep page <title> synced cleanly for search & browser tabs
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (resolvedScreen === 'detail' && selectedAnimal) {
      document.title = selectedAnimal.breedName;
    } else if (resolvedScreen === 'add') {
      document.title = selectedAnimalId
        ? 'Edit Listing — BuyAnimals'
        : 'Post Animal Listing — BuyAnimals';
    } else if (resolvedScreen === 'dashboard') {
      document.title = 'Dashboard — BuyAnimals';
    } else if (resolvedScreen === 'privacy') {
      document.title = 'Privacy Policy — BuyAnimals';
    } else if (resolvedScreen === 'terms') {
      document.title = 'Terms & Conditions — BuyAnimals';
    } else if (selectedCategory && selectedCategory !== 'All') {
      document.title = `${selectedCategory} — BuyAnimals`;
    } else {
      document.title = 'BuyAnimals';
    }
  }, [resolvedScreen, selectedAnimal, selectedAnimalId, selectedCategory]);

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF7F2] text-[#1F2933]">
      {showSplash && (
        <SplashScreen
          areaName={location.areaName}
          geoStatus={geoStatus}
          nearbyCities={splashNearbyCities}
          onRequestLocation={detectCurrentLocation}
          onComplete={() => setShowSplash(false)}
        />
      )}

      {resolvedScreen === 'home' && (
        <HeaderBar
          areaName={location.areaName}
          isLocating={isLocating}
          selectedCategory={selectedCategory}
          userProfile={userProfile}
          onOpenLocationPicker={() => setIsLocationModalOpen(true)}
          onOpenCategorySelector={() => setIsCategoryModalOpen(true)}
          onOpenAddItem={() => navigateTo('add')}
          onOpenUserAccount={handleOpenUserAccount}
          onOpenDashboard={() => navigateTo('dashboard')}
          onGoHome={handleBrandHomeReset}
        />
      )}

      <main className="flex-1">
        {resolvedScreen === 'detail' && selectedAnimal ? (
          <MoreInfoScreen
            animal={selectedAnimal}
            allAnimals={animalsWithDistance}
            userProfile={userProfile}
            userLocationName={location.areaName}
            onBack={handleGoHome}
            onSelectAnimal={handleOpenDetail}
            onEdit={handleEditListing}
            onDelete={handleDeleteListing}
            onReport={handleReportListing}
          />
        ) : resolvedScreen === 'detail' && isLoadingData ? (
          <div className="flex min-h-[50vh] items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-[#2D5A3D]" />
          </div>
        ) : resolvedScreen === 'add' ? (
          <AddItemScreen
            key={selectedAnimalId || 'new'}
            editAnimalId={selectedAnimalId}
            categories={allListingCategories}
            initialLocation={location}
            defaultPhone={userProfile?.phone || ''}
            onDetectCurrentLocation={detectCurrentLocation}
            onCreateCategory={handleCreateCategory}
            onCancel={() =>
              selectedAnimalId
                ? navigateTo('detail', selectedAnimalId)
                : handleGoHome()
            }
            onSubmitListing={handleAddListing}
            onUpdateListing={handleUpdateListing}
          />
        ) : resolvedScreen === 'profile' && userProfile ? (
          <UserProfileScreen
            userProfile={userProfile}
            userListings={userListings}
            reportedListings={userReportedListings}
            onBack={handleGoHome}
            onSaveProfile={handleSaveProfile}
            onOpenDashboard={() => {
              if (isAdminPhone(userProfile.phone)) {
                navigateTo('dashboard');
              }
            }}
            onLogout={handleLogout}
            onSelectListing={handleOpenDetail}
            onKeepReportedListing={handleKeepReportedListing}
            onDeleteReportedListing={handleDeleteFromProfile}
            onOpenAddItem={() => navigateTo('add')}
          />
        ) : resolvedScreen === 'dashboard' ? (
          <AdminDashboardScreen
            userProfile={userProfile}
            onBack={() => navigateTo(userProfile ? 'profile' : 'home')}
            onSelectListing={handleOpenDetail}
            onDeleteListing={handleDeleteFromDashboard}
            onRestoreListing={handleKeepReportedListing}
          />
        ) : resolvedScreen === 'privacy' ? (
          <PrivacyPolicyScreen
            onBack={handleGoHome}
            onOpenTerms={() => navigateTo('terms')}
          />
        ) : resolvedScreen === 'terms' ? (
          <TermsConditionsScreen
            onBack={handleGoHome}
            onOpenPrivacy={() => navigateTo('privacy')}
          />
        ) : (
          <div className="mx-auto w-full max-w-[1640px] px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
            {apiError ? (
              <div className="rounded-3xl border border-red-200 bg-white p-8 text-center">
                <p className="text-base font-extrabold text-red-700">
                  Backend Connection Issue
                </p>
                <p className="mt-1 text-sm text-[#5F6C72]">{apiError}</p>
              </div>
            ) : isLoadingData ? (
              <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-[#2D5A3D]" />
                <p className="text-sm font-semibold text-[#5F6C72]">
                  Loading animals nearby…
                </p>
              </div>
            ) : paginatedAnimals.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 lg:gap-5">
                {paginatedAnimals.map((animal) => (
                  <AnimalCard
                    key={animal.id}
                    animal={animal}
                    onSelect={handleOpenDetail}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#D8CFBE] bg-white px-6 py-14 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF2EC] text-[#2D5A3D]">
                  <Sparkles className="h-7 w-7" />
                </span>
                <h2 className="mt-4 text-lg font-extrabold text-[#1F2933]">
                  No {selectedCategory !== 'All' ? selectedCategory.toLowerCase() : 'animals'} listed yet
                </h2>
                <p className="mt-1 max-w-sm text-sm text-[#5F6C72]">
                  Be the first to post a listing in this category or switch back to view all nearby animals.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  {selectedCategory !== 'All' && (
                    <button
                      type="button"
                      onClick={() => handleSelectCategory('All')}
                      className="min-h-[44px] rounded-xl border border-[#D8CFBE] bg-white px-4 py-2 text-sm font-bold text-[#1F2933] hover:bg-[#FAF7F2]"
                    >
                      Show All Categories
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => navigateTo('add')}
                    className="min-h-[44px] rounded-xl bg-[#2D5A3D] px-5 py-2 text-sm font-bold text-white hover:bg-[#22462F]"
                  >
                    Post a Listing
                  </button>
                </div>
              </div>
            )}

            <PaginationBar
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
          </div>
        )}
      </main>

      {/* Footer (Home Screen Only) */}
      {resolvedScreen === 'home' && (
        <footer className="mt-auto border-t border-[#E5DEC9] bg-white/90">
          {/* Mobile Footer (< sm): Clean centered stacked layout */}
          <div className="space-y-3 px-4 py-4 sm:hidden">
            <div className="flex items-center justify-center">
              <span className="text-sm font-extrabold text-[#2D5A3D]">
                BuyAnimals
              </span>
            </div>

            <div className="flex justify-center text-xs font-semibold text-[#1F2933]">
              <a
                href="mailto:gamyam.app.pvtltd@gmail.com"
                className="flex w-full max-w-xs items-center justify-center gap-1.5 rounded-xl border border-[#EFEAE0] bg-[#FAF7F2] px-3 py-2 active:bg-[#EAF2EC]"
              >
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#2D5A3D]" />
                <span className="truncate">gamyam.app.pvtltd@gmail.com</span>
              </a>
            </div>

            <div className="flex items-center justify-center gap-4 text-xs font-bold text-[#2D5A3D]">
              <button
                type="button"
                onClick={() => navigateTo('privacy')}
                className="underline-offset-4 hover:underline"
              >
                Privacy Policy
              </button>
              <span className="text-[#D8CFBE]" aria-hidden="true">
                •
              </span>
              <button
                type="button"
                onClick={() => navigateTo('terms')}
                className="underline-offset-4 hover:underline"
              >
                Terms &amp; Conditions
              </button>
            </div>

            <div className="space-y-0.5 border-t border-[#EFEAE0] pt-2.5 text-center text-[11px] font-medium text-[#5F6C72]">
              <p className="font-semibold text-[#4A555B]">
                All rights reserved 1999–2027 by BuyAnimals
              </p>
              <p>Open-source platform • Not responsible for buying, selling, or any issues</p>
            </div>
          </div>

          {/* Web / Tablet+ Footer (>= sm): Compact 2-row layout */}
          <div className="mx-auto hidden w-full max-w-[1640px] space-y-2 px-6 py-3 sm:block lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#1F2933]">
                <span className="text-sm font-extrabold text-[#2D5A3D]">BuyAnimals</span>
                <a
                  href="mailto:gamyam.app.pvtltd@gmail.com"
                  className="inline-flex items-center gap-1 font-semibold hover:text-[#2D5A3D]"
                >
                  <Mail className="h-3.5 w-3.5 text-[#2D5A3D]" />
                  gamyam.app.pvtltd@gmail.com
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => navigateTo('privacy')}
                  className="font-bold text-[#2D5A3D] underline-offset-4 hover:underline"
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('terms')}
                  className="font-bold text-[#2D5A3D] underline-offset-4 hover:underline"
                >
                  Terms &amp; Conditions
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-[#EFEAE0] pt-2 text-[11px] font-medium text-[#5F6C72]">
              <p>All rights reserved 1999–2027 by BuyAnimals</p>
              <p>Open-source platform • Not responsible for buying, selling, or any issues</p>
            </div>
          </div>
        </footer>
      )}

      {/* Location Picker Modal */}
      {isLocationModalOpen && (
        <LocationPickerModal
          initialLocation={location}
          onDetectCurrentLocation={async () => {
            const detected = await detectCurrentLocation();
            setCurrentPage(1);
            if (userProfile?.phone && detected) {
              updateUserLocationApi(userProfile.phone, detected)
                .then((updated) => {
                  if (updated) {
                    setUserProfile((prev) =>
                      prev
                        ? {
                            ...prev,
                            lastLocationArea: updated.lastLocationArea,
                            lastLat: updated.lastLat,
                            lastLng: updated.lastLng,
                            locationUpdatedAt: updated.locationUpdatedAt,
                          }
                        : prev
                    );
                  }
                })
                .catch(() => {});
            }
            return detected;
          }}
          onConfirm={(nextLoc) => {
            updateUserLocation(nextLoc);
            setCurrentPage(1);
            if (userProfile?.phone) {
              updateUserLocationApi(userProfile.phone, nextLoc)
                .then((updated) => {
                  if (updated) {
                    setUserProfile((prev) =>
                      prev
                        ? {
                            ...prev,
                            lastLocationArea: updated.lastLocationArea,
                            lastLat: updated.lastLat,
                            lastLng: updated.lastLng,
                            locationUpdatedAt: updated.locationUpdatedAt,
                          }
                        : prev
                    );
                  }
                })
                .catch(() => {});
            }
            showToast(`Location updated to ${nextLoc.areaName}`);
          }}
          onClose={() => setIsLocationModalOpen(false)}
        />
      )}

      {/* Category Selector Modal */}
      <CategorySelectorModal
        isOpen={isCategoryModalOpen}
        categories={allFilterCategories}
        selectedCategory={selectedCategory}
        categoryCounts={categoryCounts}
        onSelectCategory={(cat) => {
          handleSelectCategory(cat);
          if (activeScreen !== 'home') {
            navigateTo('home');
          }
        }}
        onClose={() => setIsCategoryModalOpen(false)}
      />

      {/* Phone Login Modal */}
      {isLoginModalOpen && (
        <PhoneLoginModal
          onLoginSuccess={handleLoginSuccess}
          onClose={() => setIsLoginModalOpen(false)}
        />
      )}

      {/* Global Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#1F2933] px-5 py-2.5 text-sm font-bold text-white shadow-lg animate-fade-in">
          {toast}
        </div>
      )}
    </div>
  );
}

//test