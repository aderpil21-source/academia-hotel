import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import {checkBaseline} from '../scripts/d1-baseline.mjs';
test('compatible existing D1 table is preserved, incompatible schemas fail closed',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const sql=await readFile(new URL('../cloudflare/migrations/0001_reviews.sql',import.meta.url),'utf8');
 const schema=()=>db.prepare("SELECT type,name,sql FROM sqlite_master WHERE name IN ('reviews','reviews_public_order')").all();
 assert.equal(checkBaseline(schema(),[],sql),'new_database');
 db.exec(sql.replaceAll(' IF NOT EXISTS',''));
 db.exec("INSERT INTO reviews(id,name,rating,body,created_at,fingerprint) VALUES('existing','Guest',2,'Existing review','2026-01-01','existing')");
 assert.equal(checkBaseline(schema(),[],sql),'compatible_existing_table');
 db.exec(sql);
 assert.equal(db.prepare('SELECT count(*) AS n FROM reviews').get().n,1);
 db.exec('ALTER TABLE reviews ADD COLUMN unexpected TEXT');
 assert.throws(()=>checkBaseline(schema(),[],sql),/differs from baseline/);
 assert.equal(checkBaseline(schema(),['0001_reviews.sql'],sql),'already_migrated');
});
