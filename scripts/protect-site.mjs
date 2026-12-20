import {createHash} from 'node:crypto'
import {readFile,readdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'

export async function protectSite(root){
 const cache=new Map()
 for(const page of await readdir(root)){
  if(!page.endsWith('.html'))continue
  const path=join(root,page)
  let html=await readFile(path,'utf8')
  if(!html.includes('hotel-brand-wide.svg')&&!html.includes('class="locale-picker"'))continue
  html=html.replace(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/i,(tag,csp)=>{
    const extra=['upgrade-insecure-requests',"script-src-attr 'none'","worker-src 'none'"]
    if(!csp.includes('frame-src '))extra.push("frame-src 'none'")
    return tag.slice(0,-1)+'; '+extra.join('; ')+'"'
  })
  for(const [tag,url,file] of [...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="((assets\/[a-zA-Z0-9._-]+\.(?:m?js|css))(?:\?[^"]*)?)"[^>]*>/g)]){
   if(tag.includes('integrity=')||(!tag.startsWith('<script')&&!tag.includes('rel="stylesheet"')))continue
   if(!cache.has(file))cache.set(file,createHash('sha384').update(await readFile(join(root,file))).digest('base64'))
   const digest=cache.get(file)
   const version=Buffer.from(digest,'base64').toString('hex').slice(0,16)
   const next=tag.replace('"'+url+'"','"'+url+(url.includes('?')?'&amp;':'?')+'rev='+version+'" integrity="sha384-'+digest+'"')
   html=html.replace(tag,()=>next)
  }
  await writeFile(path,html)
 }
 console.log('Integrity-protected assets:',cache.size)
}
