const migrations = [
  `CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      body TEXT NOT NULL,
      created_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
      fingerprint TEXT NOT NULL UNIQUE
    );
    CREATE INDEX IF NOT EXISTS reviews_order ON reviews (status, rating DESC, created_at DESC, id DESC);`,
  `CREATE TABLE review_moderation_events (
      id INTEGER PRIMARY KEY,
      review_id TEXT NOT NULL REFERENCES reviews(id),
      event TEXT NOT NULL CHECK (event IN ('approved', 'rejected')),
      actor TEXT NOT NULL,
      occurred_at TEXT NOT NULL
    );
    CREATE INDEX review_moderation_by_review ON review_moderation_events (review_id, id);`,
];

export function migrateReviews(db) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const { user_version: version } = db.prepare('PRAGMA user_version').get();
    if (version > migrations.length) throw new Error('Unsupported review database version');
    for (let index = version; index < migrations.length; index++) {
      db.exec(migrations[index]);
      db.exec('PRAGMA user_version = ' + (index + 1));
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
