import {test} from 'node:test';import assert from 'node:assert/strict';import {expectedConfig,validateBindings,validateMigrations} from '../scripts/reputation-preflight.mjs';
const config=`name = "academia-hotel-reviews"
[vars]
REVIEWS_SITE_ORIGIN = "https://aderpil21-source.github.io"
REVIEWS_ENABLE_SUBMISSIONS = "false"
REVIEWS_GUEST_ENABLED = "false"
[[d1_databases]]
binding = "REVIEWS_DB"
database_id = "00000000-0000-0000-0000-000000000001"
[[ratelimits]]
name = "REVIEW_RATE"
namespace_id = "123"
simple = { limit = 3, period = 60 }
`;
const e=expectedConfig(config);const presence={ADMIN_MODERATOR_TOKEN:true,ADMIN_VIEWER_TOKEN:false,ADMIN_MODERATOR_PASSWORD:false};
const bindings=()=>[{name:'REVIEWS_ENABLE_SUBMISSIONS',type:'plain_text',text:'false'},{name:'REVIEWS_GUEST_ENABLED',type:'plain_text',text:'false'},{name:'REVIEWS_SITE_ORIGIN',type:'plain_text',text:e.origin},{name:'REVIEWS_DB',type:'d1',id:e.db},{name:'REVIEW_RATE',type:'ratelimit',namespace_id:e.rate,simple:{limit:3,period:60}},{name:'ADMIN_MODERATOR_TOKEN',type:'secret_text'}];
const columns=[{name:'guest_consent_version',type:'TEXT'},{name:'guest_consent_at',type:'TEXT'}];const local=['0001_reviews.sql','0005_guest_consent.sql'];const applied=local.map(name=>({name}));
test('current local config disabled, wrong target and enabled flag rejected',()=>{assert.equal(e.worker,'academia-hotel-reviews');assert.throws(()=>expectedConfig(config.replace('"false"','"true"')));assert.throws(()=>expectedConfig(config.replace('academia-hotel-reviews','another-worker')))});
test('exact migration history and consent columns only',()=>{assert.equal(validateMigrations(local,applied,columns).pending,0);assert.throws(()=>validateMigrations(local,applied.slice(0,1),columns));assert.throws(()=>validateMigrations(local,[...applied,{name:'unexpected.sql'}],columns));assert.throws(()=>validateMigrations(local,applied,columns.slice(0,1)))});
test('active binding flags, expected resource and presence only',()=>{assert.equal(validateBindings(bindings(),e,presence).configuredAdminSecrets,1);let a=bindings();a[0].text='true';assert.throws(()=>validateBindings(a,e,presence));a=bindings();a[3].id='other';assert.throws(()=>validateBindings(a,e,presence));a=bindings();a[4].simple.limit=99;assert.throws(()=>validateBindings(a,e,presence));assert.throws(()=>validateBindings([...bindings(),{name:'OTHER_SECRET',type:'secret_text'}],e,presence));assert.throws(()=>validateBindings(bindings(),e,{...presence,ADMIN_VIEWER_TOKEN:true}))});
