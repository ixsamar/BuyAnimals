export const USER_LOCATION_STORAGE_KEY = 'nearbuy_user_location_v1';
export const AUTH_PHONE_STORAGE_KEY = 'buyanimals_auth_phone_v1';
export const ADMIN_PHONE = '6305784457';
// Set true to require manual OTP entry; false disables and bypasses OTP prompts everywhere
export const isOTPAllow = false;

async function apiRequest(path, options = {}) {
  const response = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message = data?.detail || `Request failed (${response.status})`;
    throw new Error(message);
  }
  return data;
}

/**
 * Fetch backend default location and full category list from BuyAnimalsBackend.
 */
export async function fetchAppConfigApi() {
  return apiRequest('/api/config');
}

/**
 * Fetch all animal listings from Python FastAPI + SQLite backend.
 */
export async function fetchAnimals() {
  const data = await apiRequest('/api/animals');
  return Array.isArray(data?.animals) ? data.animals : [];
}

/**
 * Fetch a single animal listing by ID from backend API.
 */
export async function fetchAnimalByIdApi(id) {
  const data = await apiRequest(`/api/animals/${encodeURIComponent(id)}`);
  return data?.animal || null;
}

/**
 * Create a new animal listing in SQLite/PostgreSQL (with optional OTP check).
 */
export async function createAnimalApi(listing, otp) {
  const data = await apiRequest('/api/animals', {
    method: 'POST',
    body: JSON.stringify({
      ...listing,
      otp,
    }),
  });
  return data?.animal;
}

/**
 * Update an existing animal listing by ID via backend API.
 */
export async function updateAnimalApi(id, listing, otp) {
  const data = await apiRequest(`/api/animals/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify({
      ...listing,
      otp,
    }),
  });
  return data?.animal;
}

/**
 * Delete an animal listing in SQLite (with OTP verification).
 */
export async function deleteAnimalApi(id, otp) {
  return apiRequest(`/api/animals/${encodeURIComponent(id)}?otp=${encodeURIComponent(otp)}`, {
    method: 'DELETE',
  });
}

/**
 * Mark an animal listing as reported with comment in SQLite.
 */
export async function reportAnimalApi(id, reason) {
  const data = await apiRequest(`/api/animals/${encodeURIComponent(id)}/report`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
  return data?.animal;
}

/**
 * Resolve & restore a reported listing with owner explanation in SQLite.
 */
export async function resolveReportedAnimalApi(id, explanation) {
  const data = await apiRequest(`/api/animals/${encodeURIComponent(id)}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ explanation }),
  });
  return data?.animal;
}

/**
 * Fetch categories (built-in + user custom) from Python SQLite backend.
 */
export async function fetchCustomCategories() {
  const data = await apiRequest('/api/categories');
  return Array.isArray(data?.categories) ? data.categories : [];
}

/**
 * Create a new custom category in SQLite.
 */
export async function createCustomCategoryApi(label, emoji = '🐾') {
  const data = await apiRequest('/api/categories', {
    method: 'POST',
    body: JSON.stringify({ label, emoji }),
  });
  return data?.category;
}

/**
 * Verify phone + OTP via backend and return user profile from SQLite.
 */
export async function loginWithPhoneApi(phone, otp, location = null) {
  const data = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      phone,
      otp,
      lastLocationArea: location?.areaName || '',
      lastLat: typeof location?.lat === 'number' ? location.lat : null,
      lastLng: typeof location?.lng === 'number' ? location.lng : null,
    }),
  });
  if (data?.profile?.phone) {
    saveStoredAuthPhone(data.profile.phone);
  }
  return data?.profile;
}

/**
 * Sync the logged-in user's last updated location to SQLite.
 */
export async function updateUserLocationApi(phone, location) {
  if (!phone || typeof location?.lat !== 'number' || typeof location?.lng !== 'number') {
    return null;
  }
  const data = await apiRequest('/api/users/location', {
    method: 'PUT',
    body: JSON.stringify({
      phone,
      areaName: location.areaName || '',
      lat: location.lat,
      lng: location.lng,
    }),
  });
  return data?.profile || null;
}

/**
 * Load user profile from SQLite by phone.
 */
export async function fetchUserProfileApi(phone) {
  const data = await apiRequest(`/api/users/${encodeURIComponent(phone)}`);
  return data?.profile || null;
}

/**
 * Update user profile & photo (stored in SQLite BLOB) via backend.
 */
export async function saveUserProfileApi(profile) {
  const data = await apiRequest('/api/users/profile', {
    method: 'PUT',
    body: JSON.stringify(profile),
  });
  return data?.profile;
}

/**
 * Fetch backend admin dashboard metrics, listings, users, and storage info.
 */
export async function fetchAdminDashboardApi(phone = '') {
  const query = phone ? `?phone=${encodeURIComponent(phone)}` : '';
  return apiRequest(`/api/admin/dashboard${query}`);
}

const VISITOR_ID_STORAGE_KEY = 'buyanimals_visitor_id_v1';

export function getOrCreateVisitorId() {
  try {
    const existing = localStorage.getItem(VISITOR_ID_STORAGE_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `vis-${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`
        : `vis-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(VISITOR_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `vis-anon-${Date.now().toString(36)}`;
  }
}

export async function trackVisitApi({
  visitorId,
  phone = '',
  pagePath = '/',
  areaName = '',
  deviceType = '',
}) {
  try {
    await fetch('/api/analytics/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        visitorId,
        phone,
        pagePath,
        areaName,
        deviceType,
      }),
      keepalive: true,
    });
  } catch {
    // Non-blocking analytics call
  }
}

export function isAdminPhone(phone) {
  return phonesMatch(phone, ADMIN_PHONE);
}

export function getStoredAuthPhone() {
  try {
    return localStorage.getItem(AUTH_PHONE_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveStoredAuthPhone(phone) {
  try {
    if (phone) {
      localStorage.setItem(AUTH_PHONE_STORAGE_KEY, String(phone).trim());
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearStoredAuthPhone() {
  try {
    localStorage.removeItem(AUTH_PHONE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Normalize a phone number string to digits for flexible matching (e.g. last 10 digits).
 */
export function normalizePhoneDigits(phone) {
  return String(phone || '').replace(/\D/g, '');
}

/**
 * Check whether two phone numbers refer to the same number.
 */
export function phonesMatch(phoneA, phoneB) {
  const a = normalizePhoneDigits(phoneA);
  const b = normalizePhoneDigits(phoneB);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 10 && b.length >= 10) {
    return a.slice(-10) === b.slice(-10);
  }
  return false;
}

/**
 * Read active user location from localStorage.
 */
export function getSavedUserLocation() {
  try {
    const raw = localStorage.getItem(USER_LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      typeof parsed?.lat === 'number' &&
      typeof parsed?.lng === 'number' &&
      !Number.isNaN(parsed.lat) &&
      !Number.isNaN(parsed.lng)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Persist active user location to localStorage.
 */
export function saveUserLocation(location) {
  const payload = {
    lat: Number(location?.lat ?? 0),
    lng: Number(location?.lng ?? 0),
    areaName: location?.areaName || 'Selected Area',
    source: location?.source || 'gps',
    updatedAt: new Date().toISOString(),
  };
  localStorage.setItem(USER_LOCATION_STORAGE_KEY, JSON.stringify(payload));
  return payload;
}

/**
 * Calculate great-circle distance in kilometers using the Haversine formula.
 */
export function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export const MAX_IMAGE_UPLOAD_BYTES = 110 * 1024; // ~110 KB target without visible quality loss

export function toShortEditId(id) {
  const str = String(id || '').trim();
  return str.startsWith('animal-') ? str.slice('animal-'.length) : str;
}

export function resolveListingIdFromSlug(slug) {
  const clean = String(slug || '').trim();
  if (!clean) return '';
  if (clean.startsWith('animal-') || clean.startsWith('sample-')) {
    return clean;
  }
  return /^[a-f0-9]{8,20}$/i.test(clean) ? `animal-${clean}` : clean;
}

function estimateDataUrlBytes(dataUrl) {
  const commaIdx = String(dataUrl || '').indexOf(',');
  if (commaIdx === -1) return 0;
  return Math.round(((dataUrl.length - commaIdx - 1) * 3) / 4);
}

/**
 * Compress an HTML5 canvas into a crisp JPEG data URL under targetMaxBytes
 * while preserving high visual quality (steps quality gently before resizing).
 */
export function compressCanvasToTargetSize(
  canvas,
  { targetMaxBytes = MAX_IMAGE_UPLOAD_BYTES } = {}
) {
  const qualitySteps = [0.86, 0.80, 0.74, 0.68, 0.64];
  let bestUrl = '';

  for (const q of qualitySteps) {
    bestUrl = canvas.toDataURL('image/jpeg', q);
    if (estimateDataUrlBytes(bestUrl) <= targetMaxBytes) {
      return bestUrl;
    }
  }

  // Only scale down slightly if a very dense photo still exceeds targetMaxBytes
  const scaledCanvas = document.createElement('canvas');
  scaledCanvas.width = Math.max(1, Math.round(canvas.width * 0.85));
  scaledCanvas.height = Math.max(1, Math.round(canvas.height * 0.85));
  const ctx = scaledCanvas.getContext('2d');
  if (ctx) {
    ctx.drawImage(canvas, 0, 0, scaledCanvas.width, scaledCanvas.height);
    for (const q of [0.76, 0.70, 0.64]) {
      bestUrl = scaledCanvas.toDataURL('image/jpeg', q);
      if (estimateDataUrlBytes(bestUrl) <= targetMaxBytes) {
        return bestUrl;
      }
    }
  }

  return bestUrl;
}

/**
 * Compress an uploaded image File into a base64 JPEG Data URL
 * targeting <= 110 KB with minimal quality loss.
 */
export function compressImageToBase64(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No image file provided.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read the image file.'));
    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        const MAX_WIDTH = 800;
        let targetWidth = img.width;
        let targetHeight = img.height;

        if (targetWidth > MAX_WIDTH) {
          const scale = MAX_WIDTH / targetWidth;
          targetWidth = MAX_WIDTH;
          targetHeight = Math.round(img.height * scale);
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas 2D context is unavailable.'));
          return;
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        const base64 = compressCanvasToTargetSize(canvas);
        resolve(base64);
      };
      img.src = event.target?.result;
    };
    reader.readAsDataURL(file);
  });
}
