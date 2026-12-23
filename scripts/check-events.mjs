// Checks the event list before it goes on the website.
// Use: node scripts/check-events.mjs [file]     (default file: site/events.json)
// Exit code 0: the list is correct. Exit code 1: the list has one or more errors.

import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isDate } from '../site/logic.js';

export const FIELDS = ['title', 'date', 'time', 'place', 'price', 'url'];
export const MAX_EVENTS = 60;
export const MAX_LENGTH = 200;

const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const same = text => text.trim().replace(/\s+/g, ' ').toLowerCase();

// Error texts name fields, but they never show values: the logs are public.
// JSON.stringify also keeps a strange field name on one line.
function checkKeys(object, allowed, where, errors) {
  for (const key of allowed) {
    if (!Object.hasOwn(object, key)) errors.push(`${where}: the field "${key}" is missing`);
  }
  for (const key of Object.keys(object)) {
    if (!allowed.includes(key)) errors.push(`${where}: the field ${JSON.stringify(key)} is not permitted`);
  }
}

function checkEvent(event, where, errors) {
  if (!isObject(event)) {
    errors.push(`${where}: this is not an event object`);
    return;
  }
  checkKeys(event, FIELDS, where, errors);
  for (const key of FIELDS) {
    if (!Object.hasOwn(event, key)) continue;
    const value = event[key];
    if (typeof value !== 'string') errors.push(`${where}: the field "${key}" is not text`);
    else if (!value.trim()) errors.push(`${where}: the field "${key}" is empty`);
    else if ([...value].length > MAX_LENGTH) errors.push(`${where}: the field "${key}" has more than ${MAX_LENGTH} characters`);
    else if (key === 'date' && !isDate(value)) errors.push(`${where}: the date is not valid (use YYYY-MM-DD)`);
    else if (key === 'url' && !value.startsWith('https://')) errors.push(`${where}: the URL does not start with https://`);
    else if (key === 'url' && !URL.canParse(value)) errors.push(`${where}: the URL is not valid`);
  }
}

// Returns a list of error texts. An empty list means that the data is correct.
export function checkEvents(data) {
  if (!isObject(data)) return ['File: the top level is not an object'];
  const errors = [];
  checkKeys(data, ['updated', 'events'], 'File', errors);
  if (Object.hasOwn(data, 'updated') && !isDate(data.updated)) {
    errors.push('File: the "updated" date is not valid (use YYYY-MM-DD)');
  }
  if (!Array.isArray(data.events)) {
    if (Object.hasOwn(data, 'events')) errors.push('File: "events" is not a list');
    return errors;
  }
  if (data.events.length > MAX_EVENTS) {
    errors.push(`File: the list has ${data.events.length} events, but the maximum is ${MAX_EVENTS}`);
  }

  const seen = new Map();
  data.events.forEach((event, index) => {
    const where = `Event ${index + 1}`;
    checkEvent(event, where, errors);
    if (!isObject(event)) return;

    // The same event: an equal date, and an equal URL or an equal title.
    let first;
    for (const key of ['url', 'title']) {
      if (typeof event[key] !== 'string' || typeof event.date !== 'string') continue;
      const value = key === 'url' ? event.url.trim().replace(/\/+$/, '') : same(event.title);
      const id = JSON.stringify([key, event.date, value]);
      if (seen.has(id)) first ??= seen.get(id);
      else seen.set(id, index + 1);
    }
    if (first) errors.push(`${where}: this event is in the list two times (see event ${first})`);
  });
  return errors;
}

function main() {
  const file = process.argv[2] ?? fileURLToPath(new URL('../site/events.json', import.meta.url));
  let data;
  try {
    data = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    const reason = error instanceof SyntaxError ? 'it is not valid JSON' : error.code;
    console.error(`Check failed. The script cannot read the file: ${reason}`);
    process.exitCode = 1;
    return;
  }
  const errors = checkEvents(data);
  if (errors.length) {
    console.error(`Check failed. Errors: ${errors.length}`);
    for (const e of errors) console.error(`- ${e}`);
    process.exitCode = 1;
    return;
  }
  console.log(`Check passed. Events: ${data.events.length}`);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main();
