export const downloadScript=String.raw`async function exportNews(folder,request=fetch,progress=()=>{}){
 const read=async path=>{
  const r=await request(path,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(120000)})
  if(!r.ok)throw Error('HTTP '+r.status)
  return r
 }
 const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('')
 const json=v=>new TextEncoder().encode(JSON.stringify(v,null,2))
 const posts=await (await read('/assets/news.json')).json()
 if(!Array.isArray(posts)||!posts.length)throw Error('Empty feed')
 const files=new Map()
 for(const post of posts)for(const m of post.media||[]){
  if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(m.id))throw Error('Invalid attachment')
  files.set(m.id,m.kind)
 }
 const directory=await folder.getDirectoryHandle('Academia-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+crypto.randomUUID().slice(0,8),{create:true})
 const save=async(name,bytes)=>{
  const expected=await hash(bytes)
  const handle=await directory.getFileHandle(name,{create:true})
  const stream=await handle.createWritable()
  try{await stream.write(bytes);await stream.close()}catch(e){await stream.abort().catch(()=>{});throw e}
  if(await hash(await (await handle.getFile()).arrayBuffer())!==expected)throw Error('Checksum mismatch')
  return {name,size:bytes.byteLength,sha256:expected}
 }
 const manifest=[await save('news.json',json(posts))]
 for(const [id,kind] of files){
  progress(manifest.length,files.size)
  const res=await read('/media/'+id)
  const mime=res.headers.get('content-type')
  const ext=new Map([['image/webp','webp'],['image/jpeg','jpg'],['video/mp4','mp4'],['video/webm','webm']]).get(mime)
  if(!ext||(mime.startsWith('image/')?'photo':'video')!==kind)throw Error('Invalid type')
  const bytes=await res.arrayBuffer()
  if(!bytes.byteLength||bytes.byteLength!==Number(res.headers.get('content-length')))throw Error('Incomplete file')
  manifest.push(await save(id+'.'+ext,bytes))
 }
 await save('verified.json',json(manifest))
 return {posts:posts.length,media:files.size}
}

const start=document.querySelector('#export-news')
const status=document.querySelector('#export-status')
start.onclick=async()=>{
 if(!window.showDirectoryPicker){status.textContent='Откройте эту страницу в Chrome или Edge на компьютере';return}
 start.disabled=true
 status.textContent='Выберите папку для копии'
 try{
  const folder=await window.showDirectoryPicker({mode:'readwrite'})
  status.textContent='Сохраняем новости…'
  const result=await exportNews(folder,fetch,(n,total)=>{status.textContent='Проверяем файл '+n+' из '+total})
  status.textContent='Копия проверена. Новостей — '+result.posts+', медиафайлов — '+result.media
 }catch(e){status.textContent=e.name==='AbortError'?'Выгрузка прервана':'Копия не завершена. Проверьте вход и свободное место, затем повторите'}
 finally{start.disabled=false}
}
`
