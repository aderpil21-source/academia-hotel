import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeReviews} from '../cloudflare/reputation-analytics.mjs';
import {readFile} from 'node:fs/promises';
const r=(o={})=>({id:'a',source:'TopHotels',url:'https://tophotels.ru/review/1',name:'Guest',rating:5,maxRating:5,text:'Чистота и удобная кровать',createdAt:'2026-01-02',...o});
test('analytics distinguishes platform score from partial review sample, preserves all ratings',()=>{
 const snapshot={reviews:[r(),r({id:'b',rating:2,text:'Холодно и грязно',createdAt:'2026-02-01'}),r({id:'c',rating:0,ratingOnly:true,text:undefined})],ratings:[r({rating:4.5})],sourceStatus:{TopHotels:{reportedCount:10}}};
 const a=analyzeReviews(snapshot,[{id:'d',rating:4,text:'Персонал вежливый',createdAt:'2026-02-01'}],[r()]);
 assert.equal(a.count,4);
 assert.equal(a.low,2);
 assert.equal(a.average,5.5);
 assert.equal(a.index.value,9);
 assert.equal(a.partial,true);
 assert.deepEqual(a.distribution.map(x=>x.count),[1,0,1,0,1,1]);
 assert.equal(a.monthly.length,2);
 assert.equal(a.sources.find(x=>x.source==='TopHotels').reportedCount,10);
 assert.equal(a.topics.find(x=>x.name==='Чистота и уборка').count,2);
 assert.equal(a.textCount,3);
});
test('empty sample has no fabricated score; truncation marked',()=>{
 const a=analyzeReviews({},[],[],{truncated:true,partial:true});
 assert.equal(a.average,null);assert.equal(a.index,null);assert.equal(a.truncated,true);assert.equal(a.count,0);
});
test('actual snapshot reports known catalog coverage',async()=>{
 const snapshot=JSON.parse(await readFile(new URL('../assets/review-snapshot.json',import.meta.url),'utf8'));
 const a=analyzeReviews(snapshot);
 assert.ok(a.count>0);
 assert.ok(a.index.value>=0&&a.index.value<=10);
 assert.equal(a.count,a.distribution.reduce((s,x)=>s+x.count,0));
});
