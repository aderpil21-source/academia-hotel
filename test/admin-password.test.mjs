import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import {shortPasswordRole,validShortPassword} from '../cloudflare/admin-password.mjs';
test('optional 8–12 character password with account-wide atomic attempt limit',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(await readFile(new URL('../cloudflare/migrations/0007_admin_password_budget.sql',import.meta.url),'utf8'));
 const env={ADMIN_MODERATOR_PASSWORD:'Ab1!Cd2?',REVIEW_RATE:{limit:async()=>({success:true})},REVIEWS_DB:{prepare:sql=>({bind:(...args)=>({run:async()=>({meta:{changes:Number(db.prepare(sql).run(...args).changes)}})})})}};
 const req=new Request('https://worker.example/admin/api/session',{headers:{'CF-Connecting-IP':'192.0.2.1'}});
 assert.equal(validShortPassword('12345678'),false);
 assert.equal(await shortPasswordRole(req,env,'Ab1!Cd2?',0),'moderator');
 for(let i=0;i<10;i++)assert.equal(await shortPasswordRole(req,env,'Ab1!Cd3?',0),'invalid');
 assert.equal(await shortPasswordRole(req,env,'Ab1!Cd2?',0),'limited');
 assert.equal(await shortPasswordRole(req,env,'Ab1!Cd2?',900000),'moderator');
});

test('password length supports 8 through 12 characters',()=>{
 for(const n of [8,9,10,11,12])assert.equal(validShortPassword('Aa1!'+ 'x'.repeat(n-4)),true);
 for(const n of [7,13])assert.equal(validShortPassword('Aa1!'+ 'x'.repeat(n-4)),false);
});

test('uppercase and symbols are optional; weak and numeric-only passwords rejected',()=>{
 assert.equal(validShortPassword('m7x9k2z4'),true);
 assert.equal(validShortPassword('m7x9k2z4p6w8'),true);
 assert.equal(validShortPassword('password123'),false);
 assert.equal(validShortPassword('123456789012'),false);
});
