import {createHash} from 'node:crypto';

const root='https://whitelabel.travel.yandex-net.ru/hotels/hotel/';
const source='Яндекс Путешествия';
const publicUrl='https://travel.yandex.ru/hotels/kaliningrad/akademicheskaia/reviews/';

// Official API only. Enable only when the partner agreement permits storing and publishing reviews.
export async function fetchYandexTravel({token,hotelId},fetcher=fetch){
  if(!token||!hotelId)throw Error('Yandex Travel OAuth token and hotel ID required');
  async function get(path,params={}){
    const u=new URL(path,root);
    u.searchParams.set('hotel_id',hotelId);
    for(const [k,v] of Object.entries(params))u.searchParams.set(k,String(v));
    const r=await fetcher(u,{headers:{Authorization:'OAuth '+token,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(30000)});
    if(!r.ok)throw Error('Yandex Travel HTTP '+r.status);
    return r.json();
  }
  const hotel=await get('');
  if(String(hotel.hotel_id)!==String(hotelId)||!/академическ/i.test(hotel.name||'')||!/калининград/i.test([hotel.location?.settlement?.name,hotel.location?.address].join(' ')))throw Error('Hotel identity mismatch');
  const rating=Number(String(hotel.ratings?.rating??'').replace(',','.'));
  if(!Number.isFinite(rating)||rating<1||rating>5)throw Error('Invalid hotel rating');
  const rows=new Map(),tokens=new Set();
  let next='',count=0,expected;
  do{
    const page=await get('reviews/',{page_limit:50,...(next?{page_token:next}:{})});
    if(!Array.isArray(page.reviews)||!Number.isSafeInteger(page.total_review_count)||page.total_review_count<0)throw Error('Invalid review page');
    if(expected===undefined)expected=page.total_review_count;
    if(expected!==page.total_review_count)throw Error('Review count changed during import; retry next run');
    for(const r of page.reviews){
      count++;
      if(!Number.isInteger(r.rating)||r.rating<0||r.rating>5||!Number.isFinite(Date.parse(r.updated_at)))throw Error('Invalid review record');
      if(typeof r.text!=='string')throw Error('Invalid review text');
      if(!r.text.trim())continue;
      const id=createHash('sha256').update(JSON.stringify([r.updated_at,r.rating,r.text])).digest('hex');
      rows.set(id,{id,source,url:publicUrl,name:'Гость',rating:r.rating,maxRating:5,text:r.text,createdAt:r.updated_at,excerpt:false});
    }
    next=page.next_page_token??'';
    if(typeof next!=='string'||(next&&tokens.has(next)))throw Error('Invalid pagination token');
    if(next)tokens.add(next);
    if(tokens.size>10000)throw Error('Pagination safety limit');
  }while(next);
  if(count!==expected)throw Error('Incomplete review history: '+count+'/'+expected);
  return {rating:{source,url:publicUrl,rating,maxRating:5,observedAt:new Date().toISOString().slice(0,10)},reviews:[...rows.values()],total:expected};
}

export function mergeYandexTravel(previous,received){
  if(previous.provider==='travelline')throw Error('Do not mix overlapping TravelLine and direct imports');
  const source=received.rating.source;
  return {...previous,ratings:[...previous.ratings.filter(r=>r.source!==source),received.rating],reviews:[...previous.reviews.filter(r=>r.source!==source),...received.reviews],sourceStatus:{...previous.sourceStatus,[source]:{total:received.total,imported:received.reviews.length,updatedAt:received.rating.observedAt}}};
}
