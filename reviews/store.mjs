import { createHash, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { migrateReviews } from './migrations.mjs';

export function openReviews(filename) {
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;');
  const journal = process.env.REVIEWS_JOURNAL ?? 'WAL';
  if (!['WAL', 'DELETE'].includes(journal)) throw new Error('Invalid review journal mode');
  db.exec('PRAGMA journal_mode = ' + journal);
  migrateReviews(db);
  const insert = db.prepare('INSERT INTO reviews (id, name, rating, body, created_at, fingerprint) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(fingerprint) DO NOTHING');
  const list = db.prepare("SELECT name, rating, body AS text, created_at AS createdAt FROM reviews WHERE status = 'approved' ORDER BY rating DESC, created_at DESC, id DESC LIMIT 50");
  const pending = db.prepare("SELECT id, name, rating, body AS text, created_at AS createdAt FROM reviews WHERE status = 'pending' ORDER BY created_at LIMIT 100");
  const moderate = db.prepare("UPDATE reviews SET status = ? WHERE id = ? AND status = 'pending'");
  const audit = db.prepare('INSERT INTO review_moderation_events (review_id, event, actor, occurred_at) VALUES (?, ?, ?, ?)');
  return {
    submit(review) {
      const fingerprint = createHash('sha256').update(JSON.stringify([review.name, review.rating, review.text])).digest('hex');
      insert.run(randomUUID(), review.name, review.rating, review.text, new Date().toISOString(), fingerprint);
    },
    list: () => list.all(),
    pending: () => pending.all(),
    moderate(id, status, actor = 'server-operator') {
      db.exec('BEGIN IMMEDIATE');
      try {
        const changed = moderate.run(status, id).changes === 1;
        if (changed) audit.run(id, status, actor, new Date().toISOString());
        db.exec('COMMIT');
        return changed;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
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
