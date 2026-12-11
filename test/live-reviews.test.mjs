import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewEndpoint,fetchPublishedReviews,LIVE_ENDPOINT,fetchStaticReviews} from '../assets/live-reviews.mjs';
import {selectReviews} from '../assets/review-catalog.mjs';
const own={name:'Test guest',rating:1,text:'Test low rating',createdAt:'2026-12-11'};
const external={source:'TopHotels',url:'https://tophotels.ru/review/1',name:'Test guest',rating:2,maxRating:5,text:'Test imported review',createdAt:'2026-12-11'};
test('Pages uses Worker; local deployment keeps same-origin API',()=>{
 assert.equal(reviewEndpoint('https://aderpil21-source.github.io/academia-hotel/about.html').href,LIVE_ENDPOINT);
 assert.equal(reviewEndpoint('http://127.0.0.1:8080/about.html').href,'http://127.0.0.1:8080/api/v1/reviews');
});
test('loads both review streams across pages, low ratings retained',async()=>{
 const seen=[];
 const r=await fetchPublishedReviews(LIVE_ENDPOINT,async(url,opts)=>{
  seen.push(url.searchParams.get('offset'));assert.equal(opts.credentials,'omit');
  return Response.json(seen.length===1?{reviews:[own],externalReviews:[external,{...external,url:'https://example.com'}],nextOffset:50,acceptsSubmissions:false}:{reviews:[],externalReviews:[{...external,id:'two',rating:5}],nextOffset:null,acceptsSubmissions:false});
 });
 assert.deepEqual(seen,['0','50']);assert.equal(r.own.length,1);assert.equal(r.external.length,2);assert.equal(r.incomplete,false);
 assert.equal(selectReviews([...r.own,...r.external]).at(-1).rating,1);
});
test('failed or malformed pagination retains valid earlier pages and indicates incomplete',async()=>{
 let i=0;
 const r=await fetchPublishedReviews(LIVE_ENDPOINT,async()=>++i===1?Response.json({reviews:[own],nextOffset:50}):new Response('',{status:503}));
 assert.equal(r.incomplete,true);assert.equal(r.own.length,1);
 const empty=await fetchPublishedReviews(LIVE_ENDPOINT,async()=>new Response('',{status:503}));
 assert.equal(empty.incomplete,true);assert.deepEqual(empty.own,[]);
});
test('normalized timestamps remove duplicates from live and archive feeds',()=>{
 assert.equal(selectReviews([external,{...external,id:'hashed-import-id',createdAt:'2026-12-11T00:00:00.000Z'}]).length,1);
});

test('Russian static hosting uses same-origin published reviews and no submissions',async()=>{
 const data=await fetchStaticReviews('https://ranepa-hotel.ru/about.html',async(url,opts)=>{
  assert.equal(url.href,'https://ranepa-hotel.ru/assets/published-reviews.json');
  assert.equal(opts.credentials,'omit');
  return Response.json({own:[own],external:[external,{...external,url:'https://example.com'}],generatedAt:new Date().toISOString(),incomplete:false,acceptsSubmissions:true});
 });
 assert.equal(data.own.length,1);assert.equal(data.external.length,1);assert.equal(data.incomplete,false);assert.equal(data.acceptsSubmissions,false);
});
test('static snapshot failure keeps archive available and submissions off',async()=>{
 const data=await fetchStaticReviews('https://ranepa-hotel.ru/',async()=>new Response('',{status:404}));
 assert.deepEqual(data,{own:[],external:[],incomplete:true,acceptsSubmissions:false});
});
