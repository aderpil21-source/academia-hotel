import {readFile,writeFile,readdir} from 'node:fs/promises'
import {design,pages} from '../assets/design.mjs'
export async function buildDesign(dir,privatePreview=false){
 const config=JSON.parse(await readFile(dir+'/assets/studio.json','utf8')),sources={}
 for(const file of await readdir(dir)){
  const name=file.replace(/\.html$/,'')
  if(!file.endsWith('.html')||!(Object.hasOwn(pages,name)||name.startsWith('news-')))continue
  const path=dir+'/'+file,src=await readFile(path,'utf8')
  if(Object.hasOwn(pages,name))sources[name]=src
  await writeFile(path,design(src,config,name))
 }
 if(privatePreview)await writeFile(dir+'/assets/studio-pages.json',JSON.stringify(sources))
}
