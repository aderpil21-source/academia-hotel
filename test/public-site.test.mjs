import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyPublicSite} from '../scripts/verify-public-site.mjs';
const request = async url => /studio|editor/.test(url.pathname)?new Response(null,{status:404}):new Response(url.pathname.endsWith('.json') ? '{"own":[],"external":[]}' : url.pathname.endsWith('.xml') ? '<urlset></urlset>' : '<html><title>Гостиница</title></html>', {headers: {'content-type': 'text/html'}});
test('monitor validates every public route over HTTPS', async () => {
  assert.equal(await verifyPublicSite(undefined, request), 19);
  await assert.rejects(verifyPublicSite('http://ranepa-hotel.ru/', request), /HTTPS/);
});
test('monitor rejects HTTP errors and disguised error pages', async () => {
  await assert.rejects(verifyPublicSite(undefined, async () => new Response('unavailable', {status: 503})), /503/);
  await assert.rejects(verifyPublicSite(undefined, async () => new Response('<title>404 not found</title>', {headers: {'content-type':'text/html'}})), /Disguised error/);
});
