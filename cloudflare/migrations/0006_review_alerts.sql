CREATE TABLE review_alerts (
 id TEXT PRIMARY KEY, source TEXT NOT NULL, rating5 REAL NOT NULL CHECK(rating5 >= 0 AND rating5 < 4),
 review_date TEXT NOT NULL, detected_at TEXT NOT NULL, read_at TEXT,
 origin TEXT NOT NULL CHECK(origin IN ('site','import','snapshot')), source_url TEXT
);
CREATE INDEX review_alert_order ON review_alerts(read_at,detected_at DESC,id);
CREATE TABLE review_alert_state (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TRIGGER review_alert_site AFTER INSERT ON reviews WHEN NEW.rating<4
BEGIN
 INSERT INTO review_alerts(id,source,rating5,review_date,detected_at,origin)
 VALUES('site:'||NEW.id,'Сайт гостиницы',NEW.rating,NEW.created_at,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'site')
 ON CONFLICT(id) DO NOTHING;
END;
CREATE TRIGGER review_alert_import AFTER INSERT ON imported_reviews
WHEN NEW.status='approved' AND NEW.rating*5.0/NEW.max_rating<4
BEGIN
 INSERT INTO review_alerts(id,source,rating5,review_date,detected_at,origin,source_url)
 VALUES('external:'||NEW.fingerprint,NEW.source,NEW.rating*5.0/NEW.max_rating,NEW.created_at,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'import',NEW.url)
 ON CONFLICT(id) DO NOTHING;
END;
CREATE TRIGGER review_alert_import_publish AFTER UPDATE OF status ON imported_reviews
WHEN OLD.status<>'approved' AND NEW.status='approved' AND NEW.rating*5.0/NEW.max_rating<4
BEGIN
 INSERT INTO review_alerts(id,source,rating5,review_date,detected_at,origin,source_url)
 VALUES('external:'||NEW.fingerprint,NEW.source,NEW.rating*5.0/NEW.max_rating,NEW.created_at,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'import',NEW.url)
 ON CONFLICT(id) DO NOTHING;
END;
INSERT OR IGNORE INTO review_alerts(id,source,rating5,review_date,detected_at,read_at,origin)
 SELECT 'site:'||id,'Сайт гостиницы',rating,created_at,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now'),'site' FROM reviews WHERE rating<4;
INSERT OR IGNORE INTO review_alerts(id,source,rating5,review_date,detected_at,read_at,origin,source_url)
 SELECT 'external:'||fingerprint,source,rating*5.0/max_rating,created_at,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now'),'import',url FROM imported_reviews WHERE status='approved' AND rating*5.0/max_rating<4;
