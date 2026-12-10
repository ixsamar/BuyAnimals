export const DELIVERY_OPTIONS = [
  {
    id: 'Free Delivery',
    label: 'Free Delivery',
    hint: 'Seller delivers free nearby',
  },
  {
    id: 'Buyer Should Manage',
    label: 'Buyer Should Manage',
    hint: 'Buyer arranges pickup & transport',
  },
  {
    id: 'Paid Local Delivery',
    label: 'Paid Local Delivery',
    hint: 'Delivery with transport charges',
  },
  {
    id: 'Shared Transport Split',
    label: 'Shared Transport Split',
    hint: 'Transport cost split 50/50',
  },
  {
    id: 'Farm Pickup Only',
    label: 'Farm Pickup Only',
    hint: 'Collect directly at seller farm',
  },
];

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
  return `${Math.round(distanceKm)} km away`;
}

export function formatRelativeAgo(isoString, nowMs = Date.now()) {
  if (!isoString) return '';
  const targetMs = Date.parse(isoString);
  if (Number.isNaN(targetMs)) return '';

  const diffSeconds = Math.max(0, Math.floor((nowMs - targetMs) / 1000));
  if (diffSeconds < 60) {
    return 'just now';
  }

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes} ${diffMinutes === 1 ? 'min' : 'mins'} ago`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) {
    return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`;
  }

  if (diffDays < 30) {
    const diffWeeks = Math.floor(diffDays / 7);
    return `${diffWeeks} ${diffWeeks === 1 ? 'week' : 'weeks'} ago`;
  }

  if (diffDays < 365) {
    const diffMonths = Math.max(1, Math.floor(diffDays / 30));
    return `${diffMonths} ${diffMonths === 1 ? 'month' : 'months'} ago`;
  }

  const exactYears = diffDays / 365;
  const roundedTenths = Math.round(exactYears * 10) / 10;
  if (roundedTenths % 1 === 0) {
    const wholeYears = Math.round(roundedTenths);
    return `${wholeYears} ${wholeYears === 1 ? 'year' : 'years'} ago`;
  }
  return `${roundedTenths.toFixed(1)} years ago`;
}

export function formatListingActivityTime(createdAt, updatedAt, nowMs = Date.now()) {
  const createdMs = createdAt ? Date.parse(createdAt) : NaN;
  const updatedMs = updatedAt ? Date.parse(updatedAt) : NaN;

  const hasValidCreated = !Number.isNaN(createdMs);
  const hasValidUpdated = !Number.isNaN(updatedMs);

  // Show "Updated ..." when an actual update happened after creation (> 60s later) or no createdAt exists
  if (
    hasValidUpdated &&
    (!hasValidCreated || updatedMs - createdMs > 60 * 1000)
  ) {
    return `Updated ${formatRelativeAgo(updatedAt, nowMs)}`;
  }

  if (hasValidCreated) {
    return `Created ${formatRelativeAgo(createdAt, nowMs)}`;
  }

  if (hasValidUpdated) {
    return `Updated ${formatRelativeAgo(updatedAt, nowMs)}`;
  }

  return '';
}
