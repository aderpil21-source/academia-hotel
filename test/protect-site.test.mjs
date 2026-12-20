import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,writeFile,mkdir,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {protectSite} from '../scripts/protect-site.mjs'
import {createHash} from 'node:crypto'
test('Published assets have byte-exact integrity and verification files remain unchanged',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'hotel-sri-'))
 t.after(()=>rm(dir,{recursive:true,force:true}))
 await mkdir(dir+'/assets')
 await writeFile(dir+'/assets/site.js','hello')
 await writeFile(dir+'/assets/site.css','body{}')
 await writeFile(dir+'/index.html',`<meta http-equiv="Content-Security-Policy" content="default-src 'self'; frame-src https://yandex.ru"><img src="hotel-brand-wide.svg"><link rel="stylesheet" href="assets/site.css"><script src="assets/site.js?v=1"></script>`)
 await writeFile(dir+'/google.html','verification')
 await protectSite(dir)
 const page=await readFile(dir+'/index.html','utf8')
 for(const value of ['hello','body{}'])assert.ok(page.includes('integrity="sha384-'+createHash('sha384').update(value).digest('base64')+'"'))
 assert.ok(page.includes('site.js?v=1&amp;rev='))
 assert.ok(page.includes('upgrade-insecure-requests'))
 assert.equal(page.match(/frame-src/g).length,1)
 assert.equal(await readFile(dir+'/google.html','utf8'),'verification')
})
