import test from 'node:test';
import assert from 'node:assert/strict';
import { byMonth, inFilter, inSearch, isOld, pragueToday, safeUrl, upcoming } from '../site/logic.js';

const event = (date, changes = {}) => ({
  title: 'Example', date, time: '17:00', place: 'Tržiště 13, Prague 1', price: '350 CZK', url: 'https://example.com', ...changes,
});

test('uses the date in Prague, in winter and in summer', () => {
  assert.equal(pragueToday(new Date('2027-01-12T22:59:00Z')), '2027-01-12');
  assert.equal(pragueToday(new Date('2027-01-12T23:00:00Z')), '2027-01-13');
  assert.equal(pragueToday(new Date('2027-07-12T21:59:00Z')), '2027-07-12');
  assert.equal(pragueToday(new Date('2027-07-12T22:00:00Z')), '2027-07-13');
});

test('shows an event on its date and hides it the next day', () => {
  const events = [event('2027-01-12')];
  assert.equal(upcoming(events, '2027-01-12').length, 1);
  assert.equal(upcoming(events, '2027-01-13').length, 0);
});

test('sorts by date and time, and ignores unusable events', () => {
  const events = [
    event('2027-02-01', { title: 'd' }), event('2027-01-12', { title: 'c', time: '17:00' }),
    event('2027-01-12', { title: 'b', time: '9:00' }), event('2027-01-05', { title: 'a' }),
    null, 'text', event('no date'),
  ];
  assert.deepEqual(upcoming(events, '2026-12-23').map(e => e.title), ['a', 'b', 'c', 'd']);
});

test('puts the events in groups by month', () => {
  const groups = byMonth([event('2026-12-30'), event('2027-01-05'), event('2027-01-12'), event('2027-12-01')]);
  assert.deepEqual(groups.map(([m, e]) => [m, e.length]), [['2026-12', 1], ['2027-01', 2], ['2027-12', 1]]);
});

test('filters 7 days, 30 days and free events', () => {
  const today = '2026-12-23';
  assert.equal(inFilter(event('2026-12-23'), 'week', today), true);
  assert.equal(inFilter(event('2026-12-29'), 'week', today), true);
  assert.equal(inFilter(event('2026-12-30'), 'week', today), false);
  assert.equal(inFilter(event('2027-01-21'), 'month', today), true);
  assert.equal(inFilter(event('2027-01-22'), 'month', today), false);
  assert.equal(inFilter(event(today, { price: 'Free' }), 'free', today), true);
  assert.equal(inFilter(event(today, { price: 'free of charge' }), 'free', today), true);
  assert.equal(inFilter(event(today, { price: 'Not free' }), 'free', today), false);
  assert.equal(inFilter(event(today), 'all', today), true);
});

test('searches all words, without accents and capital letters', () => {
  const e = event('2027-01-12', { title: 'Coffee with American English' });
  for (const q of ['', 'coffee', 'ENGLISH coffee', 'trziste', 'Tržiště', '350', 'january', 'tuesday']) assert.equal(inSearch(e, q), true, q);
  for (const q of ['tea', 'coffee tea']) assert.equal(inSearch(e, q), false, q);
});

test('says that the list is old after more than 3 days', () => {
  assert.equal(isOld('2026-12-23', '2026-12-23'), false);
  assert.equal(isOld('2026-12-23', '2026-12-26'), false);
  assert.equal(isOld('2026-12-23', '2026-12-27'), true);
  assert.equal(isOld(undefined, '2026-12-27'), true);
});

test('makes a link only from an https:// URL', () => {
  assert.equal(safeUrl('https://example.com/a'), 'https://example.com/a');
  for (const u of ['http://example.com', 'javascript:alert(1)', 'data:text/html,x', '', null, 'https://']) assert.equal(safeUrl(u), '');
});
