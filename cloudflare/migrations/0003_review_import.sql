CREATE TABLE review_import_batches (
  id TEXT PRIMARY KEY,
  requested_count INTEGER NOT NULL,
  mode TEXT NOT NULL CHECK(mode IN ('private','publish')),
  created_at TEXT NOT NULL
);
CREATE TABLE imported_reviews (
  id TEXT PRIMARY KEY,
  fingerprint TEXT NOT NULL UNIQUE,
  source TEXT NOT NULL,
  url TEXT NOT NULL,
  name TEXT NOT NULL,
  rating REAL NOT NULL,
  max_rating INTEGER NOT NULL CHECK(max_rating IN (5,10)),
  created_at TEXT NOT NULL,
  body TEXT NOT NULL,
  summary INTEGER NOT NULL CHECK(summary IN (0,1)),
  rating_only INTEGER NOT NULL CHECK(rating_only IN (0,1)),
  status TEXT NOT NULL CHECK(status IN ('private','approved')),
  batch_id TEXT NOT NULL,
  CHECK(rating >= 0 AND rating <= max_rating)
);
CREATE INDEX imported_review_order ON imported_reviews(status,created_at DESC,id DESC);
