import {syncSnapshotAlerts} from './review-alerts.mjs';
import {handleGuestFeedback,guestReviewConfiguration,submitGuestReview} from './guest-feedback.mjs';
import {listPublishedImports} from './review-import.mjs';
import {handleAdmin} from './admin.mjs';

const path = '/api/v1/reviews';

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
        return response(200, { reviews: results.slice(0,50), externalReviews:imports.reviews, nextOffset: results.length > 50 || imports.hasNext ? offset + 50 : null, acceptsSubmissions: guestReviewConfiguration(env)!==null }, origin);
      }
      if (request.method !== 'POST') return response(405, { error: 'method_not_allowed' }, origin, { Allow: 'GET, POST, OPTIONS' });
      if (!origin) return response(403, { error: 'origin' });
      const result=await submitGuestReview(request,env,env.REVIEWS_SITE_ORIGIN);
      const body=await result.json();
      // Preserve the published legacy CORS contract and familiar error labels.
      const legacyError={disabled:'submissions_disabled',address:'client_address',body:'invalid_json',json:'invalid_json',review:'invalid_review'};
      if(body.error&&legacyError[body.error])body.error=legacyError[body.error];
      return response(result.status,body,origin,result.status===429?{'Retry-After':'60'}:{});
    } catch (error) {
      console.error('Reviews Worker failed', error.name);
      return response(503, { error: 'temporarily_unavailable' }, origin);
    }
  },
};

