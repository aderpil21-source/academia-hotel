import test from 'node:test';
import assert from 'node:assert/strict';
import {configuredProvider,recordRun} from '../assets/sync-journal.mjs';
import {loadSyncJournal} from '../cloudflare/sync-journal.mjs';
test('journal distinguishes no credentials, successful zero change, and failure; never copies private data',()=>{
 const before={reviews:[{id:'one',source:'TopHotels',name:'PRIVATE',text:'PRIVATE TEXT'}]},after={reviews:[...before.reviews,{id:'two',source:'TopHotels'}]};
 assert.equal(configuredProvider({}),null);
 assert.equal(configuredProvider({YANDEX_TRAVEL_OAUTH:'SECRET'}),'yandex_travel');
 const base={provider:null,startedAt:'2026-12-11T09:00:00Z',finishedAt:'2026-12-11T09:00:01Z',before,after:before};
 let j=recordRun({runs:[]},{...base,status:'skipped',runId:'1'});
 assert.equal(j.lastSuccess,null);assert.equal(j.runs[0].addedCount,null);
 j=recordRun(j,{...base,provider:'partner_feed',status:'success',after,runId:'2'});
 assert.equal(j.runs[0].addedCount,1);assert.equal(j.lastSuccess,base.finishedAt);
 j=recordRun(j,{...base,provider:'partner_feed',status:'failed',runId:'3',reason:'SECRET'});
 assert.equal(j.lastSuccess,base.finishedAt);assert.equal(j.runs[0].reason,'import_failed');
 assert.doesNotMatch(JSON.stringify(j),/SECRET|PRIVATE/);
 assert.equal(recordRun(j,{...base,status:'skipped',runId:'3'}).runs.length,3);
 assert.equal(recordRun({runs:Array.from({length:100},()=>({}))},{...base,status:'skipped'}).runs.length,90);
});
test('journal read failure is explicitly different from empty history',async()=>{
 const db={prepare:()=>({all:async()=>({results:[]})})};
 const unavailable=await loadSyncJournal(db,async()=>new Response('',{status:404}));
 assert.equal(unavailable.archiveUnavailable,true);assert.equal(unavailable.journal,null);
 const empty=await loadSyncJournal(db,async()=>Response.json({version:1,runs:[],lastSuccess:null}));
 assert.equal(empty.archiveUnavailable,false);assert.deepEqual(empty.journal.runs,[]);
});
