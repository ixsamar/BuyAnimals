import { useCallback, useEffect, useState } from 'react';
import {
  getSavedUserLocation,
  saveUserLocation,
} from '../services/animalStorage';

const NEARBY_PLACES_CACHE_KEY = 'buyanimals_nearby_places_v1';

function normalizePlaceBase(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function normalizePlaceSkeleton(name) {
  return normalizePlaceBase(name)
    .replace(/(.)\1+/g, '$1')
    .replace(/[aeiou]/g, '')
    .slice(0, 8);
}

function getNearbyCacheKey(lat, lng) {
  if (typeof lat !== 'number' || typeof lng !== 'number') return '';
  return `${lat.toFixed(2)},${lng.toFixed(2)}`;
}

function readCachedNearbyPlaces(lat, lng, excludeAreaName = '') {
  try {
    const key = getNearbyCacheKey(lat, lng);
    if (!key) return [];
    const raw = localStorage.getItem(NEARBY_PLACES_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (parsed?.key !== key || !Array.isArray(parsed.places)) return [];
    const excludeBase = normalizePlaceBase(String(excludeAreaName).split(',')[0]);
    const excludeSkel = normalizePlaceSkeleton(String(excludeAreaName).split(',')[0]);
    return parsed.places
      .filter((p) => {
        const b = normalizePlaceBase(p);
        const s = normalizePlaceSkeleton(p);
        return b !== excludeBase && (!excludeSkel || s !== excludeSkel);
      })
      .slice(0, 4);
  } catch {
    return [];
  }
}

function saveCachedNearbyPlaces(lat, lng, places) {
  try {
    const key = getNearbyCacheKey(lat, lng);
    if (!key || !Array.isArray(places) || places.length === 0) return;
    localStorage.setItem(
      NEARBY_PLACES_CACHE_KEY,
      JSON.stringify({ key, places: places.slice(0, 4) })
    );
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Fetch 4 real neighboring places around (lat, lng) using free ArcGIS World GeocodeServer.
 */
export async function fetchNearbyPlaces(lat, lng, excludeAreaName = '') {
  if (typeof lat !== 'number' || typeof lng !== 'number') return [];

  const cached = readCachedNearbyPlaces(lat, lng, excludeAreaName);
  if (cached.length >= 4) {
    return cached;
  }

  const excludePrimary = String(excludeAreaName || '').split(',')[0].trim();
  const excludeBase = normalizePlaceBase(excludePrimary);
  const excludeSkel = normalizePlaceSkeleton(excludePrimary);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2400);

  try {
    const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&category=Neighborhood,City&location=${encodeURIComponent(
      lng
    )},${encodeURIComponent(lat)}&distance=20000&maxLocations=20`;

    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return cached;

    const data = await response.json();
    const candidates = Array.isArray(data?.candidates) ? data.candidates : [];

    const seenBases = new Set();
    const seenSkels = new Set();
    if (excludeBase) seenBases.add(excludeBase);
    if (excludeSkel) seenSkels.add(excludeSkel);

    const results = [];
    for (const item of candidates) {
      const shortName = String(item?.address || '').split(',')[0].trim();
      if (!shortName) continue;
      const base = normalizePlaceBase(shortName);
      const skel = normalizePlaceSkeleton(shortName);
      if (!base || seenBases.has(base) || (skel && seenSkels.has(skel))) {
        continue;
      }
      seenBases.add(base);
      if (skel) seenSkels.add(skel);
      results.push(shortName);
      if (results.length >= 4) break;
    }

    if (results.length > 0) {
      saveCachedNearbyPlaces(lat, lng, results);
      return results;
    }
  } catch {
    // Fallback to cached results if network times out or offline
  } finally {
    clearTimeout(timer);
  }

  return cached;
}

/**
 * Search places by text using free OpenStreetMap Nominatim Search API.
 */
export async function searchLocations(query) {
  const cleanQuery = String(query || '').trim();
  if (!cleanQuery) return [];

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
      cleanQuery
    )}&limit=5&addressdetails=1`;

    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Nominatim search HTTP ${response.status}`);
    }

    const results = await response.json();
    if (!Array.isArray(results)) return [];

    return results.map((item) => {
      const addr = item.address || {};
      const primary =
        addr.neighbourhood ||
        addr.suburb ||
        addr.village ||
        addr.town ||
        addr.city_district ||
        addr.hamlet ||
        item.name;
      const secondary = addr.city || addr.county || addr.state_district || addr.state;
      const areaName =
        primary && secondary && primary !== secondary
          ? `${primary}, ${secondary}`
          : primary || secondary || item.display_name.split(',').slice(0, 2).join(',').trim();

      return {
        lat: Number(item.lat),
        lng: Number(item.lon),
        areaName,
        displayName: item.display_name,
      };
    });
  } catch {
    return [];
  }
}

/**
 * Reverse-geocode latitude and longitude using OpenStreetMap Nominatim
 * and return a concise, human-readable area/city name.
 */
export async function reverseGeocodeArea(lat, lng) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&zoom=14&addressdetails=1`;

    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Nominatim HTTP ${response.status}`);
    }

    const data = await response.json();
    const addr = data?.address || {};

    const primary =
      addr.neighbourhood ||
      addr.suburb ||
      addr.village ||
      addr.town ||
      addr.city_district ||
      addr.hamlet;

    const secondary = addr.city || addr.county || addr.state_district || addr.state;

    if (primary && secondary && primary !== secondary) {
      return `${primary}, ${secondary}`;
    }
    if (primary || secondary) {
      return primary || secondary;
    }
    if (data?.display_name) {
      return data.display_name.split(',').slice(0, 2).join(',').trim();
    }
  } catch {
    // Graceful fallback when offline or Nominatim rate-limited
  }
  return `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
}

/**
 * Hook that manages active geolocation, automatic GPS detection on first load,
 * Nominatim reverse-geocoding, and persistence in localStorage.
 */
export function useGeolocation(backendDefaultLocation) {
  const [location, setLocation] = useState(() => {
    return (
      getSavedUserLocation() || {
        lat: backendDefaultLocation?.lat ?? 17.385044,
        lng: backendDefaultLocation?.lng ?? 78.486671,
        areaName: backendDefaultLocation?.areaName || 'Locating…',
        source: 'fallback',
      }
    );
  });
  const [isLocating, setIsLocating] = useState(false);
  const [geoStatus, setGeoStatus] = useState(() => {
    const saved = getSavedUserLocation();
    return saved?.source === 'manual' ? 'ready' : 'idle';
  });
  const [nearbyPlaces, setNearbyPlaces] = useState(() =>
    readCachedNearbyPlaces(location.lat, location.lng, location.areaName)
  );

  const detectCurrentLocation = useCallback(async () => {
    const fallbackCenter = backendDefaultLocation || {
      lat: 17.385044,
      lng: 78.486671,
      areaName: 'Hyderabad Central',
    };

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      const fallback = saveUserLocation({
        ...fallbackCenter,
        source: 'fallback',
      });
      setLocation(fallback);
      setGeoStatus('denied');
      return fallback;
    }

    setIsLocating(true);
    setGeoStatus('locating');

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          const areaName = await reverseGeocodeArea(lat, lng);
          const next = saveUserLocation({
            lat,
            lng,
            areaName,
            source: 'gps',
          });
          setLocation(next);
          setIsLocating(false);
          setGeoStatus('ready');
          resolve(next);
        },
        () => {
          const existing = getSavedUserLocation();
          const fallback = existing
            ? existing
            : saveUserLocation({
                ...fallbackCenter,
                source: 'fallback',
              });
          setLocation(fallback);
          setIsLocating(false);
          setGeoStatus('denied');
          resolve(fallback);
        },
        {
          enableHighAccuracy: true,
          timeout: 8000,
          maximumAge: 60000,
        }
      );
    });
  }, [backendDefaultLocation]);

  const updateUserLocation = useCallback((nextLocation) => {
    const saved = saveUserLocation({
      ...nextLocation,
      source: nextLocation.source || 'manual',
    });
    setLocation(saved);
    setGeoStatus('ready');
    return saved;
  }, []);

  useEffect(() => {
    const saved = getSavedUserLocation();
    if (saved && saved.source === 'manual') {
      return;
    }
    const timer = setTimeout(() => {
      detectCurrentLocation();
    }, 0);
    return () => clearTimeout(timer);
  }, [detectCurrentLocation]);

  useEffect(() => {
    let active = true;
    fetchNearbyPlaces(location.lat, location.lng, location.areaName).then(
      (places) => {
        if (active && places.length > 0) {
          setNearbyPlaces(places);
        }
      }
    );
    return () => {
      active = false;
    };
  }, [location.lat, location.lng, location.areaName]);

  return {
    location,
    isLocating,
    geoStatus,
    nearbyPlaces,
    detectCurrentLocation,
    updateUserLocation,
  };
}
