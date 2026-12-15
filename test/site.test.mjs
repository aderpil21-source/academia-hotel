import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { test } from 'node:test';
import { hotelDate, nextDate } from '../assets/booking-dates.mjs';

test('booking opens on the hotel’s local date', () => {
  assert.equal(hotelDate(new Date('2026-12-31T22:00:00Z')), '2027-01-01');
});

test('checkout rolls over months, leap days and years', () => {
  assert.equal(nextDate('2028-02-28'), '2028-02-29');
  assert.equal(nextDate('2028-02-29'), '2028-03-01');
  assert.equal(nextDate('2026-12-31'), '2027-01-01');
});

test('HTML uses local assets and an external module', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(Buffer.byteLength(html) < 120_000);
  assert.match(html, /script-src 'self'/);
  assert.match(html, /<script type="module" src="assets\/site\.js(?:\?[^"]*)?"><\/script>/);
  assert.doesNotMatch(html, /data:image|<script\s*>|\son\w+=/i);
  for (const [, path] of html.matchAll(/(?:src|href)="(assets\/[^"]+)"/g)) {
    await access(new URL('../' + path.split('?')[0], import.meta.url));
  }
});

test('room cards, detail pages and concierge agree on minimum areas', async () => {
  const areas = ['от 18 м²', 'от 24 м²', 'от 28 м²'];
  for (const [file, expected] of [
    ['index.html', areas], ['rooms.html', areas], ['assets/site.js', areas],
    ['single-room.html', [areas[0]]], ['double-room.html', [areas[1]]],
    ['comfort-room.html', [areas[2]]]
  ]) {
    const source = await readFile(new URL('../' + file, import.meta.url), 'utf8');
    assert.deepEqual(source.match(/(?:от )?\d+ м²/g), expected, file);
  }
});

test('guest navigation stays on the hotel site', async () => {
  for (const page of ["about.html","booking.html","comfort-room.html","contacts.html","double-room.html","gallery.html","guests.html","index.html","news.html","offers.html","rooms.html","services.html","single-room.html"]) {
    const html = await readFile(new URL('../' + page, import.meta.url), 'utf8');
    assert.match(html.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/)?.[0] || '', /href="news.html"/, page);
    assert.ok(html.includes('href="booking.html#booking-terms"'), page);
    assert.doesNotMatch(html, /href="https?:\/\/zfhotel\.ru\//, page);
    if (['index.html','rooms.html'].includes(page)) {
      for (const id of ['single','double','comfort']) {
        assert.ok(html.includes('<a class="roompic" href="' + id + '-room.html"'), page);
      }
    }
  }
});
