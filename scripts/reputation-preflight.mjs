import {readFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {ADMIN_RELEASE} from '../cloudflare/admin-release.mjs';

// Only fixed metadata reads. Never print raw API responses, identifiers or secret values.
class Block extends Error {constructor(code){super(code);this.code=code;}}
const need=(ok,code)=>{if(!ok)throw new Block(code)};
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const names=['ADMIN_MODERATOR_TOKEN','ADMIN_VIEWER_TOKEN','ADMIN_MODERATOR_PASSWORD'];
export function expectedConfig(config){
 const value=key=>{const hits=[...config.matchAll(new RegExp('^\\s*'+key+'\\s*=\\s*"([^"\\r\\n]+)"\\s*$','gm'))];need(hits.length===1,'LOCAL_CONFIG');return hits[0][1]};
 const worker=config.split('[vars]')[0].match(/^\s*name\s*=\s*"([^"\r\n]+)"\s*$/m)?.[1],db=value('database_id'),origin=value('REVIEWS_SITE_ORIGIN'),rate=value('namespace_id');
 need(worker==='academia-hotel-reviews'&&uuid.test(db)&&origin==='https://aderpil21-source.github.io'&&/^\d+$/.test(rate),'LOCAL_TARGET');
 need(value('REVIEWS_ENABLE_SUBMISSIONS')==='false'&&value('REVIEWS_GUEST_ENABLED')==='false','LOCAL_SUBMISSIONS_NOT_DISABLED');
 need(/\[\[d1_databases\]\]\s*binding\s*=\s*"REVIEWS_DB"/.test(config)&&/\[\[ratelimits\]\]\s*name\s*=\s*"REVIEW_RATE"/.test(config),'LOCAL_BINDINGS');
 need(/simple\s*=\s*\{\s*limit\s*=\s*3\s*,\s*period\s*=\s*60\s*\}/.test(config),'LOCAL_RATE');
 return {worker,db,origin,rate};
}
export function validateMigrations(local,remote,columns){
 const applied=remote.map(r=>r?.name);
 need(local.length>0&&local.includes('0005_guest_consent.sql'),'CONSENT_MIGRATION_LOCAL_MISSING');
 const pending=local.filter(x=>!applied.includes(x)).length,unexpected=applied.filter(x=>!local.includes(x)).length;
 // A schema mismatch is not something a code-only deploy can fix safely.
 need(new Set(applied).size===applied.length&&applied.every(x=>typeof x==='string'),'MIGRATION_HISTORY_INVALID');
 need(pending===0&&unexpected===0,'MIGRATION_SET_MISMATCH');
 need(applied.includes('0005_guest_consent.sql'),'CONSENT_MIGRATION_NOT_APPLIED');
 for(const field of ['guest_consent_version','guest_consent_at'])need(columns.some(c=>c?.name===field&&String(c.type).toUpperCase()==='TEXT'),'CONSENT_COLUMN_MISSING');
 return {local:local.length,applied:applied.length,pending,unexpected,consentColumns:true};
}
export function validateBindings(bindings,expected,secretPresence){
 need(Array.isArray(bindings)&&bindings.length>0,'REMOTE_BINDINGS_UNAVAILABLE');
 const byName=new Map(bindings.map(b=>[b?.name,b]));need(byName.size===bindings.length,'REMOTE_BINDINGS_DUPLICATE');
 for(const [name,value] of Object.entries({REVIEWS_ENABLE_SUBMISSIONS:'false',REVIEWS_GUEST_ENABLED:'false',REVIEWS_SITE_ORIGIN:expected.origin})){
  const b=byName.get(name);need(b?.type==='plain_text'&&b.text===value,'REMOTE_FLAGS_OR_ORIGIN_MISMATCH');
 }
 const d1=byName.get('REVIEWS_DB'),rate=byName.get('REVIEW_RATE');
 need(d1?.type==='d1'&&(d1.database_id??d1.id)===expected.db&&(!d1.id||d1.id===expected.db),'REMOTE_D1_BINDING_MISMATCH');
 need(rate?.type==='ratelimit'&&String(rate.namespace_id)===expected.rate&&rate.simple?.limit===3&&rate.simple?.period===60,'REMOTE_RATE_BINDING_MISMATCH');
 need(secretPresence.ADMIN_MODERATOR_TOKEN===true,'REPOSITORY_MODERATOR_MISSING');
 for(const name of names){const b=byName.get(name);need(secretPresence[name]===Boolean(b)&&(!b||b.type==='secret_text'),'ADMIN_SECRET_BINDING_MISMATCH')}
 const allowed=new Set(['REVIEWS_ENABLE_SUBMISSIONS','REVIEWS_GUEST_ENABLED','REVIEWS_SITE_ORIGIN','REVIEWS_DB','REVIEW_RATE',...names]);
 need(bindings.every(b=>allowed.has(b.name)),'UNEXPECTED_REMOTE_BINDINGS');
 return {bindings:bindings.length,configuredAdminSecrets:names.filter(n=>secretPresence[n]).length,submissionsDisabled:true};
}

async function preflight(){
 need(process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REF==='refs/heads/main'&&process.env.GITHUB_SHA===process.env.EXPECTED_SHA&&/^[a-f0-9]{40}$/.test(process.env.GITHUB_SHA),'CI_EXACT_MAIN_REQUIRED');
 const {CLOUDFLARE_API_TOKEN:token,CLOUDFLARE_ACCOUNT_ID:account}=process.env;
 need(Boolean(token)&&/^[a-f0-9]{32}$/i.test(account??''),'CLOUD_CREDENTIALS_MISSING');
 const config=expectedConfig(await readFile(new URL('../wrangler.toml',import.meta.url),'utf8'));
 const base='https://api.cloudflare.com/client/v4/accounts/'+account;
 const api=async(path,stage,sql)=>{
  // D1 uses POST for SELECT/PRAGMA. SQL strings below are fixed and strictly metadata-only.
  const queries=new Set(['SELECT name FROM d1_migrations','PRAGMA table_info(reviews)']);
  need(sql===undefined||queries.has(sql),'READ_ONLY_SQL_REQUIRED');
  let response,body;try{response=await fetch(base+path,{method:sql===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,...(sql===undefined?{}:{'Content-Type':'application/json'})},...(sql===undefined?{}:{body:JSON.stringify({sql})}),redirect:'error',signal:AbortSignal.timeout(20000)});body=await response.json()}catch{throw new Block(stage+'_UNAVAILABLE')}
  need(response.ok&&body?.success===true,stage+'_FAILED');return body.result;
 };
 const extractRows=result=>{need(Array.isArray(result)&&result.length===1&&result[0]?.success===true&&Array.isArray(result[0].results),'D1_METADATA_FAILED');return result[0].results};
 const qpath='/d1/database/'+config.db+'/query';
 const local=(await readdir(new URL('../cloudflare/migrations/',import.meta.url))).filter(x=>x.endsWith('.sql')).sort();
 const applied=extractRows(await api(qpath,'D1_MIGRATION_READ','SELECT name FROM d1_migrations'));
 const columns=extractRows(await api(qpath,'D1_SCHEMA_READ','PRAGMA table_info(reviews)'));
 console.log(JSON.stringify({stage:'d1',...validateMigrations(local,applied,columns)}));
 const root='/workers/scripts/'+config.worker;
 const deployment=await api(root+'/deployments','DEPLOYMENT_READ');const versions=deployment?.deployments?.[0]?.versions;
 need(Array.isArray(versions)&&versions.length===1&&versions[0].percentage===100&&uuid.test(versions[0].version_id??''),'ACTIVE_VERSION_AMBIGUOUS');
 // Inspect the specific active version, not possibly-unpublished latest settings.
 const live=await api(root+'/versions/'+versions[0].version_id,'VERSION_READ');
 need(live?.id===versions[0].version_id,'VERSION_READ_MISMATCH');
 const presence=Object.fromEntries(names.map(n=>[n,process.env['HAS_'+n]==='true']));
 console.log(JSON.stringify({stage:'bindings',...validateBindings(live?.resources?.bindings,config,presence),activeVersions:1}));
 // Check the existing public read-only health and release. No admin credentials or login attempts.
 const domain='https://academia-hotel-reviews.aderpil21.workers.dev';
 const get=async path=>{try{return await fetch(domain+path,{redirect:'error',signal:AbortSignal.timeout(15000),headers:{'Cache-Control':'no-cache'}})}catch{throw new Block('PUBLIC_CHECK_UNAVAILABLE')}};
 const admin=await get('/admin');need(admin.ok&&admin.headers.get('X-Admin-Release')===ADMIN_RELEASE,'ADMIN_RELEASE_MISMATCH');
 const guest=await get('/api/v1/guest-review');need(guest.ok&&(await guest.json()).enabled===false,'PUBLIC_GUEST_NOT_DISABLED');
 const legacy=await get('/api/v1/reviews');need(legacy.ok&&(await legacy.json()).acceptsSubmissions===false,'PUBLIC_LEGACY_NOT_DISABLED');
 console.log(JSON.stringify({stage:'public',adminReleaseMatches:true,guestDisabled:true,legacyDisabled:true}));
 console.log('READ_ONLY_PREFLIGHT_PASSED');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))preflight().catch(e=>{console.error('PREFLIGHT_BLOCKED: '+(e instanceof Block?e.code:'UNEXPECTED_ERROR'));process.exitCode=1});
