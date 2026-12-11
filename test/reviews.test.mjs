import test from 'node:test';
import assert from 'node:assert/strict';
import { openReviews, normalizeReview } from '../reviews/store.mjs';

test('reviews are moderated, deduplicated and ranked by rating', () => {
  const store = openReviews(':memory:');
  try {
    const review = {name: 'Гость', rating: 3, text: 'Достаточно длинный отзыв для теста.'};
    store.submit(review);
    store.submit({...review, rating: 5});
    store.submit(review);
    assert.equal(store.pending().length, 2);
    assert.deepEqual(store.list(), []);
    for (const row of store.pending()) assert.ok(store.moderate(row.id, 'approved'));
    assert.deepEqual(store.list().map(item => item.rating), [5, 3]);
  } finally {
    store.close();
  }
});

test('review validation enforces bounds and strips outer whitespace', () => {
  assert.equal(normalizeReview({name: 'Гость', text: 'Коротко', rating: 5}), null);
  assert.equal(normalizeReview({name: 'Гость', text: 'Достаточно длинный отзыв для теста.', rating: 6}), null);
  assert.equal(normalizeReview({name: ' Гость ', text: ' Достаточно длинный отзыв для теста. ', rating: 1}).name, 'Гость');
});

test('HTTP API keeps new reviews private until approved', async t => {
  const { spawn } = await import('node:child_process');
  const { mkdtemp, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { once } = await import('node:events');
  const dir = await mkdtemp(join(tmpdir(), 'hotel-reviews-'));
  const db = join(dir, 'reviews.sqlite');
  const proc = spawn(process.execPath, [(await import('node:url')).fileURLToPath(new URL('../reviews/server.mjs', import.meta.url))], {
    env: {...process.env, REVIEWS_DB: db, REVIEWS_PORT: '0', REVIEWS_HOST: '127.0.0.1'},
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const closed = once(proc, 'close');
  t.after(async () => {
    proc.kill();
    await closed;
    await rm(dir, {recursive:true, force:true});
  });
  const [output] = await Promise.race([
    once(proc.stdout, 'data', {signal: AbortSignal.timeout(5000)}),
    closed.then(() => { throw new Error('Reviews server exited during startup'); }),
  ]);
  const port = output.toString().match(/port (\d+)/)?.[1];
  assert.ok(port);
  const url = 'http://127.0.0.1:' + port + '/api/v1/reviews';
  const response = await fetch(url, {method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({name: 'Проверка', rating: 4, text: 'Достаточно длинный отзыв для проверки API.'})});
  assert.equal(response.status, 202);
  assert.deepEqual((await (await fetch(url)).json()).reviews, []);
  const store = openReviews(db);
  try {
    const [review] = store.pending();
    assert.ok(store.moderate(review.id, 'approved'));
  } finally {
    store.close();
  }
  assert.equal((await (await fetch(url)).json()).reviews[0].rating, 4);
});

test('legacy records survive migration and verified backup restore', async t => {
  const { mkdtemp, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { DatabaseSync } = await import('node:sqlite');
  const { copyVerifiedDatabase } = await import('../reviews/backup.mjs');
  const dir = await mkdtemp(join(tmpdir(), 'hotel-bkp-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  const source = join(dir, 'live.sqlite');
  const snapshot = join(dir, 'snapshot.sqlite');
  const restored = join(dir, 'restored.sqlite');
  const existing = new DatabaseSync(source);
  existing.exec(`CREATE TABLE reviews (id TEXT PRIMARY KEY, name TEXT NOT NULL,
    rating INTEGER NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', fingerprint TEXT NOT NULL UNIQUE);
    INSERT INTO reviews VALUES ('legacy','Гость',5,'Ранее сохранённый отзыв.',
      '2026-12-10T10:00:00.000Z','pending','fingerprint');`);
  existing.close();
  const migrated = openReviews(source);
  assert.ok(migrated.moderate('legacy', 'approved', 'staff-test'));
  assert.equal(migrated.list()[0].name, 'Гость');
  const proof = await copyVerifiedDatabase(source, snapshot);
  assert.deepEqual(proof, {schemaVersion: 2, reviews: 1, moderationEvents: 1});
  await assert.rejects(copyVerifiedDatabase(source, snapshot), {code: 'EEXIST'});
  assert.deepEqual(await copyVerifiedDatabase(snapshot, restored), proof);
  migrated.close();
  const replica = openReviews(restored);
  try {
    assert.equal(replica.list()[0].rating, 5);
    assert.equal(replica.moderate('legacy', 'rejected'), false);
  } finally {
    replica.close();
  }
});
