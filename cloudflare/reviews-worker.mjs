import {syncSnapshotAlerts} from './review-alerts.mjs';
import {handleGuestFeedback} from './guest-feedback.mjs';
import {listPublishedImports} from './review-import.mjs';
import {handleAdmin} from './admin.mjs';
import { normalizeReview } from '../reviews/validation.mjs';

const path = '/api/v1/reviews';
const maxSize = 12_288;

function response(status, body, origin, headers = {}) {
  const result = new Headers({
    'Cache-Control': 'no-store',
    Vary: 'Origin',
    ...headers,
  });
  if (origin) result.set('Access-Control-Allow-Origin', origin);
  if (body !== null) result.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(body === null ? null : JSON.stringify(body), { status, headers: result });
}

async function reviewFromBody(request) {
  const reader = request.body?.getReader();
  if (!reader) return { error: 'invalid_json', status: 400 };
  const bytes = new Uint8Array(maxSize);
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (size + value.length > maxSize) {
        await reader.cancel();
        return { error: 'size', status: 413 };
      }
      bytes.set(value, size);
      size += value.length;
    }
  } finally {
    reader.releaseLock();
  }
  try {
    const review = normalizeReview(JSON.parse(new TextDecoder().decode(bytes.subarray(0, size))));
    return review ? { review } : { error: 'invalid_review', status: 422 };
  } catch {
    return { error: 'invalid_json', status: 400 };
  }
}

export default {
  async scheduled(controller,env,ctx){ctx.waitUntil(syncSnapshotAlerts(env));},
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/feedback' || url.pathname.startsWith('/feedback/') || url.pathname === '/api/v1/guest-review') return handleGuestFeedback(request,env);
    if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) return handleAdmin(request,env);
    if (url.pathname === '/healthz' && request.method === 'GET') return response(200, { status: 'ok' });
    if (url.pathname !== path) return response(404, { error: 'not_found' });

    const origin = request.headers.get('Origin');
    if (origin && origin !== env.REVIEWS_SITE_ORIGIN) return response(403, { error: 'origin' });
    if (request.method === 'OPTIONS') {
      if (!origin) return response(403, { error: 'origin' });
      return response(204, null, origin, {
        'Access-Control-Allow-Methods': 'GET, POST',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '600',
      });
    }

    try {
      if (request.method === 'GET') {
        const offset = Number(url.searchParams.get('offset') ?? 0);
        if (!Number.isSafeInteger(offset) || offset < 0) return response(400,{error:'invalid_offset'},origin);
        const { results } = await env.REVIEWS_DB.prepare(
          "SELECT name, rating, body AS text, created_at AS createdAt FROM reviews WHERE status = 'approved' ORDER BY rating DESC, created_at DESC, id DESC LIMIT 51 OFFSET ?"
        ).bind(offset).all();
        // Separate external import table; never expose private rows.
        let imports={reviews:[],hasNext:false};
        try{imports=await listPublishedImports(env.REVIEWS_DB,offset);}catch(error){
          // Backward compatibility only before the migration is applied.
          if(!/no such table.*imported_reviews/i.test(String(error.message)))throw error;
        }
        return response(200, { reviews: results.slice(0,50), externalReviews:imports.reviews, nextOffset: results.length > 50 || imports.hasNext ? offset + 50 : null, acceptsSubmissions: env.REVIEWS_ENABLE_SUBMISSIONS === 'true' }, origin);
      }
      if (request.method !== 'POST') return response(405, { error: 'method_not_allowed' }, origin, { Allow: 'GET, POST, OPTIONS' });
      if (!origin) return response(403, { error: 'origin' });
      if (env.REVIEWS_ENABLE_SUBMISSIONS !== 'true') return response(503, { error: 'submissions_disabled' }, origin);
      if (request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/json') return response(415, { error: 'content_type' }, origin);
      const address = request.headers.get('CF-Connecting-IP');
      if (!address) return response(403, { error: 'client_address' }, origin);
      if (!(await env.REVIEW_RATE.limit({ key: 'review:' + address })).success) return response(429, { error: 'rate_limited' }, origin, { 'Retry-After': '60' });
      if (Number(request.headers.get('Content-Length')) > maxSize) return response(413, { error: 'size' }, origin);
      const parsed = await reviewFromBody(request);
      if (!parsed.review) return response(parsed.status, { error: parsed.error }, origin);
      const { name, rating, text } = parsed.review;
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([name, rating, text])));
      const fingerprint = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
      await env.REVIEWS_DB.prepare(
        'INSERT INTO reviews (id, name, rating, body, created_at, fingerprint) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(fingerprint) DO NOTHING'
      ).bind(crypto.randomUUID(), name, rating, text, new Date().toISOString(), fingerprint).run();
      return response(202, { status: 'pending' }, origin);
    } catch (error) {
      console.error('Reviews Worker failed', error.name);
      return response(503, { error: 'temporarily_unavailable' }, origin);
    }
  },
};
