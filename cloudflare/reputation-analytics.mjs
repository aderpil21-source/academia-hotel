import {selectReviews,ratingValue,calculateIndex,safeSource} from '../assets/review-catalog.mjs';

const themes=[
  ['Чистота и уборка',/чист|убор|гряз|пыл|пятн|плесен|плесн/i],
  ['Персонал и сервис',/персонал|сотрудник|администратор|обслужив|ресепшен|вежлив|заселен|заселён/i],
  ['Комфорт номера',/номер|кроват|матрас|подуш|мебел|ремонт|кондиционер|одеял/i],
  ['Расположение и транспорт',/располож|остановк|транспорт|автобус|центр|район|пешком/i],
  ['Питание',/завтрак|питани|ресторан|столов|кафе|ужин/i],
  ['Шум и температура',/шум|слышимость|тих|холод|тепл|тёпл|сквозняк|душно/i],
  ['Оснащение и интернет',/интернет|wi.fi|вай.?фай|чайник|телевизор|розетк|кулер|холодильник/i],
  ['Стоимость',/цен[аыуе]|стоимост|дорогов|недорог|бюджет/i]
];
const round=n=>Math.round(n*100)/100;
function group(rows){
  const n=rows.length;
  return {count:n,average:n?round(rows.reduce((s,r)=>s+ratingValue(r)*10,0)/n):null,low:rows.filter(r=>ratingValue(r)<0.8).length};
}
function dateKey(r){const t=Date.parse(r.createdAt);return Number.isFinite(t)?new Date(t).toISOString().slice(0,7):null;}
export function analyzeReviews(snapshot={},own=[],external=[],limits={}){
  const initial=Array.isArray(snapshot.reviews)?snapshot.reviews:[];
  const records=selectReviews([...initial,...external,...own]);
  const buckets=[0,0,0,0,0,0];
  const monthly=new Map(),bySource=new Map();
  const topicCounts=themes.map(([name,pattern])=>({name,pattern,count:0,low:0,high:0}));
  let textCount=0,unknownDate=0,summaryCount=0;
  for(const r of records){
    const value=ratingValue(r)*5;
    buckets[Math.min(5,Math.ceil(value))]++;
    const key=dateKey(r);
    if(key){if(!monthly.has(key))monthly.set(key,[]);monthly.get(key).push(r);}else unknownDate++;
    const source=r.source||'Сайт гостиницы';
    if(!bySource.has(source))bySource.set(source,[]);
    bySource.get(source).push(r);
    if(r.ratingOnly||typeof r.text!=='string'||!r.text.trim())continue;
    textCount++;
    if(r.summary||r.excerpt)summaryCount++;
    for(const t of topicCounts)if(t.pattern.test(r.text)){t.count++;if(value<4)t.low++;else t.high++;}
  }
  const ratings=Array.isArray(snapshot.ratings)?snapshot.ratings.filter(r=>safeSource(r)&&ratingValue(r,null)!==null):[];
  const coverage=snapshot.sourceStatus&&typeof snapshot.sourceStatus==='object'?snapshot.sourceStatus:{};
  const sourceNames=new Set([...bySource.keys(),...ratings.map(r=>r.source),...Object.keys(coverage)]);
  const sources=[...sourceNames].map(source=>{
    const r=ratings.find(x=>x.source===source),c=coverage[source]||{};
    const reported=c.reportedCount??c.total??r?.reviewCount;
    return {source,...group(bySource.get(source)||[]),reportedCount:Number.isSafeInteger(reported)&&reported>=0?reported:null,
      platformRating:r?round(ratingValue(r,null)*10):null,observedAt:c.observedAt||c.updatedAt||r?.observedAt||null,
      coverage:typeof c.coverage==='string'?c.coverage:null};
  }).sort((a,b)=>a.source.localeCompare(b.source,'ru'));
  const apiStats=snapshot.provider==='travelline'&&Number.isFinite(snapshot.stats?.averageRating)&&snapshot.stats.averageRating>=0&&snapshot.stats.averageRating<=10&&snapshot.stats.reviewsCount>0;
  const index=apiStats?{value:snapshot.stats.averageRating,sourceCount:null,method:'provider'}:calculateIndex(ratings);
  return {...group(records),textCount,summaryCount,unknownDate,
    distribution:buckets.map((count,i)=>({label:i===0?'0':i===1?'0–1':String(i-1)+'–'+i,count})),
    monthly:[...monthly].sort(([a],[b])=>a.localeCompare(b)).map(([month,rows])=>({month,...group(rows)})),
    sources,topics:topicCounts.map(({name,count,low,high})=>({name,count,low,high})).sort((a,b)=>b.count-a.count),
    index,partial:!!limits.partial||snapshot.provider!=='travelline'||sources.some(s=>s.reportedCount!==null&&s.count<s.reportedCount),
    truncated:!!limits.truncated,snapshotUnavailable:!!limits.snapshotUnavailable};
}
export async function loadAnalytics(db,fetcher=fetch){
  const limit=2000;
  let snapshot={},snapshotUnavailable=false;
  try{
    const res=await fetcher('https://aderpil21-source.github.io/academia-hotel/assets/review-snapshot.json',{redirect:'error',signal:AbortSignal.timeout(8000)});
    if(!res.ok)throw Error('snapshot unavailable');
    snapshot=await res.json();
    if(!Array.isArray(snapshot.reviews))throw Error('invalid snapshot');
  }catch{snapshot={};snapshotUnavailable=true;}
  const {results:own}=await db.prepare("SELECT id,name,rating,body AS text,created_at AS createdAt FROM reviews WHERE status='approved' ORDER BY created_at DESC,id DESC LIMIT 2001").all();
  const {results:imported}=await db.prepare("SELECT id,source,url,name,rating,max_rating AS maxRating,created_at AS createdAt,body AS text,summary,rating_only AS ratingOnly FROM imported_reviews WHERE status='approved' ORDER BY created_at DESC,id DESC LIMIT 2001").all();
  const truncated=own.length>limit||imported.length>limit;
  return analyzeReviews(snapshot,own.slice(0,limit),imported.slice(0,limit).map(r=>({...r,summary:!!r.summary,ratingOnly:!!r.ratingOnly})),{truncated,snapshotUnavailable,partial:truncated||snapshotUnavailable});
}
