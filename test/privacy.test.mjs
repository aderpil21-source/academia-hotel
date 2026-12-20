import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read = path => readFile(new URL('../'+path,import.meta.url),'utf8');
test('privacy notice is reachable from all public source pages',async()=>{
 for(const page of ['index','about','rooms','booking','single-room','double-room','comfort-room','services','offers','guests','news','contacts','gallery','feedback','feedback-qr']){
  assert.ok((await read(page+'.html')).includes('href="privacy.html"'),page);
 }
 const notice=await read('privacy.html');
 assert.match(notice,/personaldata@ranepa\.ru/);
 assert.match(notice,/https:\/\/kontur\.ru\/about\/policy/);
 assert.match(notice,/https:\/\/pk\.ranepa\.ru\/sveden\/documents\//);
});
test('public guest review intake stays disabled and concierge remains local',async()=>{
 const config=JSON.parse(await read('assets/guest-feedback-config.json'));
 assert.equal(config.enabled,false);
 const worker=await read('wrangler.toml');
 assert.match(worker,/REVIEWS_ENABLE_SUBMISSIONS = "false"/);
 assert.match(worker,/REVIEWS_GUEST_ENABLED = "false"/);
 const js=await read('assets/site.js');
 // The concierge can read an existing booking draft to fill its sample question.
 // It must not write browser storage or send chats over the network.
 const withoutDraftReads=js
  .replace("sessionStorage.getItem('akademicheskaya:stay')",'')
  .replace("localStorage.getItem('hotel:resume')",'');
 assert.doesNotMatch(withoutDraftReads,/\b(?:fetch|sendBeacon|localStorage|sessionStorage)\b/);
});

test('concierge launchers are a collection, not a single DOM element',async()=>{
 const js=await read('assets/site.js');
 assert.ok(js.includes("const chatLaunchers = $$('[data-chat]');"));
});
