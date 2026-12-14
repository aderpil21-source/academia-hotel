import assert from 'node:assert/strict';

const origin = process.env.SITE_TEST_ORIGIN;
assert.ok(origin, 'Set SITE_TEST_ORIGIN to the test container URL');

async function request(path, options) {
  return fetch(new URL(path, origin), { signal: AbortSignal.timeout(5000), ...options });
}

const health = await request('/healthz');
assert.equal(health.status, 200);
assert.equal(health.headers.get('cache-control'), 'no-store');
assert.equal((await health.text()).trim(), 'ok');

const home = await request('/');
assert.equal(home.status, 200);
assert.match(home.headers.get('content-type'), /^text\/html/);
assert.equal(home.headers.get('cache-control'), 'no-cache');
assert.equal(home.headers.get('x-frame-options'), 'DENY');
assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
assert.match(home.headers.get('content-security-policy'), /frame-ancestors 'none'/);
assert.match(home.headers.get('x-request-id'), /^[a-f0-9]{32}$/);
assert.match(await home.text(), /assets\/site\.js/);

const asset = await request('/assets/booking-dates.mjs');
assert.equal(asset.status, 200);
assert.match(asset.headers.get('content-type'), /javascript/);
assert.match(asset.headers.get('cache-control'), /max-age=3600/);
const etag = asset.headers.get('etag');
assert.ok(etag);
assert.equal((await request('/assets/booking-dates.mjs', { headers: { 'If-None-Match': etag } })).status, 304);
assert.equal((await request('/assets/missing.webp')).status, 404);
assert.equal((await request('/package-lock.json')).status, 404);
assert.equal((await request('/', { method: 'POST' })).status, 405);
assert.equal((await request('/', { method: 'HEAD' })).status, 200);

for (const path of ["/index.html","/rooms.html","/services.html","/offers.html","/guests.html","/news.html","/about.html","/contacts.html","/booking.html","/single-room.html","/double-room.html","/comfort-room.html"]) {
  assert.equal((await request(path)).status, 200, path);
}

for (const [path, mime] of [['/robots.txt', /text\/plain/], ['/sitemap.xml', /xml/], ['/yandex-cards/01-standard-27.png', /image\/png/]]) {
  const response = await request(path);
  assert.equal(response.status, 200, path);
  assert.match(response.headers.get('content-type'), mime, path);
}
