import { createHash, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

export function openReviews(filename) {
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      body TEXT NOT NULL,
      created_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
      fingerprint TEXT NOT NULL UNIQUE
    );
    CREATE INDEX IF NOT EXISTS reviews_order ON reviews (status, rating DESC, created_at DESC, id DESC);
  `);
  const insert = db.prepare('INSERT INTO reviews (id, name, rating, body, created_at, fingerprint) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(fingerprint) DO NOTHING');
  const list = db.prepare("SELECT name, rating, body AS text, created_at AS createdAt FROM reviews WHERE status = 'approved' ORDER BY rating DESC, created_at DESC, id DESC LIMIT 50");
  const pending = db.prepare("SELECT id, name, rating, body AS text, created_at AS createdAt FROM reviews WHERE status = 'pending' ORDER BY created_at LIMIT 100");
  const moderate = db.prepare("UPDATE reviews SET status = ? WHERE id = ? AND status = 'pending'");
  return {
    submit(review) {
      const fingerprint = createHash('sha256').update(JSON.stringify([review.name, review.rating, review.text])).digest('hex');
      insert.run(randomUUID(), review.name, review.rating, review.text, new Date().toISOString(), fingerprint);
    },
    list: () => list.all(),
    pending: () => pending.all(),
    moderate: (id, status) => moderate.run(status, id).changes === 1,
    close: () => db.close(),
  };
}

export function normalizeReview(value) {
  if (!value || typeof value !== 'object') return null;
  const { rating } = value;
  const name = typeof value.name === 'string' ? value.name.trim().normalize('NFC') : '';
  const text = typeof value.text === 'string' ? value.text.trim().normalize('NFC') : '';
  if (name.length < 1 || name.length > 60 || text.length < 20 || text.length > 2000 ||
      !Number.isInteger(rating) || rating < 1 || rating > 5) return null;
  return { name, rating, text };
}
