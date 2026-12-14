import {mkdir,cp,rm,writeFile,readFile} from 'node:fs/promises'
import {pages} from '../assets/design.mjs'
const dir='var/studio'
await rm(dir,{recursive:true,force:true})
await mkdir(dir,{recursive:true})
for(const path of ['assets','internal/assets','internal/editor.html','internal/studio.html'])await cp(path,dir+'/'+path.split('/').pop(),{recursive:true})
const src={}
for(const page of Object.keys(pages))src[page]=await readFile(page+'.html','utf8')
await writeFile(dir+'/assets/studio-pages.json',JSON.stringify(src))
