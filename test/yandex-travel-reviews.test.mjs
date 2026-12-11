import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchYandexTravel,mergeYandexTravel} from '../scripts/yandex-travel-reviews.mjs';

const config={token:'fixture',hotelId:'42'};
const review=(rating,text)=>({rating,text,updated_at:'2026-01-01T00:00:00Z'});
function mock(incomplete=false){
  return async (u,opts)=>{
    assert.equal(opts.headers.Authorization,'OAuth fixture');
    assert.equal(u.searchParams.get('hotel_id'),'42');
    if(u.pathname.endsWith('/hotel/'))return Response.json({hotel_id:'42',name:'Академическая',location:{settlement:{name:'Калининград'}},ratings:{rating:'4.5'}});
    assert.equal(u.searchParams.get('page_limit'),'50');
    return Response.json(u.searchParams.has('page_token')?{total_review_count:3,reviews:[review(1,'Низкая оценка'),review(0,'Нулевая оценка')]}:{total_review_count:3,reviews:[review(5,'Полный текст')],...(incomplete?{}:{next_page_token:'next'})});
  };
}
test('direct API imports all pages and all ratings without fabricating author names',async()=>{
  const result=await fetchYandexTravel(config,mock());
  assert.deepEqual(result.reviews.map(r=>r.rating),[5,1,0]);
  assert.equal(result.reviews[0].name,'Гость');
  assert.equal(result.reviews[0].excerpt,false);
  assert.equal(result.rating.rating,4.5);
  const merged=mergeYandexTravel({ratings:[{source:'Островок'}],reviews:[{source:'Островок'}]},result);
  assert.equal(merged.ratings.length,2);
  assert.equal(merged.reviews.length,4);
});
test('incomplete page sequence is rejected',async()=>{
  await assert.rejects(fetchYandexTravel(config,mock(true)),/Incomplete/);
});
