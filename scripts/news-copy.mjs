import {execFileSync} from 'node:child_process'
import {validate} from '../assets/news.mjs'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const digest=s=>createHash('sha256').update(s).digest('hex')
export async function restore(dir,out){
 const data=await readFile(dir+'/news.json','utf8')
 assert.equal(digest(data),await readFile(dir+'/sha256','utf8'),'Checksum mismatch')
 const posts=validate(JSON.parse(data))
 await writeFile(out,data,{flag:'wx'})
 return posts.length
}
export async function snapshot(dir,request=fetch){
 const res=await request('https://academia-hotel-studio.aderpil21.workers.dev/feed',{signal:AbortSignal.timeout(15000),redirect:'error',credentials:'omit'})
 assert.equal(res.status,200,'Public news HTTP '+res.status)
 const posts=validate(await res.json())
 assert.ok(posts.length,'Empty public feed')
 const data=JSON.stringify(posts,null,2)
 await mkdir(dir)
 await writeFile(dir+'/news.json',data,{flag:'wx'})
 await writeFile(dir+'/sha256',digest(data),{flag:'wx'})
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [, ,action,dir,out]=process.argv
 if(action==='snapshot')await snapshot(dir)
 else assert.equal(action,'restore')
 console.log('Verified articles:',await restore(dir,out))
 if(action==='snapshot'&&process.env.GITHUB_ACTIONS==='true'){
  const r=await fetch('https://academia-hotel-studio.aderpil21.workers.dev/published-design',{signal:AbortSignal.timeout(12000),redirect:'error'})
  assert.equal(r.status,200,'Studio export HTTP '+r.status)
  const config=await r.json()
  assert.ok(config.theme&&config.pages)
  const data=JSON.stringify(config)
  await writeFile(dir+'/studio.json',data)
  await writeFile(dir+'/studio.sha256',digest(data))
  assert.equal(digest(await readFile(dir+'/studio.json')),digest(data))
  console.log('Verified studio settings')
  if(new Date().getUTCDay()===0||process.env.GITHUB_EVENT_NAME==='workflow_dispatch'){
   const archive=dir+'/hotel-source.tar.gz'
   execFileSync('git',['archive','--format=tar.gz','--output='+archive,'HEAD'])
   const entries=execFileSync('tar',['-tzf',archive],{encoding:'utf8'}).split('\n')
   for(const name of ['index.html','scripts/build-site.mjs','assets/flight.mp4','assets/site.js'])assert.ok(entries.includes(name),name)
   await writeFile(archive+'.sha256',digest(await readFile(archive)))
   console.log('Verified hotel archive',entries.length-1)
  }
 }
}
