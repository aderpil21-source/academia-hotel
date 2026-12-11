export async function loadSyncJournal(db,fetcher=fetch){
 let journal=null,archiveUnavailable=false;
 try{
  const res=await fetcher('https://aderpil21-source.github.io/academia-hotel/assets/review-sync-journal.json',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!res.ok)throw Error('journal_unavailable');
  const data=await res.json();
  if(data.version!==1||!Array.isArray(data.runs)||data.runs.length>90)throw Error('journal_invalid');
  journal=data;
 }catch{archiveUnavailable=true;}
 const {results:state}=await db.prepare("SELECT key,value FROM review_alert_state WHERE key IN ('last_success','last_error')").all();
 const {results:batches}=await db.prepare("SELECT created_at,requested_count,mode FROM review_import_batches ORDER BY created_at DESC LIMIT 50").all();
 const alerts=Object.fromEntries(state.map(r=>[r.key,r.value]));
 return {journal,archiveUnavailable,alertScan:{lastSuccess:alerts.last_success??null,lastError:alerts.last_error||null},batches};
}
