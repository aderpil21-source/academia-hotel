import test from 'node:test';
import assert from 'node:assert/strict';
import {handleAdmin} from '../cloudflare/admin.mjs';
import {ADMIN_RELEASE} from '../cloudflare/admin-release.mjs';
test('login form supports short password and reports release',async()=>{
 const res=await handleAdmin(new Request('https://worker.example/admin'),{});
 assert.equal(res.headers.get('X-Admin-Release'),ADMIN_RELEASE);
 const html=await res.text();
 assert.match(html,/minlength="8"/);
 assert.doesNotMatch(html,/minlength="32"/);
});
