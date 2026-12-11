// Shared review catalog for the public UI and server-side imports.
const hosts = Object.freeze({
  'TopHotels':['tophotels.ru'],
  '101Hotels':['101hotels.com'],
  'Яндекс Карты':['yandex.ru','yandex.com'],
  'Яндекс Путешествия':['travel.yandex.ru'],
  'Островок':['ostrovok.ru'],
  '2ГИС':['2gis.ru'],
  'Отелло':['otello.ru']
});
export function safeSource(record) {
  try {
    const url = new URL(record.url);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      Object.hasOwn(hosts,record.source) && hosts[record.source].includes(url.hostname) ? url.href : null;
  } catch { return null; }
}
export function trustedImported(record) {
  return Boolean(safeSource(record)) || (record?.provider === 'travelline' &&
    typeof record.source === 'string' && record.source.trim() && typeof record.id === 'string' && record.id);
}
export function ratingValue(record,defaultMax=5) {
  const max=record?.maxRating ?? defaultMax;
  return [5,10].includes(max) && typeof record?.rating==='number' && Number.isFinite(record.rating) &&
    record.rating>=0 && record.rating<=max ? record.rating/max : null;
}
export function validReview(record) {
  return record && ratingValue(record)!==null &&
    (record.ratingOnly===true || (typeof record.text==='string' && record.text.trim())) &&
    (!record.source || trustedImported(record));
}
const clean=s=>String(s??'').normalize('NFC').trim().toLocaleLowerCase('ru').replace(/\s+/g,' ');
const key=r=>JSON.stringify([r.source||'site',r.id||[clean(r.name),r.createdAt,ratingValue(r),clean(r.text)]]);
const dateKey=v=>Number.isFinite(Date.parse(v))?new Date(v).toISOString():String(v??'');
const contentKey=r=>JSON.stringify([r.source||'site',clean(r.name),dateKey(r.createdAt),ratingValue(r),clean(r.text),r.ratingOnly===true]);
const quality=r=>r.ratingOnly?0:r.excerpt?1:r.summary?2:3;
export function selectReviews(records) {
  const byId=new Map(), byText=new Map();
  for(const record of records.filter(validReview)) {
    const id=key(record), old=byId.get(id);
    if(!old||quality(record)>=quality(old))byId.set(id,record);
  }
  for(const record of byId.values()) {
    const k=contentKey(record),old=byText.get(k);
    if(!old||quality(record)>quality(old))byText.set(k,record);
  }
  return [...byText.values()].sort((a,b)=>ratingValue(b)-ratingValue(a)||
    (Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0));
}
export function calculateIndex(records) {
  const valid=Array.isArray(records)?records.filter(r=>safeSource(r)&&ratingValue(r,null)!==null):[];
  const group=r=>r.source==='Яндекс Путешествия'?'Яндекс Карты':r.source==='Отелло'?'2ГИС':r.source;
  const unique=new Map();
  for(const r of valid) {
    const k=group(r), old=unique.get(k);
    // Prefer the canonical source when overlapping platforms report the same pool.
    if(!old||r.source===k||old.source!==k)unique.set(k,r);
  }
  if(!unique.size)return null;
  return {value:[...unique.values()].reduce((s,r)=>s+ratingValue(r,null)*10,0)/unique.size,sourceCount:unique.size};
}
export function mergePublicFeed(previous,feed,observedAt=new Date().toISOString().slice(0,10)) {
  if(previous.provider==='travelline')throw Error('Do not overwrite a TravelLine snapshot with an overlapping feed');
  if(!Array.isArray(feed.ratings)||!feed.ratings.every(r=>safeSource(r)&&ratingValue(r,null)!==null)||
    !Array.isArray(feed.reviews)||!feed.reviews.every(r=>safeSource(r)&&validReview(r)&&typeof r.name==='string'&&Number.isFinite(Date.parse(r.createdAt))))throw Error('Invalid normalized partner feed');
  const ratings=[...new Map([...previous.ratings,...feed.ratings.map(r=>({...r,observedAt}))].map(r=>[r.source,r])).values()];
  return {...previous,ratings,reviews:selectReviews([...previous.reviews,...feed.reviews])};
}
