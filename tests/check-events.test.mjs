import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { FIELDS, checkEvents } from '../scripts/check-events.mjs';

const path = p => fileURLToPath(new URL(p, import.meta.url));
const run = (...args) => spawnSync(process.execPath, [path('../scripts/check-events.mjs'), ...args], { encoding: 'utf8' });

const event = (changes = {}) => ({
  title: 'Example event', date: '2027-01-12', time: '17:00-18:00', place: 'Prague 1',
  price: 'Free', url: 'https://example.com/event', ...changes,
});
const list = (...events) => ({ updated: '2026-12-23', events });
const many = n => list(...Array.from({ length: n }, (_, i) => event({ title: `Event ${i}`, url: `https://example.com/${i}` })));

function fails(data, pattern) {
  const errors = checkEvents(data);
  assert.equal(errors.length, 1, `expected one error, got: ${JSON.stringify(errors)}`);
  assert.match(errors[0], pattern);
}

test('accepts a correct list, an empty list and a deadline', () => {
  assert.deepEqual(checkEvents(list(event())), []);
  assert.deepEqual(checkEvents(list()), []);
  assert.deepEqual(checkEvents(list(event({ time: 'Apply by this date' }))), []);
});

for (const field of FIELDS) {
  test(`rejects an event without "${field}"`, () => {
    const e = event();
    delete e[field];
    fails(list(e), new RegExp(`"${field}" is missing`));
  });
}

test('rejects an extra field in an event', () => fails(list(event({ note: 'x' })), /"note" is not permitted/));
test('rejects an extra field at the top level', () => fails({ ...list(event()), rules: [] }, /"rules" is not permitted/));
test('does not show the value of an extra field', () => {
  assert.doesNotMatch(checkEvents(list(event({ note: 'private words' }))).join(), /private words/);
});

test('rejects a value that is empty or not text', () => {
  fails(list(event({ place: ' ' })), /"place" is empty/);
  fails(list(event({ price: 0 })), /"price" is not text/);
  fails(list(event({ title: null })), /"title" is not text/);
});

test('rejects dates that are not valid', () => {
  for (const date of ['12.1.2027', '2027-1-12', '2027-02-30', '2027-13-01', '2027-01-12T17:00', '2027-01-12\n']) {
    fails(list(event({ date })), /date is not valid/);
  }
  assert.deepEqual(checkEvents(list(event({ date: '2028-02-29' }))), []);
});

test('rejects a wrong or missing "updated" date', () => {
  fails({ ...list(event()), updated: 'today' }, /"updated" date is not valid/);
  fails({ events: [event()] }, /"updated" is missing/);
});

test('rejects a URL that does not start with https://', () => {
  for (const url of ['http://example.com', 'javascript:alert(1)', '//example.com', ' https://example.com', 'example.com']) {
    fails(list(event({ url })), /does not start with https/);
  }
  fails(list(event({ url: 'https://' })), /URL is not valid/);
});

test('rejects the same event two times', () => {
  fails(list(event(), event()), /Event 2: .*two times \(see event 1\)/);
  fails(list(event(), event({ title: 'Other title', url: 'https://example.com/event/' })), /two times/);
  fails(list(event(), event({ title: ' example  EVENT ', url: 'https://example.com/other' })), /two times/);
});

test('accepts the same event on a different date', () => {
  assert.deepEqual(checkEvents(list(event(), event({ date: '2027-01-19' }))), []);
});

test('accepts 200 characters and rejects 201', () => {
  assert.deepEqual(checkEvents(list(event({ title: 'ž'.repeat(200) }))), []);
  fails(list(event({ title: 'ž'.repeat(201) })), /"title" has more than 200/);
  fails(list(event({ url: 'https://example.com/' + 'a'.repeat(200) })), /"url" has more than 200/);
});

test('accepts 60 events and rejects 61', () => {
  assert.deepEqual(checkEvents(many(60)), []);
  fails(many(61), /maximum is 60/);
});

test('rejects data with a wrong structure', () => {
  fails([], /not an object/);
  fails(null, /not an object/);
  fails({ updated: '2026-12-23', events: {} }, /not a list/);
  fails(list('text'), /not an event object/);
});

test('command: the published list passes', () => {
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Check passed/);
});

test('command: the file with an extra field stops with an error', () => {
  const r = run(path('fixtures/extra-field.json'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Event 1: the field "note" is not permitted/);
});

test('command: a missing file and a file that is not JSON stop with an error', () => {
  assert.equal(run(path('fixtures/no-such-file.json')).status, 1);
  assert.equal(run(path('check-events.test.mjs')).status, 1);
});
