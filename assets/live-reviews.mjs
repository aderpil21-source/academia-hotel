import {safeSource,validReview} from './review-catalog.mjs';
export const SITE_ORIGIN='https://aderpil21-source.github.io';
export const LIVE_ENDPOINT='https://academia-hotel-reviews.aderpil21.workers.dev/api/v1/reviews';
export function reviewEndpoint(base){
 const u=new URL(base);
 return u.origin===SITE_ORIGIN&&u.pathname.startsWith('/academia-hotel/')?new URL(LIVE_ENDPOINT):new URL('api/v1/reviews',u);
}
export async function fetchPublishedReviews(endpoint,fetcher=fetch){
 const own=[],external=[];
 let offset=0,incomplete=false;
 try{
  for(let page=0;page<250;page++){
   const url=new URL(endpoint);url.searchParams.set('offset',String(offset));
   const response=await fetcher(url,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(5000)});
   if(!response.ok)throw Error('reviews_unavailable');
   const data=await response.json();
   if(!Array.isArray(data.reviews)||data.reviews.length>50||
      (data.externalReviews!==undefined&&(!Array.isArray(data.externalReviews)||data.externalReviews.length>50)))throw Error('invalid_response');
   own.push(...data.reviews.filter(r=>r&&!r.source&&validReview(r)));
   external.push(...(data.externalReviews??[]).filter(r=>r&&safeSource(r)&&validReview(r)));
   if(data.nextOffset==null)return {own,external,incomplete:false,acceptsSubmissions:data.acceptsSubmissions===true};
   if(!Number.isSafeInteger(data.nextOffset)||data.nextOffset!==offset+50)throw Error('invalid_pagination');
   offset=data.nextOffset;
  }
  incomplete=true;
 }catch{incomplete=true;}
 return {own,external,incomplete,acceptsSubmissions:false};
}

export async function fetchStaticReviews(base,fetcher=fetch){
 try{
  const res=await fetcher(new URL('assets/published-reviews.json',base),{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(5000)});
  if(!res.ok)throw Error('snapshot unavailable');
  const data=await res.json();
  if(!Array.isArray(data.own)||!Array.isArray(data.external)||data.own.length+data.external.length>25000)throw Error('invalid snapshot');
  const fresh=Number.isFinite(Date.parse(data.generatedAt))&&Date.now()-Date.parse(data.generatedAt)<48*60*60*1000;
  return {own:data.own.filter(r=>r&&!r.source&&validReview(r)),external:data.external.filter(r=>r&&safeSource(r)&&validReview(r)),incomplete:data.incomplete!==false||!fresh,acceptsSubmissions:false};
 }catch{return {own:[],external:[],incomplete:true,acceptsSubmissions:false};}
}
