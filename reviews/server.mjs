import { createServer } from 'node:http';
import { openReviews, normalizeReview } from './store.mjs';

const store = openReviews(process.env.REVIEWS_DB ?? './reviews.sqlite');
const maxSize = 12_288;

function send(res, status, data, headers = {}) {
  res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers});
  res.end(JSON.stringify(data));
}

const server = createServer({requestTimeout: 10_000, headersTimeout: 5000}, async (req, res) => {
  if (req.url?.split('?')[0] !== '/api/v1/reviews') return send(res, 404, {error: 'not_found'});
  try {
    if (req.method === 'GET') {
      const offset = Number(new URL(req.url,'http://localhost').searchParams.get('offset') ?? 0);
      if (!Number.isSafeInteger(offset) || offset < 0) return send(res,400,{error:'invalid_offset'});
      const rows = store.list(offset);
      return send(res,200,{reviews:rows.slice(0,50),nextOffset:rows.length > 50 ? offset+50 : null});
    }
    if (req.method !== 'POST') return send(res, 405, {error: 'method_not_allowed'}, {Allow: 'GET, POST'});
    if (req.headers['sec-fetch-site'] === 'cross-site') return send(res, 403, {error: 'origin'});
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') return send(res, 415, {error: 'content_type'});
    if (Number(req.headers['content-length']) > maxSize) return send(res, 413, {error: 'size'}, {Connection: 'close'});
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > maxSize) return send(res, 413, {error: 'size'}, {Connection: 'close'});
      chunks.push(chunk);
    }
    let body;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      return send(res, 400, {error: 'invalid_json'});
    }
    const review = normalizeReview(body);
    if (!review) return send(res, 422, {error: 'invalid_review'});
    store.submit(review);
    return send(res, 202, {status: 'pending'});
  } catch (error) {
    console.error('Review request failed', error.code ?? error.name);
    if (!res.headersSent) return send(res, 500, {error: 'server_error'});
    res.destroy();
  }
});

server.listen(Number(process.env.REVIEWS_PORT ?? 8090), process.env.REVIEWS_HOST ?? '127.0.0.1', () => {
  console.log('Reviews listening on port ' + server.address().port);
});
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => server.close(() => store.close()));
}
