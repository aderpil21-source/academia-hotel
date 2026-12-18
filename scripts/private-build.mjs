import {pruneGallery} from './gallery-filter.mjs'
import {mkdir,cp,rm,writeFile,readFile} from 'node:fs/promises'
import {pages} from '../assets/design.mjs'
const dir='var/studio'
await rm(dir,{recursive:true,force:true})
await mkdir(dir,{recursive:true})
for(const path of ['assets','internal/assets','internal/editor.html','internal/studio.html'])await cp(path,dir+'/'+path.split('/').pop(),{recursive:true})
await pruneGallery(dir)
const src={}
for(const page of Object.keys(pages))src[page]=await readFile(page+'.html','utf8')
await writeFile(dir+'/assets/studio-pages.json',JSON.stringify(src))

const editor=await readFile(dir+'/assets/editor.mjs','utf8')
await cp(dir+'/assets/news.mjs',dir+'/assets/news-album-v3.mjs')
await writeFile(dir+'/assets/editor-album-v3.mjs',editor.replace("'./news.mjs'","'./news-album-v3.mjs'"))
await writeFile(dir+'/editor.html',(await readFile(dir+'/editor.html','utf8')).replace('assets/editor.mjs','assets/editor-album-v3.mjs'))
