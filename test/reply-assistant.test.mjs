import test from 'node:test';
import assert from 'node:assert/strict';
import {detectTopics,normalizeBrief,draftReply} from '../cloudflare/reply-core.mjs';
import {generateReply} from '../cloudflare/reply-ai.mjs';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
const brief={rating:2,topicIds:['cleanliness','equipment'],tone:'formal'};
test('local reply acknowledges low ratings, no invented remediation',()=>{
 assert.deepEqual(detectTopics('Грязно, не работает интернет'),['cleanliness','equipment']);
 assert.match(draftReply(brief),/Сожалеем/);
 assert.doesNotMatch(draftReply(brief),/уже исправили|компенсац/);
 assert.throws(()=>normalizeBrief({...brief,name:'private'}));
 assert.throws(()=>normalizeBrief({...brief,topicIds:['__proto__']}));
 assert.match(draftReply({...brief,rating:5}),/высокую оценку/);
});
test('AI is off by default and only receives allowlisted structured fields; quota enforced',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(await readFile(new URL('../cloudflare/migrations/0004_reply_quota.sql',import.meta.url),'utf8'));
 let calls=0;
 const env={AI:{run:async(model,params)=>{calls++;assert.ok(model.includes('llama'));assert.deepEqual(Object.keys(JSON.parse(params.messages[1].content)),['rating','scale','topics','tone']);return {response:'Черновик ответа.'};}},REVIEWS_DB:{prepare:sql=>({bind:(...args)=>({run:async()=>({meta:{changes:Number(db.prepare(sql).run(...args).changes)}})})})}};
 assert.equal((await generateReply(env,brief)).mode,'template');
 assert.equal(calls,0);
 env.REVIEW_AI_ENABLED='true';
 for(let i=0;i<20;i++)assert.equal((await generateReply(env,brief)).mode,'ai');
 assert.equal((await generateReply(env,brief)).reason,'daily_limit');
 assert.equal(calls,20);
});
