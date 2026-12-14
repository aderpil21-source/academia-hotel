const step=524288, day=86400000
const types={'image/webp':'photo','image/jpeg':'photo','video/mp4':'video','video/webm':'video'}
const fail=status=>new Response(null,{status})
export function validSignature(type,b){
 const s=(a,n)=>String.fromCharCode(...b.slice(a,a+n))
 if(type==='image/webp')return s(0,4)==='RIFF'&&s(8,4)==='WEBP'&&s(12,3)==='VP8'
 if(type==='image/jpeg')return b[0]===255&&b[1]===216&&b[2]===255
 if(type==='video/mp4')return s(4,4)==='ftyp'&&/^(isom|iso[2-9]|mp4[12]|avc1|M4V |qt  |MSNV)/.test(s(8,4))
 return type==='video/webm'&&s(0,4)==='\x1aE\xdf\xa3'&&s(0,256).includes('webm')
}
const live=(posts,id)=>posts.some(a=>a.media?.some(m=>m.id===id))
export async function collect(db){
 const posts=(await db.get('release'))?.posts||[]
 const files=await db.list({prefix:'file:'})
 let bytes=await db.get('bytes')||0
 for(const [key,f] of files){
  if(live(posts,f.id)){await db.put(key,{...f,time:Date.now()});continue}
  if(f.time>Date.now()-7*day)continue
  const keys=Array.from({length:Math.ceil(f.offset/step)},(_,i)=>f.id+':'+i)
  while(keys.length)await db.delete(keys.splice(0,64))
  bytes-=f.size
  await db.delete(key)
  await db.put('bytes',Math.max(0,bytes))
 }
 if(files.size)await db.setAlarm(Date.now()+day)
}
export async function media(db,req,actor){
 const {pathname,searchParams:q}=new URL(req.url)
 if(pathname==='/upload'){
  const size=Number(q.get('size')),type=q.get('type')
  if(!Object.hasOwn(types,type)||!Number.isSafeInteger(size)||size<32||size>(types[type]==='photo'?6:50)*1048576)return fail(413)
  const bytes=await db.get('bytes')||0
  if(bytes+size>1024**3)return fail(507)
  const id=crypto.randomUUID()
  if(!await db.getAlarm())await db.setAlarm(Date.now()+day)
  await db.put({['file:'+id]:{id,type,size,actor,offset:0,time:Date.now()},bytes:bytes+size})
  return Response.json({id,step})
 }
 const id=pathname.split('/')[2],key='file:'+id,f=await db.get(key)
 if(!f)return fail(404)
 if(req.method==='PUT'){
  const pos=Number(q.get('offset'))
  if(f.actor!==actor||f.offset>=f.size||pos!==f.offset)return fail(409)
  const chunk=new Uint8Array(await req.arrayBuffer())
  if(chunk.length!==Math.min(step,f.size-pos))return fail(400)
  if(!pos&&!validSignature(f.type,chunk))return fail(415)
  await db.put({[id+':'+pos/step]:chunk.buffer,[key]:{...f,offset:pos+chunk.length}})
  return fail(204)
 }
 if(f.offset!==f.size)return fail(404)
 const published=live((await db.get('release'))?.posts||[],id)
 if(!published&&actor!==f.actor&&actor!=='owner')return fail(404)
 const headers={'Content-Type':f.type,'Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Cache-Control':published?'public,max-age=60':'private,no-store'}
 let start=0,end=f.size-1
 const range=req.headers.get('Range')
 if(range){
  const m=/^bytes=(\d*)-(\d*)$/.exec(range)
  if(!m||(!m[1]&&!m[2]))return fail(416)
  start=m[1]?Number(m[1]):Math.max(0,f.size-Number(m[2]))
  if(m[1]&&m[2])end=Math.min(end,Number(m[2]))
  if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+f.size}})
  headers['Content-Range']='bytes '+start+'-'+end+'/'+f.size
 }
 headers['Content-Length']=String(end-start+1)
 const body=new ReadableStream({async pull(controller){
  const i=Math.floor(start/step),chunk=new Uint8Array(await db.get(id+':'+i))
  const part=chunk.subarray(start%step,end-i*step+1)
  if(!part.length)throw Error('Missing media chunk')
  controller.enqueue(part);start+=part.length
  if(start>end)controller.close()
 }})
 return new Response(body,{status:range?206:200,headers})
}
export async function checkFiles(db,posts,actor,previous){
 for(const a of posts){
  if(!a.media?.length||JSON.stringify(previous.find(x=>x.id===a.id)?.media)===JSON.stringify(a.media))continue
  for(const item of a.media){
   const f=await db.get('file:'+item.id)
   if(!f||f.offset!==f.size||types[f.type]!==item.kind||actor!=='owner'&&actor!==f.actor&&!live(previous,item.id))return false
  }
 }
 return true
}
