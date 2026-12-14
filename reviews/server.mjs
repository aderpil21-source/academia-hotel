import { createServer } from 'node:http';
import {randomUUID} from 'node:crypto';
import { openReviews, normalizeReview } from './store.mjs';

const store = openReviews(process.env.REVIEWS_DB ?? './reviews.sqlite');
const maxSize = 12_288;
const clients = new Map();
const windowMs = 60_000;
let stopping = false;
const cleanup = setInterval(() => {
  const now = Date.now();
  for (const [address, entry] of clients) if (now >= entry.until) clients.delete(address);
}, windowMs);
cleanup.unref();

function allowSubmission(address) {
  const now = Date.now();
  let entry = clients.get(address);
  if (!entry || now >= entry.until) {
    if (!entry && clients.size >= 10_000) return false;
    entry = {count: 0, until: now + windowMs};
    clients.set(address, entry);
  }
  entry.count += 1;
  return entry.count <= 3;
}

function send(res, status, data, headers = {}) {
  res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers});
  res.end(JSON.stringify(data));
}

const server = createServer({requestTimeout: 10_000, headersTimeout: 5000, maxHeaderSize: 8192}, async (req, res) => {
  const requestId = randomUUID();
  const started = performance.now();
  res.setHeader('X-Request-ID', requestId);
  res.on('finish', () => console.log(JSON.stringify({event: 'request', requestId,
    method: req.method, status: res.statusCode, durationMs: Math.round(performance.now() - started)})));
  if (stopping) return send(res, 503, {error: 'shutting_down'}, {'Retry-After': '5'});
  if (req.url === '/healthz') {
    if (!['GET', 'HEAD'].includes(req.method)) return send(res, 405, {error: 'method_not_allowed'}, {Allow: 'GET, HEAD'});
    return send(res, 200, {status: 'ok'});
  }
  if (req.url?.split('?')[0] !== '/api/v1/reviews') return send(res, 404, {error: 'not_found'});
  try {
    if (req.method === 'GET') {
      const offset = Number(new URL(req.url,'http://localhost').searchParams.get('offset') ?? 0);
      if (!Number.isSafeInteger(offset) || offset < 0) return send(res,400,{error:'invalid_offset'});
      const rows = store.list(offset);
      return send(res,200,{reviews:rows.slice(0,50),nextOffset:rows.length > 50 ? offset+50 : null});
    }
    if (req.method !== 'POST') return send(res, 405, {error: 'method_not_allowed'}, {Allow: 'GET, POST'});
    const origin = req.headers.origin;
    const expectedOrigin = process.env.REVIEWS_SITE_ORIGIN ?? 'http://' + req.headers.host;
    if (origin && origin !== expectedOrigin) return send(res, 403, {error: 'origin'});
    if (req.headers['sec-fetch-site'] === 'cross-site') return send(res, 403, {error: 'origin'});
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') return send(res, 415, {error: 'content_type'});
    if (Number(req.headers['content-length']) > maxSize) return send(res, 413, {error: 'size'}, {Connection: 'close'});
    if (!allowSubmission(req.socket.remoteAddress)) return send(res, 429, {error: 'rate_limited'}, {'Retry-After': '60'});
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
    console.error(JSON.stringify({event: 'request_error', requestId, code: error.code ?? error.name}));
    if (!res.headersSent) return send(res, 500, {error: 'server_error'});
    res.destroy();
  }
});

server.listen(Number(process.env.REVIEWS_PORT ?? 8090), process.env.REVIEWS_HOST ?? '127.0.0.1', () => {
  console.log('Reviews listening on port ' + server.address().port);
});
server.keepAliveTimeout = 5000;
server.maxRequestsPerSocket = 100;
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => {
    stopping = true;
    clearInterval(cleanup);
    const deadline = setTimeout(() => server.closeAllConnections(), 5000);
    deadline.unref();
    server.close(() => {
      clearTimeout(deadline);
      store.close();
    });
    server.closeIdleConnections();
  });
}
