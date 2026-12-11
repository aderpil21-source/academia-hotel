ALTER TABLE reviews ADD COLUMN moderated_by TEXT;
ALTER TABLE reviews ADD COLUMN moderation_reason TEXT;
CREATE TABLE admin_review_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  review_id TEXT NOT NULL REFERENCES reviews(id),
  old_status TEXT NOT NULL,
  new_status TEXT NOT NULL,
  reason TEXT NOT NULL,
  actor TEXT NOT NULL,
  occurred_at TEXT NOT NULL
);
CREATE TRIGGER review_admin_audit AFTER UPDATE OF status ON reviews
WHEN OLD.status <> NEW.status AND NEW.moderated_by IS NOT NULL AND NEW.moderation_reason IS NOT NULL
BEGIN
  INSERT INTO admin_review_audit(review_id,old_status,new_status,reason,actor,occurred_at)
  VALUES(NEW.id,OLD.status,NEW.status,NEW.moderation_reason,NEW.moderated_by,strftime('%Y-%m-%dT%H:%M:%fZ','now'));
END;
