import { open, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync, backup } from 'node:sqlite';

export function verifySnapshot(filename) {
  const db = new DatabaseSync(filename, {readOnly: true});
  try {
    const checks = db.prepare('PRAGMA integrity_check').all();
    if (checks.length !== 1 || Object.values(checks[0])[0] !== 'ok') throw new Error('SQLite integrity check failed');
    if (db.prepare('PRAGMA foreign_key_check').all().length) throw new Error('SQLite foreign key check failed');
    const { user_version: schemaVersion } = db.prepare('PRAGMA user_version').get();
    const { count } = db.prepare('SELECT COUNT(*) AS count FROM reviews').get();
    const { count: moderationEvents } = db.prepare('SELECT COUNT(*) AS count FROM review_moderation_events').get();
    return { schemaVersion, reviews: count, moderationEvents };
  } finally {
    db.close();
  }
}

export async function copyVerifiedDatabase(source, destination) {
  const db = new DatabaseSync(source, {readOnly: true});
  let reserved = false;
  try {
    const handle = await open(destination, 'wx', 0o600);
    reserved = true;
    await handle.close();
    await backup(db, destination);
    return verifySnapshot(destination);
  } catch (error) {
    if (reserved) await rm(destination, {force: true});
    throw error;
  } finally {
    db.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [action, first, second] = process.argv.slice(2);
  if (action === 'verify' && first && !second) console.log(JSON.stringify(verifySnapshot(first)));
  else if (['backup','restore'].includes(action) && first && second) console.log(JSON.stringify(await copyVerifiedDatabase(first, second)));
  else {
    console.error('Usage: backup.mjs backup DB NEW_FILE | verify FILE | restore FILE NEW_DB');
    process.exitCode = 2;
  }
}
