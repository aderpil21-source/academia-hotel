export function player(raw){
 if(!raw||typeof raw!=='string'||raw.length>600)return ''
 try{
  const u=new URL(raw)
  if(u.protocol!=='https:'||u.username||u.password||u.port)return ''
  if(['vk.com','vkvideo.ru','m.vk.com','vk.ru'].includes(u.hostname)){
   const ids=u.pathname.match(/^\/video(-?\d+)_(\d+)\/?$/)
   const [oid,id]=ids?ids.slice(1):u.pathname==='/video_ext.php'?[u.searchParams.get('oid'),u.searchParams.get('id')]:[]
   if(/^-?\d+$/.test(oid)&&/^\d+$/.test(id))return 'https://vk.com/video_ext.php?oid='+oid+'&id='+id
  }
  const m=u.pathname.match(/^\/(?:video|play\/embed)\/([a-z0-9_-]+)\/?$/i)
  if(u.hostname==='rutube.ru'&&m)return 'https://rutube.ru/play/embed/'+m[1]+'/'
 }catch{}
 return ''
}
export const sizes=[12,14,16,18,20,24,28,32,36]
export function safeLink(raw){
 if(typeof raw!=='string'||raw.length>2048||/[\s\\\u0000-\u001f\u007f]|%0[ad]/i.test(raw))return ''
 if(/^tel:\+?[0-9()-]{5,24}$/i.test(raw)||/^mailto:[^@?<>]+@[^@?<>]+\.[^@?<>]+$/i.test(raw))return raw
 if(!/^(https?:\/\/[^/]|\/(?!\/)|#)/i.test(raw))return ''
 try{
  const url=new URL(raw,'https://ranepa-hotel.ru/')
  return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.href:''
 }catch{return ''}
}
export const links=['','guests.html#city','guests.html#faq','offers.html#business','offers.html','rooms.html','booking.html','services.html','gallery.html','contacts.html']
export const fields={title:120,category:40,lead:300,body:20000,button:60,alt:150,seo:160,author:70}
export function validate(list){
 if(!Array.isArray(list)||list.length>300||new TextEncoder().encode(JSON.stringify(list,null,2)).length>900000)throw Error('Превышен размер выпуска')
 const ids=new Set()
 for(const a of list){
  if(!/^[a-z][a-z0-9-]{0,59}$/.test(a.id||'')||ids.has(a.id)||typeof a.id!=='string')throw Error('Проверьте адрес статьи')
  ids.add(a.id)
  if(a.tags!==undefined&&(typeof a.tags!=='string'||a.tags.length>180))throw Error('До 180 знаков в тегах')
  if(a.videoURL!==undefined&&a.videoURL!==''&&!player(a.videoURL))throw Error('Добавьте прямую ссылку VK Видео или RUTUBE')
  if(a.media!==undefined){
   if(!Array.isArray(a.media)||a.media.length>12)throw Error('До 12 слайдов')
   for(const m of a.media)if(typeof m.id!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(m.id)||!['video','photo'].includes(m.kind)||typeof m.caption!=='string'||m.caption.length>180||Object.keys(m).some(k=>!['caption','id','kind'].includes(k)))throw Error('Проверьте слайды')
  }
  if(a.blocks!==undefined){
   if(!Array.isArray(a.blocks)||a.blocks.length>600)throw Error('Слишком много абзацев')
   for(const b of a.blocks){
    if(typeof b.tag!=='string'||!['p','h2','blockquote','ul','ol'].includes(b.tag)||!Array.isArray(b.runs)||Object.keys(b).some(k=>!['runs','tag'].includes(k)))throw Error('Проверьте абзац')
    for(const run of b.runs)if(!Array.isArray(run)||![2,4].includes(run.length)||run.length===4&&((run[2]!==''&&!safeLink(run[2]))||(run[3]!==0&&!sizes.includes(run[3])))||typeof run[0]!=='string'||!Number.isInteger(run[1])||run[1]<0||run[1]>7)throw Error('Проверьте выделение')
   }
   if(plain(a.blocks)!==a.body)throw Error('Текст изменился. Обновите редактор')
  }
  for(const [key,max] of Object.entries(fields)){
   const v=a[key]??''
   if(typeof v!=='string'||v.length>max||(['title','category','lead','body'].includes(key)&&!v.trim()))throw Error('Проверьте обязательные поля и длину текста')
  }
  if(Object.keys(a).some(k=>![...Object.keys(fields),'tags','videoURL','media','blocks','id','target','date','cover','pinned'].includes(k)))throw Error('Неизвестное поле')
  if(!links.includes(a.target)||a.target&&!a.button.trim()||typeof a.pinned!=='boolean')throw Error('Проверьте кнопку и закрепление')
  if(a.cover!==''&&(!/^(0[1-9]|[1-3]\d|4[0-4])$/.test(a.cover)||!a.alt?.trim()))throw Error('Добавьте описание фотографии')
  if(a.date!==''&&(!/^\d{4}-\d\d-\d\d$/.test(a.date)||!Number.isFinite(Date.parse(a.date))||new Date(a.date).toISOString().slice(0,10)!==a.date))throw Error('Проверьте дату')
 }
 return list
}
export const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const ordered=list=>[...list].sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.date.localeCompare(a.date))
export function render(a,full=false){
 validate([a])
 const e=escape
 const photo=a.media?.find(m=>m.kind==='photo')
 const image=full&&a.media?.length?carousel(a.media):!full&&photo?'<img loading="lazy" style="width:100%;height:auto;border-radius:16px" src="'+mediaURL(photo)+'" alt="'+e(photo.caption)+'">':a.cover?'<img loading="lazy" style="width:100%;height:auto;border-radius:16px" src="assets/gallery/'+a.cover+'.webp" alt="'+e(a.alt)+'">':''
 const meta='<span class="tag">'+e(a.category)+'</span> '+(a.date?'<time>'+a.date.split('-').reverse().join('.')+'</time>':'')
 const tags=(a.tags||'').split(',').map(s=>s.trim()).filter(Boolean).map(s=>'<a style="color:#a00f33;text-decoration:underline;margin-right:12px" href="news.html?tag='+encodeURIComponent(s)+'">'+e(s)+'</a>').join('')
 const video=a.videoURL?'<p><button type="button" class="btn" data-player="'+e(player(a.videoURL))+'">Смотреть видео · '+(player(a.videoURL).includes('rutube.ru')?'RUTUBE':'VK Видео')+'</button></p>':''
 if(!full)return '<article class="place">'+image+meta+'<b>'+e(a.title)+'</b><p>'+e(a.lead)+'</p><a href="news-'+a.id+'.html">Читать →</a></article>'
 return '<article style="max-width:760px;margin:auto;overflow-wrap:anywhere">'+meta+'<h1 style="font-size:clamp(28px,5vw,52px);line-height:1.12">'+e(a.title)+'</h1><p class="intro">'+e(a.lead)+'</p>'+image+(a.blocks?format(a.blocks):a.body.split(/\n\s*\n/).map(x=>x.startsWith('## ')?'<h2 style="font-size:1.5em">'+e(x.slice(3))+'</h2>':'<p style="white-space:pre-line">'+e(x)+'</p>').join(''))+video+(tags?'<p>'+tags+'</p>':'')+(a.author?'<p>'+e(a.author)+'</p>':'')+(a.target?'<a class="btn" href="'+a.target+'">'+e(a.button)+'</a>':'')+'<p><a href="news.html">← Все новости</a></p></article>'
}

export const plain=blocks=>blocks.map(b=>b.runs.map(r=>r[0]).join('')).join('\n\n')
export function format(blocks){
 let out='',list=''
 for(const {tag,runs} of blocks){
  const next=tag==='ol'||tag==='ul'?tag:''
  if(list!==next){if(list)out+='</'+list+'>';if(next)out+='<'+next+'>';list=next}
  const el=next?'li':(['p','h2','blockquote'].includes(tag)?tag:'p')
  out+='<'+el+'>'+ (runs.map(([s,flags,href,size])=>{
   let text=escape(s).replaceAll('\n','<br>')
   for(const [bit,t] of [[1,'b'],[2,'i'],[4,'u']])if(flags&bit)text='<'+t+'>'+text+'</'+t+'>'
   if(sizes.includes(size))text='<span style="font-size:'+size+'px">'+text+'</span>'
   const url=safeLink(href)
   if(url)text='<a href="'+escape(url)+'" target="_blank" rel="noopener noreferrer" style="color:#a00f33;text-decoration:underline;text-underline-offset:3px">'+text+'</a>'
   return text
  }).join('')||'<br>')+'</'+el+'>'
 }
 return out+(list?'</'+list+'>':'')
}
export const mediaURL=m=>'https://academia-hotel-studio.aderpil21.workers.dev/media/'+m.id
function carousel(items){
 return '<div data-album role="region" aria-label="Галерея новости"><div tabindex="0" aria-label="Слайды. Используйте стрелки влево и вправо" style="display:flex;overflow-x:auto;scroll-snap-type:x mandatory;border-radius:16px">'+items.map((m,i)=>{
 const alt=escape(m.caption||'Слайд '+(i+1))
 const attrs=' src="'+mediaURL(m)+'" style="width:100%;height:clamp(210px,54vw,460px);object-fit:contain;display:block;background:#f3f5f8"'
 return '<figure style="min-width:100%;margin:0;scroll-snap-align:start">'+(m.kind==='photo'?'<img loading="lazy" alt="'+alt+'"'+attrs+'>':'<video controls playsinline preload="none" aria-label="'+alt+'"'+attrs+'></video>')+'<figcaption style="padding:10px 0">'+escape(m.caption)+'</figcaption></figure>'
 }).join('')+'</div>'+(items.length>1?'<div style="display:flex;justify-content:center;align-items:center;gap:18px;margin-bottom:16px"><button type="button" class="btn" aria-label="Назад">←</button><span aria-live="polite">1 / '+items.length+'</span><button type="button" class="btn" aria-label="Вперёд">→</button></div>':'')+'</div>'
}
export function activate(root){
 for(const btn of root.querySelectorAll('button[data-player]'))btn.onclick=()=>{
  const src=player(btn.dataset.player)
  if(!src)return
  const frame=document.createElement('iframe')
  frame.src=src;frame.title='Видео к новости';frame.allowFullscreen=true
  frame.referrerPolicy='no-referrer';frame.style.cssText='width:100%;aspect-ratio:16/9;border:0;border-radius:12px'
  btn.replaceWith(frame)
 }
 for(const album of root.querySelectorAll('[data-album]')){
  const track=album.firstElementChild,n=track.children.length
  if(n<2)continue
  const index=()=>Math.round(track.scrollLeft/track.clientWidth)
  const move=d=>track.scrollTo({left:((index()+d+n)%n)*track.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  album.querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>move(i?1:-1))
  track.onkeydown=e=>{
   if(e.target!==track||!['ArrowLeft','ArrowRight'].includes(e.key))return
   e.preventDefault();move(e.key==='ArrowLeft'?-1:1)
  }
  const dots=document.createElement('div')
  dots.style.cssText='display:flex;justify-content:center;flex-wrap:wrap;margin-bottom:12px'
  for(let i=0;i<n;i++){
   const dot=document.createElement('button')
   dot.type='button';dot.textContent='●';dot.setAttribute('aria-label','Перейти к слайду '+(i+1))
   dot.style.cssText='width:32px;height:36px;border:none;background:transparent;cursor:pointer;font-size:16px;padding:0'
   dot.onclick=()=>move(i-index());dots.append(dot)
  }
  album.append(dots)
  const mark=at=>Array.from(dots.children).forEach((el,i)=>{
   el.style.color=i===at?'#ca0f3e':'#838ca5'
   el.setAttribute('aria-current',String(i===at))
  })
  mark(0)
  track.onscroll=()=>{
   const at=index();mark(at)
   album.querySelector('span').textContent=(at+1)+' / '+n
   Array.from(track.children).forEach((item,i)=>{if(i!==at)item.querySelector('video')?.pause()})
  }
 }
}
