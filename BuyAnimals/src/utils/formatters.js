export function formatListingPrice(animal) {
  if (animal.isFree || Number(animal.price) <= 0) {
    return 'Free';
  }
  return `₹${Number(animal.price).toLocaleString('en-IN')}`;
}

export function formatDistanceLabel(distanceKm) {
  if (typeof distanceKm !== 'number' || Number.isNaN(distanceKm)) {
    return 'Nearby';
  }
  return `${distanceKm.toFixed(1)} km away`;
}
