import {readFile} from 'node:fs/promises';
import {checkBaseline} from './d1-baseline.mjs';
const {CLOUDFLARE_API_TOKEN:token,CLOUDFLARE_ACCOUNT_ID:account}=process.env;
const config=await readFile(new URL('../wrangler.toml',import.meta.url),'utf8');
const database=config.match(/^\s*database_id\s*=\s*"([a-f0-9-]+)"/m)?.[1];
if(!token||!account||!database)throw Error('Missing D1 preflight configuration');
async function query(sql){
 const res=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/d1/database/'+database+'/query',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({sql}),signal:AbortSignal.timeout(15000)});
 const body=await res.json();
 if(!res.ok||!body.success||!body.result?.[0]?.success)throw Error('D1 schema inspection failed (HTTP '+res.status+')');
 return body.result[0].results;
}
const objects=await query("SELECT type,name,sql FROM sqlite_master WHERE name IN ('reviews','reviews_public_order','d1_migrations')");
const applied=objects.some(r=>r.name==='d1_migrations')?(await query('SELECT name FROM d1_migrations')).map(r=>r.name):[];
const baseline=await readFile(new URL('../cloudflare/migrations/0001_reviews.sql',import.meta.url),'utf8');
console.log('D1 baseline: '+checkBaseline(objects,applied,baseline));
