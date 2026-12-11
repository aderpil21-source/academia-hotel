import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import worker from '../cloudflare/reviews-worker.mjs';

test('edge review API applies origin, moderation, deduplication and rate checks', async t => {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  sqlite.exec(await readFile(new URL('../cloudflare/migrations/0001_reviews.sql', import.meta.url), 'utf8'));
  const origin = 'https://aderpil21-source.github.io';
  const env = {
    REVIEWS_SITE_ORIGIN: origin,
    REVIEWS_ENABLE_SUBMISSIONS: 'false',
    REVIEW_RATE: { limit: async () => ({ success: true }) },
    REVIEWS_DB: { prepare: sql => ({
      all: async () => ({ results: sqlite.prepare(sql).all() }),
      bind: (...params) => ({ run: async () => sqlite.prepare(sql).run(...params) }),
    }) },
  };
  const url = 'https://worker.example/api/v1/reviews';
  const send = (method = 'GET', body, headers = {}) => worker.fetch(new Request(url, {
    method, body, headers: { Origin: origin, ...headers },
  }), env);
  const payload = JSON.stringify({ name: 'Гость', rating: 5, text: 'Тестовый отзыв, который проходит валидацию.' });
  const headers = { 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.1' };
  assert.equal((await send('GET', undefined, { Origin: 'https://other.example' })).status, 403);
  assert.equal((await send('OPTIONS')).headers.get('Access-Control-Allow-Origin'), origin);
  assert.equal((await send('POST', payload, headers)).status, 503);
  env.REVIEWS_ENABLE_SUBMISSIONS = 'true';
  assert.equal((await send('POST', payload, headers)).status, 202);
  assert.equal((await send('POST', payload, headers)).status, 202);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM reviews').get().n, 1);
  assert.deepEqual((await (await send()).json()).reviews, []);
  sqlite.exec("UPDATE reviews SET status = 'approved'");
  assert.equal((await (await send()).json()).reviews[0].rating, 5);
  env.REVIEW_RATE.limit = async () => ({ success: false });
  assert.equal((await send('POST', payload, headers)).status, 429);
});
