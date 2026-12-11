// Public Reviews API: https://www.travelline.ru/dev-portal/docs/api/
const base = 'https://partner.tlintegration.com/api/reputation-public-reviews/v1/';
const known = {
  yandex: ['Яндекс Карты','https://yandex.com/maps/org/akademicheskaya/1815054122/reviews/'],
  yandexmaps: ['Яндекс Карты','https://yandex.com/maps/org/akademicheskaya/1815054122/reviews/'],
  yandextravel: ['Яндекс Путешествия','https://travel.yandex.ru/hotels/kaliningrad/akademicheskaia/reviews/'],
  ostrovok: ['Островок','https://ostrovok.ru/hotel/russia/kaliningrad/mid6684148/gostinitsa_akademicheskaia/'],
  ostrovokru: ['Островок','https://ostrovok.ru/hotel/russia/kaliningrad/mid6684148/gostinitsa_akademicheskaia/'],
  tophotels: ['TopHotels','https://tophotels.ru/hotel/al312833/reviews?type=0'],
  '101hotels': ['101Hotels','https://101hotels.com/opinions/hotel/kaliningrad/gostinitsa_akademicheskaya_2.html'],
  '101hotelscom': ['101Hotels','https://101hotels.com/opinions/hotel/kaliningrad/gostinitsa_akademicheskaya_2.html'],
};
export async function fetchTravelLine({clientId,clientSecret,propertyId}, fetcher=fetch) {
  if (!clientId || !clientSecret || !propertyId) throw Error('TravelLine requires client ID, secret and property ID');
  let token, expiresAt=0;
  async function authorize() {
    const res=await fetcher('https://partner.tlintegration.com/auth/token',{
      method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({grant_type:'client_credentials',client_id:clientId,client_secret:clientSecret}),
      redirect:'error',signal:AbortSignal.timeout(30000)
    });
    if(!res.ok) throw Error('TravelLine authentication failed: '+res.status);
    const data=await res.json();
    if(typeof data.access_token!=='string'||!data.access_token) throw Error('Missing access token');
    token=data.access_token;expiresAt=Date.now()+Math.min(Number(data.expires_in)||900,900)*1000-30000;
  }
  async function get(path,params={}) {
    const url=new URL(path,base);
    for(const [k,v] of Object.entries(params)) url.searchParams.set(k,String(v));
    if(Date.now()>=expiresAt) await authorize();
    for(let attempt=0;attempt<2;attempt++) {
      const res=await fetcher(url,{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(30000)});
      if(res.ok) return res.json();
      if(res.status===401&&attempt===0){await authorize();continue;}
      throw Error('TravelLine request failed: '+res.status);
    }
    throw Error('TravelLine request failed');
  }
  const property='properties/'+encodeURIComponent(propertyId)+'/reviews';
  const [sourceData,stats]=await Promise.all([get('sources'),get(property+'/stats')]);
  if(!Array.isArray(sourceData.sources)||!Number.isFinite(stats.averageRating)||stats.averageRating<0||stats.averageRating>10||!Number.isSafeInteger(stats.reviewsCount)||stats.reviewsCount<0) throw Error('Invalid TravelLine sources or statistics');
  const sources=new Map(sourceData.sources.map(s=>[String(s.id),String(s.code)]));
  const reviews=new Map(), seenTokens=new Set();
  let pageToken;
  for(;;){
    const page=await get(property,{maxPageSize:100,sortBy:'date',sortOrder:'desc',...(pageToken?{pageToken}:{})});
    if(!Array.isArray(page.reviews)) throw Error('Invalid TravelLine review page');
    for(const r of page.reviews){
      if(typeof r.id!=='string'||!r.id||!Number.isFinite(r.rating)||r.rating<0||r.rating>10||!Number.isFinite(Date.parse(r.publishDate))) throw Error('Invalid TravelLine review');
      if(typeof r.originalText!=='string'||!r.originalText.trim()) continue; // score-only entries are included in API statistics
      const code=sources.get(String(r.sourceId));
      if(!code) throw Error('Unknown TravelLine review source');
      const [source,url]=known[code.toLowerCase().replace(/[^a-z0-9]/g,'')]||[code,null];
      reviews.set(r.id,{id:r.id,provider:'travelline',source,...(url?{url}:{}),name:typeof r.authorName==='string'&&r.authorName.trim()?r.authorName:'Гость',rating:r.rating,maxRating:10,text:r.originalText,createdAt:r.publishDate,excerpt:false});
    }
    if(!page.hasNextPage) break;
    if(typeof page.nextPageToken!=='string'||!page.nextPageToken||seenTokens.has(page.nextPageToken)) throw Error('Invalid TravelLine pagination');
    pageToken=page.nextPageToken;seenTokens.add(pageToken);
  }
  return {provider:'travelline',ratings:[],stats:{averageRating:stats.averageRating,reviewsCount:stats.reviewsCount,observedAt:new Date().toISOString().slice(0,10),sourceCount:new Set([...reviews.values()].map(r=>r.source)).size},reviews:[...reviews.values()]};
}
