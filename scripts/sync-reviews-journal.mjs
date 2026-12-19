import {readFile,writeFile,rename} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {configuredProvider,recordRun} from '../assets/sync-journal.mjs';
const snapshotFile=new URL('../assets/review-snapshot.json',import.meta.url);
const journalFile=new URL('../assets/review-sync-journal.json',import.meta.url);
const beforeRaw=await readFile(snapshotFile,'utf8'),before=JSON.parse(beforeRaw);
const journal=JSON.parse(await readFile(journalFile,'utf8'));
const provider=configuredProvider(process.env),startedAt=new Date().toISOString();
let status='skipped',reason=null,after=before;
if(provider){
 // Child stdout/stderr may contain a partner error with private details. Never publish it.
 const result=spawnSync(process.execPath,[fileURLToPath(new URL('./sync-reviews.mjs',import.meta.url))],{stdio:'ignore',timeout:120000,maxBuffer:1024*1024});
 status=result.status===0&&!result.error?'success':'failed';
 if(result.error?.code==='ETIMEDOUT')reason='timeout';
 if(status==='success'){
  try{after=JSON.parse(await readFile(snapshotFile,'utf8'));if(!Array.isArray(after.reviews)||(!Array.isArray(after.ratings)&&after.provider!=='travelline'))throw Error('invalid snapshot');}
  catch{status='failed';after=before;}
 }
 if(status==='failed')await writeFile(snapshotFile,beforeRaw);
}
const next=recordRun(journal,{provider,status,startedAt,finishedAt:new Date().toISOString(),before,after,runId:process.env.GITHUB_RUN_ID,reason});
const tmp=new URL(journalFile.href+'.tmp');
await writeFile(tmp,JSON.stringify(next,null,2)+'\n');await rename(tmp,journalFile);
console.log('Review sync: '+status+'; records '+before.reviews.length+' → '+after.reviews.length);
if(process.env.GITHUB_OUTPUT)await writeFile(process.env.GITHUB_OUTPUT,'status='+status+'\n',{flag:'a'});
if (status === 'skipped' && !provider) {
  console.warn('::warning title=Импорт отзывов пропущен::Источник не подключён. Опубликованы ранее сохранённые отзывы.');
}
if(status==='failed')process.exitCode=1;
