import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { Check, Crosshair, Loader2, MapPin, Search, X } from 'lucide-react';
import { reverseGeocodeArea, searchLocations } from '../hooks/useGeolocation';
import { useKeyboardAvoidance } from '../hooks/useKeyboardAvoidance';

function MapController({ center, isOpen }) {
  const map = useMap();

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        map.invalidateSize();
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [isOpen, map]);

  useEffect(() => {
    map.setView([center.lat, center.lng], map.getZoom(), { animate: true });
  }, [center.lat, center.lng, map]);

  return null;
}

function InteractivePin({ position, onMove }) {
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
      position={[position.lat, position.lng]}
      ref={markerRef}
      eventHandlers={eventHandlers}
    />
  );
}

export default function LocationPickerModal({
  initialLocation,
  onDetectCurrentLocation,
  onConfirm,
  onClose,
}) {
  const { modalOverlayStyle } = useKeyboardAvoidance();
  const [coords, setCoords] = useState({
    lat: initialLocation.lat,
    lng: initialLocation.lng,
  });
  const [areaName, setAreaName] = useState(initialLocation.areaName);
  const [isResolvingArea, setIsResolvingArea] = useState(false);
  const [isDetectingGps, setIsDetectingGps] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchAttempted, setSearchAttempted] = useState(false);

  const handlePinMove = async (lat, lng) => {
    setCoords({ lat, lng });
    setSearchResults([]);
    setIsResolvingArea(true);
    const resolved = await reverseGeocodeArea(lat, lng);
    setAreaName(resolved);
    setIsResolvingArea(false);
  };

  const handleUseCurrentLocation = async () => {
    setIsDetectingGps(true);
    setSearchResults([]);
    const detected = await onDetectCurrentLocation();
    if (detected) {
      setCoords({ lat: detected.lat, lng: detected.lng });
      setAreaName(detected.areaName);
    }
    setIsDetectingGps(false);
  };

  const handleSearch = async (event) => {
    event?.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    setSearchAttempted(true);
    const results = await searchLocations(searchQuery);
    setSearchResults(results);
    setIsSearching(false);
  };

  const handleSelectSearchResult = (item) => {
    setCoords({ lat: item.lat, lng: item.lng });
    setAreaName(item.areaName);
    setSearchResults([]);
    setSearchAttempted(false);
  };

  const handleConfirm = () => {
    onConfirm({
      lat: coords.lat,
      lng: coords.lng,
      areaName: areaName || `${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)}`,
      source: 'manual',
    });
    onClose();
  };

  return (
    <div
      style={modalOverlayStyle}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-picker-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-full w-full flex-col overflow-hidden rounded-t-2xl bg-[#FAF7F2] shadow-2xl sm:max-h-[92vh] sm:max-w-2xl sm:rounded-2xl animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5DEC9] bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF2EC] text-[#2D5A3D]">
              <MapPin className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="location-picker-title"
                className="text-base font-bold text-[#1F2933]"
              >
                Choose Your Area
              </h2>
              <p className="text-xs text-[#5F6C72]">
                Search an area, tap map, or drag pin to update distances
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#5F6C72] transition-colors hover:bg-[#F2EDE4] hover:text-[#1F2933]"
            aria-label="Close location picker"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Map Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
          {/* Free OpenStreetMap Nominatim Location Search */}
          <form onSubmit={handleSearch} className="relative">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B767B]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (!e.target.value.trim()) {
                      setSearchResults([]);
                      setSearchAttempted(false);
                    }
                  }}
                  placeholder="Search city, area, or landmark (e.g. Madhapur)"
                  className="min-h-[44px] w-full rounded-xl border border-[#D8CFBE] bg-white py-2 pr-3 pl-9 text-sm font-medium text-[#1F2933] placeholder:text-[#9AA3A7] focus:border-[#2D5A3D] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={isSearching || !searchQuery.trim()}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#2D5A3D] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[#22462F] disabled:opacity-50"
              >
                {isSearching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <span>Search</span>
                )}
              </button>
            </div>

            {searchResults.length > 0 && (
              <div className="mt-2 max-h-44 overflow-y-auto rounded-xl border border-[#D8CFBE] bg-white shadow-md">
                {searchResults.map((item, idx) => (
                  <button
                    key={`${item.lat}-${item.lng}-${idx}`}
                    type="button"
                    onClick={() => handleSelectSearchResult(item)}
                    className="flex w-full items-start gap-2.5 border-b border-[#F2EDE4] px-3.5 py-2.5 text-left text-xs transition-colors last:border-b-0 hover:bg-[#EAF2EC]"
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

            {searchAttempted && !isSearching && searchResults.length === 0 && (
              <p className="mt-1.5 text-xs font-medium text-[#6B767B]">
                No matching places found. Try a broader city or area name.
              </p>
            )}
          </form>

          <div className="overflow-hidden rounded-2xl border border-[#D8CFBE] bg-[#EFEAE0] shadow-xs">
            <div className="h-60 w-full sm:h-72">
              <MapContainer
                center={[coords.lat, coords.lng]}
                zoom={13}
                scrollWheelZoom
                className="h-full w-full"
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <MapController center={coords} isOpen />
                <InteractivePin position={coords} onMove={handlePinMove} />
              </MapContainer>
            </div>
          </div>

          {/* Selected Area Summary */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E5DEC9] bg-white px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold tracking-wider text-[#6B767B] uppercase">
                Selected Location
              </p>
              <p className="mt-0.5 truncate text-sm font-bold text-[#1F2933]">
                {isResolvingArea ? 'Finding area name…' : areaName}
              </p>
              <p className="text-xs text-[#6B767B]">
                {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
              </p>
            </div>

            {isResolvingArea && (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#2D5A3D]" />
            )}
          </div>

          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={isDetectingGps}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#2D5A3D]/30 bg-[#EAF2EC] px-4 py-2.5 text-sm font-bold text-[#2D5A3D] transition-colors hover:bg-[#DCEBDD] active:scale-[0.99] disabled:opacity-60"
          >
            {isDetectingGps ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Crosshair className="h-4 w-4" />
            )}
            <span>
              {isDetectingGps ? 'Detecting Location…' : 'My Current Location'}
            </span>
          </button>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center gap-3 border-t border-[#E5DEC9] bg-white px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] flex-1 rounded-xl border border-[#D8CFBE] bg-white px-4 py-2.5 text-sm font-bold text-[#5F6C72] transition-colors hover:bg-[#F5F1E8]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isResolvingArea}
            className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#2D5A3D] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#22462F] disabled:opacity-60"
          >
            <Check className="h-4 w-4" />
            <span>Confirm Location</span>
          </button>
        </div>
      </div>
    </div>
  );
}
