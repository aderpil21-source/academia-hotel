import {mergePublicFeed} from '../assets/review-catalog.mjs';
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
const file = new URL('../assets/review-snapshot.json',import.meta.url);
const previous = JSON.parse(await readFile(file,'utf8'));
const merged = mergePublicFeed(previous,feed);
await writeFile(file,JSON.stringify(merged,null,2)+'\n');
console.log('Updated authorized source snapshot');
