import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {safeSource,selectReviews,calculateIndex,mergePublicFeed} from '../assets/review-catalog.mjs';
const record=(overrides={})=>({id:'r1',name:'Гость',source:'TopHotels',url:'https://tophotels.ru/review/1',rating:5,maxRating:5,text:'Test content',createdAt:'2026-01-01',...overrides});
test('all ratings retained, ranked and deduplicated; full text wins',()=>{
  const result=selectReviews([record({summary:true}),record({text:'Full content'}),record({id:'r2',rating:1}),record({id:'r3',rating:0,ratingOnly:true,text:undefined}),record({id:'r4',rating:10,maxRating:10,createdAt:'2026-02-01'}),record({id:'r5',rating:null}),record({id:'r6',url:'https://ostrovok.ru'})]);
  assert.deepEqual(result.map(r=>r.id),['r4','r1','r2','r3']);
  assert.equal(result[1].text,'Full content');
});
test('source links must match the specific platform',()=>{
  assert.equal(safeSource(record({url:'https://ostrovok.ru'})),null);
  assert.equal(safeSource(record({url:'https://fake.tophotels.ru/'})),null);
  assert.ok(safeSource(record()));
});
test('index uses canonical sources once, including low ratings',()=>{
  const result=calculateIndex([record({rating:1}),record({source:'Яндекс Карты',url:'https://yandex.ru/maps/',rating:4}),record({source:'Яндекс Путешествия',url:'https://travel.yandex.ru/',rating:5}),record({source:'2ГИС',url:'https://2gis.ru/',rating:3}),record({source:'Отелло',url:'https://otello.ru/',rating:5})]);
  assert.deepEqual(result,{value:16/3,sourceCount:3});
});
test('merge preserves coverage metadata and approved full reviews',()=>{
  const previous={ratings:[record()],reviews:[record()],sourceStatus:{TopHotels:{coverage:'partial'}}};
  const merged=mergePublicFeed(previous,{ratings:[],reviews:[record({summary:true,text:'Summary'})]});
  assert.equal(merged.reviews[0].text,'Test content');
  assert.deepEqual(merged.sourceStatus,previous.sourceStatus);
  assert.throws(()=>mergePublicFeed(previous,{ratings:[],reviews:[record({rating:null})]}));
});
test('real repository snapshot validates without losing records',async()=>{
  const s=JSON.parse(await readFile(new URL('../assets/review-snapshot.json',import.meta.url),'utf8'));
  assert.ok(s.reviews.length>0);
  assert.equal(selectReviews(s.reviews).length,s.reviews.length);
  assert.ok(calculateIndex(s.ratings));
});
