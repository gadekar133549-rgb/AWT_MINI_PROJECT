export const SUPPORTED_CURRENCIES = [
  'INR',
  'USD',
  'EUR',
  'GBP',
  'JPY',
  'AUD',
  'CAD',
  'SGD',
  'AED',
  'THB',
];

export const EXPENSE_CATEGORIES = [
  'Accommodation',
  'Transportation',
  'Food',
  'Activities',
  'Shopping',
  'Miscellaneous',
];

export const ACTIVITY_CATEGORIES = [
  'Sightseeing',
  'Dining',
  'Transport',
  'Accommodation',
  'Adventure',
  'Leisure',
  'Other',
];

export const PACKING_CATEGORIES = [
  'Clothing',
  'Documents',
  'Toiletries',
  'Electronics',
  'Medications',
  'Gear',
  'Footwear',
  'Miscellaneous',
];

export const TRIP_STATUSES = ['planning', 'upcoming', 'ongoing', 'completed', 'archived'];

export function formatCurrency(amount, currency = 'INR') {
  const numeric = Number(amount || 0);
  const code = (currency || 'INR').toUpperCase();
  try {
    return new Intl.NumberFormat(code === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: 2,
    }).format(numeric);
  } catch {
    return `${code} ${numeric.toFixed(2)}`;
  }
}

export function formatDate(dateString) {
  if (!dateString) return '—';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function toDateInputValue(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || 'RW';
}
