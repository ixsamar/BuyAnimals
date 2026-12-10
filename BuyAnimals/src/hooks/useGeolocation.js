import { useCallback, useEffect, useState } from 'react';
import {
  getSavedUserLocation,
  saveUserLocation,
} from '../services/animalStorage';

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

  return {
    location,
    isLocating,
    geoStatus,
    detectCurrentLocation,
    updateUserLocation,
  };
}
