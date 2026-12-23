// Rules for dates, filters and search. This file does not touch the page,
// so the tests and scripts/check-events.mjs can use it too.
// All dates are texts in the format YYYY-MM-DD, so "<" compares them correctly.

export const DEADLINE = 'Apply by this date';

export const FILTERS = [
  ['all', 'All'],
  ['week', 'Next 7 days'],
  ['month', 'Next 30 days'],
  ['free', 'Free'],
];

const toUtc = date => new Date(date + 'T00:00:00Z');

export function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = toUtc(value);
  // 2027-02-30 has the correct format, but it is not a real date.
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function pragueToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Europe/Prague', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const get = type => parts.find(p => p.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function addDays(date, days) {
  const d = toUtc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function formatDate(date, options) {
  return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(toUtc(date));
}

// The list is old when its last update was more than 3 days ago.
export const isOld = (updated, today) => !isDate(updated) || addDays(updated, 3) < today;

export const safeUrl = url =>
  typeof url === 'string' && url.startsWith('https://') && URL.canParse(url) ? url : '';

// Removes past and unusable events, then sorts by date, time and title.
export function upcoming(events, today) {
  const text = v => (typeof v === 'string' ? v : '');
  return events
    .filter(e => e && isDate(e.date) && e.date >= today)
    .sort((a, b) =>
      a.date.localeCompare(b.date) ||
      text(a.time).localeCompare(text(b.time), 'en', { numeric: true }) ||
      text(a.title).localeCompare(text(b.title), 'en'));
}

export function inFilter(event, filter, today) {
  // Today is the first of the 7 or 30 days.
  if (filter === 'week') return event.date <= addDays(today, 6);
  if (filter === 'month') return event.date <= addDays(today, 29);
  if (filter === 'free') return /^\s*free\b/i.test(event.price);
  return true;
}

// "trziste" also finds "Tržiště".
const plain = text => String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function inSearch(event, query) {
  const text = plain([
    event.title, event.time, event.place, event.price,
    formatDate(event.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
  ].join(' '));
  return plain(query).split(/\s+/).every(word => text.includes(word));
}

// Returns [['2027-01', [event, ...]], ...]. The events must be in date order.
export function byMonth(events) {
  const months = new Map();
  for (const e of events) {
    const key = e.date.slice(0, 7);
    if (!months.has(key)) months.set(key, []);
    months.get(key).push(e);
  }
  return [...months];
}
