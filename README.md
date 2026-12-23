# Daily picks

A small website that shows events in Prague for students and founders. It only shows data: it has no sign-in, no database, no forms and no tracking. It uses plain HTML, CSS and JavaScript, without a build step.

## How the data gets there

1. An AI agent finds events and writes them to `site/events.json` each day.
2. The agent pushes the change to `main`.
3. GitHub Actions runs the tests and the check script.
4. If all checks pass, GitHub Pages gets the folder `site`. If a check fails, the website does not change.

This repository is public, so run the check script **before** each push. A failed check stops the deployment, but the data in the push is already public in the repository.

`site/events.json` has two fields: `updated` (the date of the last update) and `events` (a maximum of 60). Each event has exactly these six fields, and each value is text with a maximum of 200 characters:

| Field | Example |
|---|---|
| `title` | `Coffee with American English` |
| `date` | `2027-01-12` |
| `time` | `17:00-18:00`, or `Apply by this date` for an application deadline |
| `place` | `American Center, Prague 1` |
| `price` | `Free` (the filter "Free" finds each price that starts with this word) |
| `url` | An address that starts with `https://` |

The same event must not be in the list two times. Two events are the same if they have the same date, and the same URL or title.

## How to run the tests

You need Node.js 26. There are no packages to install.

```bash
node --test
```

```bash
node scripts/check-events.mjs
```

This file has an extra field, so the check must fail:

```bash
node scripts/check-events.mjs tests/fixtures/extra-field.json
```

## How to see the website on your computer

```bash
python3 -m http.server 8000 --directory site
```

Then open `http://localhost:8000`.

## Font

Sofia Sans, with the SIL Open Font License 1.1. The license text is in `site/fonts/OFL.txt`.
