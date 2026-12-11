import test from 'node:test';
import assert from 'node:assert/strict';
import {describeIndex,recordIndex,comparableChange,observedDay} from '../assets/hospitality-history.mjs';
import {readFile} from 'node:fs/promises';
const r=(o={})=>({source:'TopHotels',url:'https://tophotels.ru/hotel/al312833',rating:4,maxRating:5,observedAt:'2026-12-11',...o});
test('index uses canonical sources; cached, stale and undated data flagged',()=>{
 const s={ratings:[r(),r({source:'2ГИС',url:'https://2gis.ru/',rating:5,observedAt:'2026-12-11 (доступная копия)'}),r({source:'Отелло',url:'https://otello.ru/',rating:1})]};
 const x=describeIndex(s,'2026-12-12');assert.equal(x.value,9);assert.equal(x.sourceCount,2);assert.equal(x.attention,true);
 assert.ok(x.sources.some(r=>r.freshness==='cached'));
 assert.ok(describeIndex(s,'2026-12-18').sources.every(r=>r.freshness==='stale'));
 assert.equal(observedDay('2026-02-31'),null);
});
test('repeat reads do not create observations; changes require same sources',()=>{
 const h={version:1,points:[]},s={ratings:[r()]};
 const a=recordIndex(h,s,'2026-12-11');
 assert.equal(a.points.length,1);assert.equal(recordIndex(a,s,'2026-12-12'),a);
 assert.equal(recordIndex(a,{ratings:[r({observedAt:null})]},'2026-12-12'),a);
 const b=recordIndex(a,{ratings:[r({rating:4.5,observedAt:'2026-12-12'})]},'2026-12-12');
 assert.equal(comparableChange(b),1);
 const c=recordIndex(b,{ratings:[r(),r({source:'2ГИС',url:'https://2gis.ru/',rating:5})]},'2026-12-12');
 assert.equal(comparableChange(c),null);
});
test('history contains real initial observation',async()=>{
 const h=JSON.parse(await readFile(new URL('../assets/hospitality-history.json',import.meta.url),'utf8'));
 assert.ok(h.points.length>=1);
 assert.ok(h.points.every(p=>Number.isFinite(p.value)&&p.value>=0&&p.value<=10));
});
