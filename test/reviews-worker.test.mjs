import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import worker from '../cloudflare/reviews-worker.mjs';

test('edge review API applies origin, moderation, deduplication and rate checks', async t => {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  for(const name of ['0001_reviews.sql','0005_guest_consent.sql'])sqlite.exec(await readFile(new URL('../cloudflare/migrations/'+name, import.meta.url), 'utf8'));
  const origin = 'https://aderpil21-source.github.io';
  const env = {
    REVIEWS_SITE_ORIGIN: origin,
    REVIEWS_ENABLE_SUBMISSIONS: 'false',
    REVIEW_RATE: { limit: async () => ({ success: true }) },
    REVIEWS_DB: { prepare: sql => ({
      all: async () => ({ results: sqlite.prepare(sql).all() }),
      bind: (...params) => ({ run: async () => sqlite.prepare(sql).run(...params), all: async () => ({results:sqlite.prepare(sql).all(...params)}) }),
    }) },
  };
  const url = 'https://worker.example/api/v1/reviews';
  const send = (method = 'GET', body, headers = {}) => worker.fetch(new Request(url, {
    method, body, headers: { Origin: origin, ...headers },
  }), env);
  const payload = JSON.stringify({ name: 'Гость', rating: 5, text: 'Тестовый отзыв, который проходит валидацию.', consent:true, policyVersion:'v1' });
  const headers = { 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.1' };
  assert.equal((await send('GET', undefined, { Origin: 'https://other.example' })).status, 403);
  assert.equal((await send('OPTIONS')).headers.get('Access-Control-Allow-Origin'), origin);
  assert.equal((await send('POST', payload, headers)).status, 503);
  env.REVIEWS_ENABLE_SUBMISSIONS = 'true';
  assert.equal((await send('POST', payload, headers)).status,503);
  assert.equal((await (await send()).json()).acceptsSubmissions,false);
  Object.assign(env,{REVIEWS_GUEST_ENABLED:'true',REVIEWS_GUEST_POLICY_URL:'https://example.com/policy',REVIEWS_GUEST_POLICY_VERSION:'v1'});
  assert.equal((await (await send()).json()).acceptsSubmissions,true);
  assert.equal((await send('POST', JSON.stringify({...JSON.parse(payload),consent:false}), headers)).status,422);
  assert.equal((await send('POST', JSON.stringify({...JSON.parse(payload),policyVersion:'old'}), headers)).status,409);
  assert.equal((await send('POST', payload, headers)).status, 202);
  assert.equal((await send('POST', payload, headers)).status, 202);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM reviews').get().n, 1);
  assert.equal(sqlite.prepare('SELECT guest_consent_version FROM reviews').get().guest_consent_version,'v1');
  assert.deepEqual((await (await send()).json()).reviews, []);
  sqlite.exec("UPDATE reviews SET status = 'approved'");
  assert.equal((await (await send()).json()).reviews[0].rating, 5);
  const insert = sqlite.prepare("INSERT INTO reviews (id,name,rating,body,created_at,fingerprint,status) VALUES (?,?,?,?,?,?,'approved')");
  for (let i=0;i<55;i++) insert.run('page-'+i,'Гость '+i,1,'Тестовый отзыв '+i,'2026-01-01','page-'+i);
  const first = await (await send()).json();
  assert.equal(first.reviews.length,50);
  assert.equal(first.nextOffset,50);
  const second = await (await worker.fetch(new Request(url+'?offset=50',{headers:{Origin:origin}}),env)).json();
  assert.equal(second.reviews.length,6);
  assert.equal(second.nextOffset,null);
  assert.equal(second.reviews[0].rating,1);
  env.REVIEW_RATE.limit = async () => ({ success: false });
  assert.equal((await send('POST', payload, headers)).status, 429);
});


test('legacy and guest endpoints fail closed together and deduplicate on shared consent write path',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());for(const name of ['0001_reviews.sql','0005_guest_consent.sql'])db.exec(await readFile(new URL('../cloudflare/migrations/'+name,import.meta.url),'utf8'));
 const base='https://worker.example',site='https://example.com',env={REVIEWS_SITE_ORIGIN:site, REVIEW_RATE:{limit:async()=>({success:true})},REVIEWS_DB:{prepare:sql=>({bind:(...args)=>({run:async()=>db.prepare(sql).run(...args),all:async()=>({results:db.prepare(sql).all(...args)})})})}};
 const send=(path,payload,origin=path.endsWith('guest-review')?base:site)=>worker.fetch(new Request(base+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify(payload)}),env);
 const routes=['/api/v1/reviews','/api/v1/guest-review'],p={name:'Guest',rating:2,text:'Synthetic feedback only, no guest data.',consent:true,policyVersion:'v1'};
 for(const path of routes)assert.equal((await send(path,p)).status,503);
 Object.assign(env,{REVIEWS_ENABLE_SUBMISSIONS:'true',REVIEWS_GUEST_ENABLED:'true',REVIEWS_GUEST_POLICY_URL:'http://example.com/policy',REVIEWS_GUEST_POLICY_VERSION:'v1'});
 for(const path of routes)assert.equal((await send(path,p)).status,503);
 env.REVIEWS_GUEST_POLICY_URL='https://example.com/policy';
 for(const path of routes){assert.equal((await send(path,{...p,consent:undefined})).status,422);assert.equal((await send(path,{...p,policyVersion:'stale'})).status,409);assert.equal((await send(path,p,'https://evil.example')).status,403)}
 assert.equal(db.prepare('SELECT count(*) n FROM reviews').get().n,0);
 for(const path of routes)assert.equal((await send(path,p)).status,202);
 const row=db.prepare('SELECT status,guest_consent_version,guest_consent_at FROM reviews').get();assert.equal(row.status,'pending');assert.equal(row.guest_consent_version,'v1');assert.ok(Number.isFinite(Date.parse(row.guest_consent_at)));assert.equal(db.prepare('SELECT count(*) n FROM reviews').get().n,1);
 env.REVIEW_RATE.limit=async()=>({success:false});for(const path of routes)assert.equal((await send(path,p)).status,429);
});

