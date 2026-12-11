// Public operational metadata only: no credentials, URLs, review text or guest identities.
export function configuredProvider(env){
 if(['TL_CLIENT_ID','TL_CLIENT_SECRET','TL_PROPERTY_ID'].some(k=>env[k]))return 'travelline';
 if(['YANDEX_TRAVEL_OAUTH','YANDEX_TRAVEL_HOTEL_ID'].some(k=>env[k]))return 'yandex_travel';
 if(env.REVIEW_FEED_URL)return 'partner_feed';
 return null;
}
export function reviewKey(r){
 return JSON.stringify([r.source||'',r.id||[r.name||'',r.createdAt||'',r.rating,r.maxRating||5,r.text||'']]);
}
export function recordRun(journal,{provider,status,startedAt,finishedAt,before,after,runId,reason}){
 if(!['success','skipped','failed'].includes(status)||!['travelline','yandex_travel','partner_feed',null].includes(provider))throw Error('invalid_run');
 const old=Array.isArray(before?.reviews)?before.reviews:[], current=Array.isArray(after?.reviews)?after.reviews:[];
 const keys=new Set(old.map(reviewKey)),nextKeys=new Set(current.map(reviewKey));
 const event={provider,status,startedAt,finishedAt,runId:/^\d+$/.test(String(runId))?String(runId):null,
  previousCount:old.length,currentCount:current.length,
  addedCount:status==='success'?[...nextKeys].filter(k=>!keys.has(k)).length:null,
  removedCount:status==='success'?[...keys].filter(k=>!nextKeys.has(k)).length:null,
  reason:status==='skipped'?'not_configured':status==='failed'?(reason==='timeout'?'timeout':'import_failed'):null};
 const runs=[event,...(Array.isArray(journal?.runs)?journal.runs:[]).filter(r=>!event.runId||r.runId!==event.runId)].slice(0,90);
 return {version:1,runs,lastSuccess:status==='success'?finishedAt:journal?.lastSuccess??null};
}
