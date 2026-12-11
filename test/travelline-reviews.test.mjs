import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchTravelLine} from '../scripts/travelline-reviews.mjs';
test('TravelLine imports all pages and keeps every rating and full text',async()=>{
  const mock=async (url,options)=>{
    const u=new URL(url);
    if(u.pathname==='/auth/token') return Response.json({access_token:'test',expires_in:900});
    assert.equal(options.headers.Authorization,'Bearer test');
    if(u.pathname.endsWith('/sources')) return Response.json({sources:[{id:'16',code:'Yandex'},{id:'12',code:'Google'}]});
    if(u.pathname.endsWith('/stats')) return Response.json({averageRating:5,reviewsCount:3});
    assert.equal(u.searchParams.get('maxPageSize'),'100');
    const review=(id,rating,sourceId)=>({id,rating,sourceId,publishDate:'2026-01-01T00:00:00',authorName:'Test',originalText:'Complete test review '+id});
    return Response.json(u.searchParams.has('pageToken')?{reviews:[review('c',0,'12')],hasNextPage:false}:{reviews:[review('a',10,'16'),review('b',5,'12')],hasNextPage:true,nextPageToken:'next'});
  };
  const result=await fetchTravelLine({clientId:'test',clientSecret:'test',propertyId:'42'},mock);
  assert.deepEqual(result.reviews.map(r=>r.rating),[10,5,0]);
  assert.equal(result.reviews[2].source,'Google');
  assert.equal(result.reviews[0].text,'Complete test review a');
  assert.equal(result.stats.reviewsCount,3);
  assert.equal(result.reviews[0].excerpt,false);
});
