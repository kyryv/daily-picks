import {
  DEADLINE, FILTERS, byMonth, formatDate, inFilter, inSearch, isDate, isOld,
  pragueToday, safeUrl, upcoming,
} from './logic.js';

const $ = id => document.getElementById(id);
let data = null;
let filter = 'all';

// The data comes from other websites. Every value goes in as text, never as HTML.
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (typeof text === 'string') node.textContent = text;
  return node;
}

function button(text, onClick) {
  const node = el('button', '', text);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

function ticket(event) {
  const deadline = event.time === DEADLINE;
  const card = el('article', deadline ? 'ticket deadline' : 'ticket');

  const stub = el('time', 'stub');
  stub.dateTime = event.date;
  stub.append(
    el('span', '', deadline ? 'Apply by' : 'Event'), ' ',
    el('b', '', formatDate(event.date, { day: 'numeric' })), ' ',
    el('span', 'mon', formatDate(event.date, { month: 'short' })), ' ',
    el('span', '', formatDate(event.date, { weekday: 'long' })),
  );

  const body = el('div', 'body');
  const facts = el('ul', 'facts');
  for (const value of [event.time, event.place, event.price]) {
    if (typeof value === 'string' && value) facts.append(el('li', '', value));
  }
  body.append(el('h3', '', event.title), facts);

  const url = safeUrl(event.url);
  if (url) {
    const link = el('a', '', 'Open the source page');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', `Open the source page: ${event.title} (new tab)`);
    body.append(link);
  }

  card.append(stub, body);
  return card;
}

function message(title, text, action) {
  const panel = el('div', 'panel');
  panel.append(el('h2', '', title), el('p', '', text));
  if (action) panel.append(action);
  return panel;
}

function draw() {
  const today = pragueToday();
  const events = upcoming(data.events, today);
  const found = events.filter(e => inSearch(e, $('search').value));
  const shown = found.filter(e => inFilter(e, filter, today));

  $('updated').textContent = isDate(data.updated)
    ? `Last update: ${formatDate(data.updated, { day: 'numeric', month: 'long', year: 'numeric' })}`
    : 'Last update: not known';
  $('old').hidden = !isOld(data.updated, today);

  $('controls').hidden = !events.length;
  for (const b of $('filters').children) {
    const n = found.filter(e => inFilter(e, b.dataset.filter, today)).length;
    b.textContent = `${b.dataset.label} (${n})`;
    b.setAttribute('aria-pressed', String(b.dataset.filter === filter));
  }

  if (!events.length) {
    $('count').textContent = '';
    $('list').replaceChildren(message('No events now', 'The list has no events for today or later. Come back tomorrow.'));
    return;
  }
  $('count').textContent = shown.length === 1 ? '1 event' : `${shown.length} events`;
  if (!shown.length) {
    const all = button('Show all events', () => {
      $('search').value = '';
      filter = 'all';
      draw();
      $('filters').firstElementChild.focus();
    });
    $('list').replaceChildren(message('No events found', 'Your search and filter do not match an event.', all));
    return;
  }

  $('list').replaceChildren(...byMonth(shown).map(([month, list]) => {
    const section = el('section', 'month');
    const heading = el('h2', '', formatDate(`${month}-01`, { month: 'long', year: 'numeric' }));
    heading.id = `m-${month}`;
    section.setAttribute('aria-labelledby', heading.id);
    const tickets = el('div', 'tickets');
    tickets.append(...list.map(ticket));
    section.append(heading, tickets);
    return section;
  }));
}

async function load() {
  $('count').textContent = 'The list loads.';
  $('list').replaceChildren();
  try {
    const response = await fetch('events.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`events.json: HTTP ${response.status}`);
    const json = await response.json();
    if (!Array.isArray(json?.events)) throw new Error('events.json has no list of events');
    data = json;
  } catch (error) {
    console.error(error);
    $('count').textContent = '';
    const again = button('Try again', async () => {
      await load();
      ($('list').querySelector('button') ?? $('search')).focus();
    });
    const panel = message('The list did not load', 'Check your internet connection. Then try again.', again);
    panel.setAttribute('role', 'alert');
    $('list').replaceChildren(panel);
    return;
  }
  draw();
}

for (const [key, label] of FILTERS) {
  const b = button(label, () => { filter = key; draw(); });
  b.dataset.filter = key;
  b.dataset.label = label;
  $('filters').append(b);
}
$('search').addEventListener('input', draw);

// A page that stays open overnight must hide the events of yesterday.
let drawnFor = pragueToday();
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !data || drawnFor === pragueToday()) return;
  drawnFor = pragueToday();
  load();
});

load();
