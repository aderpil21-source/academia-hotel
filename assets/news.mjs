export const links=['','guests.html#city','guests.html#faq','offers.html#business','offers.html','rooms.html','booking.html','services.html','gallery.html','contacts.html']
export const fields={title:120,category:40,lead:300,body:20000,button:60,alt:150,seo:160,author:70}
export function validate(list){
 if(!Array.isArray(list)||list.length>300||new TextEncoder().encode(JSON.stringify(list,null,2)).length>900000)throw Error('Превышен размер выпуска')
 const ids=new Set()
 for(const a of list){
  if(!/^[a-z][a-z0-9-]{0,59}$/.test(a.id||'')||ids.has(a.id)||typeof a.id!=='string')throw Error('Проверьте адрес статьи')
  ids.add(a.id)
  for(const [key,max] of Object.entries(fields)){
   const v=a[key]??''
   if(typeof v!=='string'||v.length>max||(['title','category','lead','body'].includes(key)&&!v.trim()))throw Error('Проверьте обязательные поля и длину текста')
  }
  if(Object.keys(a).some(k=>![...Object.keys(fields),'id','target','date','cover','pinned'].includes(k)))throw Error('Неизвестное поле')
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
 const image=a.cover?'<img loading="lazy" style="width:100%;height:auto;border-radius:16px" src="assets/gallery/'+a.cover+'.webp" alt="'+e(a.alt)+'">':''
 const meta='<span class="tag">'+e(a.category)+'</span> '+(a.date?'<time>'+a.date.split('-').reverse().join('.')+'</time>':'')
 if(!full)return '<article class="place">'+image+meta+'<b>'+e(a.title)+'</b><p>'+e(a.lead)+'</p><a href="news-'+a.id+'.html">Читать →</a></article>'
 return '<article style="max-width:760px;margin:auto;overflow-wrap:anywhere">'+meta+'<h1 style="font-size:clamp(28px,5vw,52px);line-height:1.12">'+e(a.title)+'</h1><p class="intro">'+e(a.lead)+'</p>'+image+a.body.split(/\n\s*\n/).map(x=>x.startsWith('## ')?'<h2 style="font-size:1.5em">'+e(x.slice(3))+'</h2>':'<p style="white-space:pre-line">'+e(x)+'</p>').join('')+(a.author?'<p>'+e(a.author)+'</p>':'')+(a.target?'<a class="btn" href="'+a.target+'">'+e(a.button)+'</a>':'')+'<p><a href="news.html">← Все новости</a></p></article>'
}
