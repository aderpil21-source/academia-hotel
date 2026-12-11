import {safeSource,ratingValue} from './review-catalog.mjs';
export const STALE_DAYS=7;
export function observedDay(value){
 const d=typeof value==='string'?value.match(/^(\d{4}-\d{2}-\d{2})(?:$|T|\s)/)?.[1]:null;
 if(!d)return null;
 const t=Date.parse(d+'T00:00:00Z');
 return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===d?d:null;
}
export function describeIndex(snapshot,now=new Date().toISOString()){
 const today=observedDay(now),groups=new Map();
 for(const r of Array.isArray(snapshot?.ratings)?snapshot.ratings:[]){
  if(!safeSource(r)||ratingValue(r,null)===null)continue;
  const k=r.source==='Яндекс Путешествия'?'Яндекс Карты':r.source==='Отелло'?'2ГИС':r.source;
  if(!groups.has(k)||r.source===k||groups.get(k).source!==k)groups.set(k,r);
 }
 const sources=[...groups.values()].map(r=>({source:r.source,value:ratingValue(r,null)*10,observedAt:observedDay(r.observedAt),cached:/копи|кэш|cache/i.test(String(r.observedAt??''))}));
 const provider=snapshot?.provider==='travelline'&&Number.isFinite(snapshot.stats?.averageRating)&&snapshot.stats.averageRating>=0&&snapshot.stats.averageRating<=10&&snapshot.stats.reviewsCount>0;
 if(provider)sources.splice(0,sources.length,{source:'TravelLine',value:snapshot.stats.averageRating,observedAt:observedDay(snapshot.stats.observedAt),cached:false});
 if(!sources.length)return null;
 for(const r of sources){
  const age=r.observedAt&&today?(Date.parse(today)-Date.parse(r.observedAt))/86400000:null;
  r.freshness=age===null||age<0?'unknown':age>=STALE_DAYS?'stale':r.cached?'cached':'dated';
 }
 sources.sort((a,b)=>a.source.localeCompare(b.source,'ru'));
 const dates=sources.map(r=>r.observedAt).filter(Boolean).sort();
 return {value:sources.reduce((sum,r)=>sum+r.value,0)/sources.length,sourceCount:provider?null:sources.length,method:provider?'provider':'platform_mean',sources,oldest:dates[0]??null,newest:dates.at(-1)??null,attention:sources.some(r=>r.freshness!=='dated')};
}
export function recordIndex(history,snapshot,recordedAt){
 const index=describeIndex(snapshot,recordedAt);
 if(!index||index.sources.some(r=>!r.observedAt||r.observedAt>observedDay(recordedAt)))return history;
 const point={recordedAt,method:index.method,value:index.value,sourceCount:index.sourceCount,sources:index.sources.map(({source,value,observedAt,cached})=>({source,value,observedAt,cached}))};
 const points=Array.isArray(history?.points)?history.points:[];
 const last=points.at(-1),signature=p=>JSON.stringify([p.method,p.sources]);
 if(last&&signature(last)===signature(point))return history;
 return {version:1,points:[...points,point].slice(-366)};
}
export function comparableChange(history){
 const points=history?.points;
 if(!Array.isArray(points)||points.length<2)return null;
 const [a,b]=points.slice(-2);
 if(a.method!==b.method||a.sources.map(s=>s.source).join('|')!==b.sources.map(s=>s.source).join('|'))return null;
 return b.value-a.value;
}
