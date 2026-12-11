import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import {normalizeImport,prepareImport,saveImport,listPublishedImports} from '../cloudflare/review-import.mjs';
import {parseCSV,parseJSON} from '../cloudflare/import-parser.mjs';
const record=(o={})=>({source:'TopHotels',url:'https://tophotels.ru/review/1',name:'Test guest',rating:'2,5',maxRating:'5',createdAt:'2026-01-01',text:'Test review',...o});
test('CSV supports quoted separators, multiline text, and comma decimal',async()=>{
  const rows=parseCSV('source;url;name;rating;maxRating;createdAt;text\r\nTopHotels;https://tophotels.ru/review/1;Guest;2,5;5;2026-01-01;"Line; one\nLine ""two"""');
  assert.equal(rows[0].text,'Line; one\nLine "two"');
  assert.equal((await normalizeImport(rows[0])).rating,2.5);
  assert.throws(()=>parseCSV('source;bad\nX;Y'));
  assert.deepEqual(parseJSON('{"reviews":[{"rating":1}]}'),[{rating:1}]);
});
test('normalization rejects bad source, date and unknown sensitive columns',async()=>{
  await assert.rejects(normalizeImport(record({url:'https://example.com'})));
  await assert.rejects(normalizeImport(record({createdAt:'2026-02-31'})));
  await assert.rejects(normalizeImport(record({email:'guest@example.com'})));
  assert.equal((await normalizeImport(record({rating:'0',ratingOnly:true,text:''}))).rating,0);
});
test('preview never writes; private imports stay private; duplicates are skipped',async t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  db.exec(await readFile(new URL('../cloudflare/migrations/0003_review_import.sql',import.meta.url),'utf8'));
  const api={prepare:sql=>({bind:(...args)=>({first:async()=>db.prepare(sql).get(...args),all:async()=>({results:db.prepare(sql).all(...args)}),run:()=>db.prepare(sql).run(...args)})}),batch:async statements=>{db.exec('BEGIN');try{const out=statements.map(s=>({meta:s.run()}));db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}}};
  const a=record(),b=record({id:'another',rating:1,text:'Low score'});
  assert.equal((await prepareImport(api,[a,a])).duplicates,1);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM imported_reviews').get().n,0);
  assert.equal((await saveImport(api,[a],false)).inserted,1);
  assert.equal((await listPublishedImports(api,0)).reviews.length,0);
  assert.equal((await saveImport(api,[a,b],true)).inserted,1);
  assert.equal((await listPublishedImports(api,0)).reviews[0].rating,1);
  assert.equal((await saveImport(api,[record({id:'bad',rating:99})],true)).inserted,0);
});
