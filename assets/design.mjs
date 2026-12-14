export const groups={
 'Фирменные':['29345B','CA0F3E','171F29','A00F33'],
 'Красные и синие':['E63542','FF5F61','4D56BC','D3E0E4'],
 'Нейтральные':['8B8A8F','EDEBF2','FFFFFF'],
 'Дополнительные':['EF5803','BC4225','F9A92B','B35700','889EE8','4B46B6','D0D400','507B08','6114F0','3A0278','7BD9D3','008075'],
 'Образование':['EF6632','EB393A']
}
export const palette=Object.values(groups).flat().map(x=>'#'+x)
export const pages={index:'Главная',rooms:'Номера','single-room':'Одноместный','double-room':'Двухместный','comfort-room':'Повышенный комфорт',services:'Услуги',offers:'Предложения',guests:'Гостям',about:'О гостинице',gallery:'Галерея',news:'Новости',contacts:'Контакты',booking:'Бронирование'}
export const roles={navy:'Основной синий',red:'Акцент',wine:'Наведение',ink:'Основной текст',paper:'Светлые секции',line:'Границы',head:'Фон шапки',nav:'Меню',hero:'Фон первого экрана',title:'Заголовки',action:'Фон кнопок',label:'Текст кнопок',bottom:'Фон подвала',foot:'Текст подвала',bg:'Фон страницы'}
export const photos=['hotel-hero.webp','room-single-retouch.png','room-double-retouch.png','room-comfort-retouch.png',...Array.from({length:44},(_,i)=>'gallery/'+String(i+1).padStart(2,'0')+'.webp')]
const rules={head:'.header',nav:'.header .links,.header .links a',hero:'.hero',title:'main h1,main h2,main h3',action:'.btn:not(.outline):not(:hover),.chat-launch',label:'.btn:not(.outline),.chat-launch',bottom:'.foot',foot:'.foot,.foot a,.foot small',bg:'body,main'}
export function css(theme){
 return Object.entries(theme).map(([k,v])=>{
  if(!Object.hasOwn(roles,k)||!palette.includes(v))throw Error('Цвет вне палитры')
  return Object.hasOwn(rules,k)?rules[k]+'{'+(['nav','label','title','foot'].includes(k)?'color':'background-color')+':'+v+'!important}':':root{--'+k+':'+v+'!important}'
 }).join('')
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function keyFor(s){
 let h=2166136261
 for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619)
 return 'e'+(h>>>0).toString(36)
}
export function design(src,config,name,preview=false){
 const p=config.pages[name]||{},seen=new Map()
 const theme=css(config.theme)+css(p.theme||{})
 let html=src.replace('</head>',()=> (theme?'<style>'+theme+'</style>':'')+'</head>')
 if(p.title)html=html.replace(/<title>[^<]*<\/title>/,()=>'<title>'+esc(p.title)+'</title>')
 if(p.desc)html=html.replace(/<meta name="description" content="[^"]*"[^>]*>/,()=>'<meta name="description" content="'+esc(p.desc)+'">')
 for(const [prop,value] of [['title',p.title],['description',p.desc]])if(value)html=html.replace(new RegExp('<meta property="og:'+prop+'" content="[^"]*"[^>]*>'),()=>'<meta property="og:'+prop+'" content="'+esc(value)+'">')
 return html.replace(/<main\b[^>]*>[\s\S]*?<\/main>/,main=>{
  const changed=main.replace(/<img\b[^>]*>|<(h[1-4]|p|b|strong|li|span|a|small|summary)\b([^>]*)>((?:[^<]|<br\s*\/?>|<\/?span>)*)<\/\1>/gi,(raw,tag,attrs,inner)=>{
   const image=!tag
   if(image&&!/src="assets\/(gallery\/|hotel-hero|room-)/.test(raw)||!image&&!inner.trim())return raw
   const hash=keyFor(raw),n=seen.get(hash)||0
   seen.set(hash,n+1)
   const id=hash+'-'+n,d=p.items?.[id]||{}
   const colors=[]
   for(const [k,prop] of [['fg','color'],['bg','background-color']])if(d[k]){
    if(!palette.includes(d[k]))throw Error('Недопустимый цвет')
    colors.push(prop+':'+d[k]+'!important')
   }
   let node=raw
   if(image){
    if(d.photo){
     if(!photos.includes(d.photo))throw Error('Недопустимое фото')
     node=node.replace(/src="[^"]*"/,()=> 'src="assets/'+d.photo+'"')
    }
    if(d.alt)node=node.replace(/alt="[^"]*"/,()=> 'alt="'+esc(d.alt)+'"')
   }else{
    if(d.link){
     if(!Object.hasOwn(pages,d.link)||tag!=='a')throw Error('Недопустимая ссылка')
     attrs=attrs.replace(/href="[^"]*"/,()=> 'href="'+d.link+'.html"')
    }
    if(d.text)node='<'+tag+attrs+'>'+esc(d.text).replaceAll('\n','<br>')+'</'+tag+'>'
    else if(d.link)node='<'+tag+attrs+'>'+inner+'</'+tag+'>'
   }
   const extra=(preview?' data-edit="'+id+'"':'')+(colors.length?' style="'+colors.join(';')+'"':'')
   return node.replace(/^<\w+/,m=>m+extra)
  })
  const blocks=(p.blocks||[]).map(b=>{
   const style=css(b.theme||{})
   if(b.link&&!Object.hasOwn(pages,b.link))throw Error('Недопустимая ссылка')
   if(b.photo&&!photos.includes(b.photo))throw Error('Недопустимое фото')
   return '<section class="section soft" style="'+(b.theme?.paper?'background:'+b.theme.paper+';':'')+(b.theme?.ink?'color:'+b.theme.ink:'')+'"><div class="wrap">'+(b.photo?'<img loading="lazy" style="max-width:100%;border-radius:16px" src="assets/'+b.photo+'" alt="'+esc(b.alt||'')+'">':'')+'<h2 style="color:inherit">'+esc(b.title||'')+'</h2><p style="white-space:pre-line">'+esc(b.text||'')+'</p>'+(b.link?'<a class="btn" href="'+b.link+'.html">'+esc(b.label||pages[b.link])+'</a>':'')+'</div></section>'
  }).join('')
  return changed.replace('</main>',()=>blocks+'</main>')
 })
}
