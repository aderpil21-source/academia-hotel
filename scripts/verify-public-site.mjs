import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

export async function verifyPublicSite(base = 'https://ranepa-hotel.ru/', request = fetch) {
  const origin = new URL(base);
  assert.equal(origin.protocol, 'https:', 'Public monitoring requires HTTPS');
  const paths = ['index.html', 'about.html', 'rooms.html', 'booking.html', 'single-room.html', 'double-room.html', 'comfort-room.html', 'services.html', 'offers.html', 'guests.html', 'news.html', 'contacts.html', 'gallery.html', 'feedback.html', 'feedback-qr.html', 'editor.html', 'robots.txt', 'sitemap.xml', 'assets/published-reviews.json'];
  const failures = [];
  for (const path of paths) {
    try {
      const response = await request(new URL(path, origin), {signal: AbortSignal.timeout(10000), redirect: 'error'});
      assert.equal(response.status, 200, 'HTTP ' + response.status);
      const body = await response.text();
      assert.ok(body.length > 10, 'Empty response');
      if (path.endsWith('.html')) {
        assert.match(response.headers.get('content-type') ?? '', /text\/html/i, 'Incorrect HTML MIME');
        assert.match(body, /<title>[^<]+<\/title>/i, 'Missing page title');
        assert.doesNotMatch(body, /<title>[^<]*(?:404|not found)/i, 'Disguised error page');
      }
      if (path === 'news.html') {
        for(const [,article] of [...body.matchAll(/href="(news-[a-z0-9-]+\.html)"/g)].slice(0,3)) paths.push(article)
      }
      if (path === 'sitemap.xml') assert.match(body, /<urlset\b/, 'Invalid sitemap');
      if (path.endsWith('.json')) {
        const snapshot = JSON.parse(body);
        assert.ok(Array.isArray(snapshot.own) && Array.isArray(snapshot.external), 'Invalid review snapshot');
      }
    } catch (error) { failures.push(path + ': ' + error.message); }
  }
  assert.equal(failures.length, 0, failures.join('\n'));
  return paths.length;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log('Verified HTTPS and public resources: ' + await verifyPublicSite());
}
