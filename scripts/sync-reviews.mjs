import { readFile, writeFile } from 'node:fs/promises';
import { fetchYandexTravel, mergeYandexTravel } from './yandex-travel-reviews.mjs';
import { fetchTravelLine } from './travelline-reviews.mjs';
const credentials={clientId:process.env.TL_CLIENT_ID,clientSecret:process.env.TL_CLIENT_SECRET,propertyId:process.env.TL_PROPERTY_ID};
if (Object.values(credentials).some(Boolean)) {
  const snapshot=await fetchTravelLine(credentials);
  await writeFile(new URL('../assets/review-snapshot.json',import.meta.url),JSON.stringify(snapshot,null,2)+'\n');
  console.log('TravelLine: '+snapshot.reviews.length+' text reviews, '+snapshot.stats.reviewsCount+' ratings in statistics');
  process.exit(0);
}
const yandex={token:process.env.YANDEX_TRAVEL_OAUTH,hotelId:process.env.YANDEX_TRAVEL_HOTEL_ID};
if (Object.values(yandex).some(Boolean)) {
  if(process.env.YANDEX_TRAVEL_PUBLISH_AUTHORIZED!=='true') throw Error('Confirm rights to store and publish API content before enabling');
  const file=new URL('../assets/review-snapshot.json',import.meta.url);
  const previous=JSON.parse(await readFile(file,'utf8'));
  const received=await fetchYandexTravel(yandex);
  await writeFile(file,JSON.stringify(mergeYandexTravel(previous,received),null,2)+'\n');
  console.log('Yandex Travel imported '+received.reviews.length+' text reviews of '+received.total+' records');
  process.exit(0);
}
const url = process.env.REVIEW_FEED_URL;
if (!url) { console.log('::warning::REVIEW_FEED_URL is not configured; no external reviews were synchronized.'); process.exit(0); }
if (new URL(url).protocol !== 'https:') throw Error('HTTPS required');
const token = process.env.REVIEW_FEED_TOKEN;
const res = await fetch(url,{headers: token ? {Authorization:'Bearer '+token}: {},redirect:'error',signal:AbortSignal.timeout(30000)});
if (!res.ok) throw Error('Feed unavailable: '+res.status);
const feed = await res.json();
const hosts = {'Яндекс Карты':['yandex.ru','yandex.com'],'Яндекс Путешествия':['travel.yandex.ru'],'Островок':['ostrovok.ru'],'TopHotels':['tophotels.ru'],'101Hotels':['101hotels.com']};
function valid(r) {
  try { const u = new URL(r.url); return u.protocol === 'https:' && hosts[r.source]?.includes(u.hostname) && [5,10].includes(r.maxRating) && Number.isFinite(r.rating) && r.rating > 0 && r.rating <= r.maxRating; } catch { return false; }
}
if (!Array.isArray(feed.ratings)||!feed.ratings.length||!feed.ratings.every(valid)||!Array.isArray(feed.reviews)||!feed.reviews.every(r=>valid(r)&&typeof r.text==='string'&&r.text.trim()&&typeof r.name==='string'&&Number.isFinite(Date.parse(r.createdAt)))) throw Error('Invalid normalized partner feed');
const file = new URL('../assets/review-snapshot.json',import.meta.url);
const previous = JSON.parse(await readFile(file,'utf8'));
const ratings = [...new Map([...previous.ratings,...feed.ratings.map(r=>({...r,observedAt:new Date().toISOString().slice(0,10)}))].map(r=>[r.source,r])).values()];
const reviews = [...new Map([...previous.reviews,...feed.reviews].map(r=>[r.source+'|'+(r.id||r.name+'|'+r.createdAt+'|'+r.text),r])).values()];
await writeFile(file,JSON.stringify({ratings,reviews},null,2)+'\n');
console.log('Updated authorized source snapshot');
