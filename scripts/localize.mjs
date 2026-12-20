import {weekend} from './weekend.mjs'
import {rates} from '../assets/rates.mjs'
import {publicReviewsAsset} from './public-reviews-asset.mjs'
import {readdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import rows from './languages.json' with {type:'json'}
const langs=['ru','en','de','pl','zh']
const titles=['Русский','English','Deutsch','Polski','简体中文']
const language=['Язык','Language','Sprache','Język','语言']
const regions=['ru_RU','en_GB','de_DE','pl_PL','zh_CN']
const labels=['ru','en','de','pl','zh-Hans']
const section={index:84,rooms:39,'single-room':44,'double-room':49,'comfort-room':53,booking:322,services:3,offers:130,about:5,guests:58,contacts:9,privacy:73,gallery:59,news:206,feedback:65}
const info={index:14,rooms:29,'single-room':45,'double-room':50,'comfort-room':54,booking:323,services:32,offers:132,about:25,guests:239,contacts:254,privacy:307,gallery:277,news:208,feedback:341}
const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const file=(i,f)=>i?langs[i]+'-'+f:f
const url=(i,f)=>'https://ranepa-hotel.ru/'+(!i&&f==='index.html'?'':file(i,f))
const runtime=[2,10,15,16,17,18,19,20,21,23,30,37,44,49,53,58,59,65,75,79,81,83,95,96,98,99,104,109,113,114,117,118,124,127,141,143,147,149,151,153,155,221,225,229,230,232,235,237,243,254,257,260,265,321,323,324,329,330,331,332,351,352,353,354,355,356,357,358,359,360,361,362,363,364,365,366,367,368,369,370,371,372,373,374,375,376,377,378,379,380,381,382,383,384,385,386]
const brand=['Гостиница «Академическая»','Hotel Akademicheskaya','Hotel Akademicheskaya','Hotel Akademicheskaya','学府酒店 Akademicheskaya']
const landing=['','Hotel Akademicheskaya in Kaliningrad | Rooms and rates','Hotel Akademicheskaya in Kaliningrad | Zimmer und Preise','Hotel Akademicheskaya w Kaliningradzie | Pokoje i ceny','加里宁格勒学府酒店 Akademicheskaya | 房型与价格']
const geo=['',' in Kaliningrad',' in Kaliningrad',' w Kaliningradzie','']
const roomMeta={'single-room':[43,46],'double-room':[48,51],'comfort-room':[52,55]}
function searchCopy(id,i){
 const parts=roomMeta[id]
 const suffix=parts?' · '+parts.map(n=>rows[n][i]).join(' · ')+' '+rows[47][i]:''
 const lead=rows[info[id]][i]
 if(parts)return rows[section[id]][i]+suffix+'. '+lead
 if(id==='index')return rows[254][i]+'. '+lead
 if(id==='contacts')return lead+' · +7 (4012) 972-377 · '+rows[255][i]
 if(id==='booking')return lead+' '+rows[329][i]+' '+rows[331][i]+' · '+rows[332][i]
 if(id==='rooms')return rows[28][i]+' · '+rows[46][i]+' '+rows[47][i]+'. '+lead
 if(id==='services')return lead+' '+rows[110][i]
 if(id==='guests')return rows[221][i]+' '+rows[113][i]
 return lead
}
function roomSchema(i,id,f,src){
 const [area,capacity]={'single-room':[18,1],'double-room':[24,3],'comfort-room':[28,2]}[id]
 const name=rows[section[id]][i],canonical=url(i,f)
 const image=src.match(/<img src="(assets\/room-[\w.-]+)"/)?.[1]
 const hotel={'@type':'Hotel','@id':'https://ranepa-hotel.ru/#hotel',name:brand[i],url:url(i,'index.html')}
 const room={'@type':'HotelRoom','@id':url(0,f)+'#room',name,url:canonical,
   description:rows[info[id]][i],containedInPlace:hotel,
   image:image?new URL(image,canonical).href:undefined,
   floorSize:{'@type':'QuantitativeValue',minValue:area,unitCode:'MTK'},
   occupancy:{'@type':'QuantitativeValue',maxValue:capacity,minValue:1}}
 const trail=[[brand[i],'index.html'],[rows[section.rooms][i],'rooms.html'],[name,f]]
 const crumbs={'@type':'BreadcrumbList',itemListElement:trail.map(([label,path],idx)=>({
   '@type':'ListItem',position:idx+1,name:label,item:url(i,path)
 }))}
 return '<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@graph':[room,crumbs]}).replaceAll('<','\\u003c')+'</script>'
}
function hotelSchema(i){
 const hotel={'@context':'https://schema.org','@type':'Hotel','@id':'https://ranepa-hotel.ru/#hotel',
  name:brand[i],alternateName:brand[0],url:url(i,'index.html'),image:'https://ranepa-hotel.ru/assets/hotel-hero.webp',
  telephone:'+74012972377',email:'khotel-zf@ranepa.ru',numberOfRooms:69,checkinTime:'14:00',checkoutTime:'12:00',
  address:{'@type':'PostalAddress',streetAddress:rows[35][i],addressLocality:rows[78][i],addressCountry:'RU'},
  geo:{'@type':'GeoCoordinates',latitude:54.7327003,longitude:20.5538006}}
 return '<script type="application/ld+json">'+JSON.stringify(hotel)+'</script>'
}
const dictionary=new Map(rows.map(r=>[r[0],r]))
function translate(input,i){
 const key=input.trim().replace(/ →$/,'')
 const row=dictionary.get(key)
 return row?input.replace(key,()=>escape(row[i])):input
}
function picker(i,f){
 const options=titles.map((title,j)=>'<option value="'+file(j,f)+'" lang="'+labels[j]+'"'+(j===i?' selected':'')+'>'+title+'</option>').join('')
 return '<label class="locale-picker"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M3 9h18M3 15h18"/></svg><span aria-hidden="true">'+(i===4?'中文':langs[i].toUpperCase())+'</span><select aria-label="'+language[i]+'">'+options+'</select></label>'
}
// Match the search snippet, visible heading and next step on each localized page.
const tripPages={
 rooms:[
  ['Номера и цены','Rooms and rates','Zimmer und Preise','Pokoje i ceny','房型与价格'],
  ['Номера в Калининграде на одного, двоих и троих','Rooms for one to three guests in Kaliningrad','Zimmer für 1 bis 3 Gäste in Kaliningrad','Pokoje dla 1–3 osób w Kaliningradzie','加里宁格勒酒店客房，可住1至3人'],
  ['Едете втроём? В двухместном номере категории «Стандарт» можно запросить дополнительную кровать. Уточните её стоимость и наличие перед бронированием.','Travelling as a party of three? An extra bed is available on request in a standard double or twin. Check availability and the extra charge before booking.','Zu dritt in Kaliningrad? Im Standard-Doppelzimmer ist auf Anfrage ein Zustellbett möglich. Bitte klären Sie Verfügbarkeit und Aufpreis vor der Buchung.','Podróżujecie we troje? W standardowym pokoju dwuosobowym można zamówić dostawkę. Przed rezerwacją zapytaj o dostępność i dopłatę.','三人同行可申请在标准双人房加床。预订前请向前台确认是否可加床及费用。'],
  'double-room.html',49],
 services:[
  ['Парковка, кафе и услуги','Parking, dining and services','Parken, Café und Service','Parking, kawiarnia i usługi','停车、餐饮与服务'],
  ['Гостиница с парковкой и кафе в Калининграде','Kaliningrad hotel with parking and breakfast options','Hotel mit Parkplatz und Frühstücksangebot in Kaliningrad','Hotel z parkingiem i śniadaniem w Kaliningradzie','加里宁格勒提供停车和早餐服务的酒店'],
  ['Гостевая парковка стоит 300 ₽ в сутки. Наличие мест уточните на стойке. Завтрак в кафе с 08:00 до 10:00 оплачивается отдельно.','Guest parking costs 300 ₽ per day. Ask reception about spaces. Breakfast is served in the café from 08:00 to 10:00 for an extra charge.','Parken kostet 300 ₽ pro Tag. Freie Plätze erfragen Sie an der Rezeption. Frühstück gibt es im Café von 08:00 bis 10:00 Uhr gegen Aufpreis.','Parking kosztuje 300 ₽ za dobę. O wolne miejsca zapytaj w recepcji. Kawiarnia serwuje śniadania od 08:00 do 10:00 za dodatkową opłatą.','住客停车费为每天300卢布，车位请向前台确认。咖啡厅每天08:00至10:00供应早餐，费用另计。'],
  'contacts.html',37],
 offers:[
  ['Тарифы для групп и командировок','Group and business stays','Gruppen- und Geschäftsreisen','Pobyty grupowe i służbowe','团体与商务住宿'],
  ['Гостиница для групп и командировок в Калининграде','Group accommodation and business stays in Kaliningrad','Hotel für Gruppen und Geschäftsreisen in Kaliningrad','Noclegi dla grup i osób w podróży służbowej w Kaliningradzie','加里宁格勒团体住宿与商务出差酒店'],
  ['Для спортивной команды или делегации сообщите даты и число гостей. Администратор подберёт номера и подтвердит условия тарифа.','For a sports team or delegation, tell reception your dates and group size. The hotel will help arrange rooms and confirm the rate conditions.','Für Sportteams und Delegationen benötigt die Rezeption Reisedaten und Gästezahl. Sie hilft bei der Zimmerwahl und bestätigt die Tarifbedingungen.','Drużyny sportowe i delegacje prosimy o podanie dat oraz liczby osób. Recepcja pomoże dobrać pokoje i potwierdzi warunki taryfy.','运动队或代表团请向前台提供入住和离店日期及人数，前台将协助安排客房并确认适用房价和条件。'],
  'contacts.html',9],
 guests:[
  ['Заезд, выезд и проживание','Check-in, check-out and your stay','Anreise, Abreise und Aufenthalt','Zameldowanie i pobyt','入住与退房须知'],
  ['Ранний заезд и поздний выезд в гостинице в Калининграде','Early check-in and late check-out in Kaliningrad','Früher Check-in und später Check-out in Kaliningrad','Wcześniejsze zameldowanie i późniejsze wymeldowanie w Kaliningradzie','加里宁格勒酒店提前入住和延迟退房须知'],
  ['Заезд с 14:00, выезд до 12:00. Ранний заезд и поздний выезд согласуйте с администратором. Камера хранения работает круглосуточно.','Check in from 14:00 and check out by 12:00. Ask reception about early arrival or late departure. Luggage storage is open 24 hours.','Check-in ab 14 Uhr, Check-out bis 12 Uhr. Frühere Anreise oder spätere Abreise bitte vorab absprechen. Gepäckaufbewahrung rund um die Uhr.','Zameldowanie od 14:00, wymeldowanie do 12:00. Inne godziny uzgodnij z recepcją. Przechowalnia bagażu jest czynna całą dobę.','14:00起入住，12:00前退房。如需提前入住或延迟退房，请事先与前台确认。全天提供行李寄存服务。'],
  'contacts.html',9]
}
function pageHeading(text){return '<h1 style="color:var(--navy);font-size:clamp(28px,4vw,50px);line-height:1.12;letter-spacing:-.035em;margin:0 0 18px;font-weight:620;overflow-wrap:anywhere;text-wrap:balance">'+escape(text)+'</h1>'}
const travelHeadings={
 contacts:['Как добраться до гостиницы','Getting to the hotel','Anfahrt zum Hotel','Jak dojechać do hotelu','如何到达酒店'],
 news:['Что посмотреть в Калининграде и как спланировать поездку','Things to do in Kaliningrad and travel tips','Kaliningrad entdecken und die Reise planen','Co zobaczyć w Kaliningradzie i jak zaplanować podróż','加里宁格勒景点与旅行指南']
}
function travelPage(html,id,i){
 const heading=travelHeadings[id][i]
 const title=escape((id==='contacts'?heading+' · '+rows[254][i]:heading)+' | '+(i?brand[i]:'Академическая'))
 const description=escape(id==='contacts'?rows[254][i]+'. '+rows[255][i]+' · +7 (4012) 972-377':
 ['Что посмотреть в Калининграде в первый день, как подготовиться к командировке и заселению. Советы гостям гостиницы «Академическая».','Plan your first day in Kaliningrad, organise a business trip and prepare for your stay at Hotel Akademicheskaya.','Tipps für den ersten Tag in Kaliningrad, Geschäftsreisen und Ihren Aufenthalt im Hotel Akademicheskaya.','Jak spędzić pierwszy dzień w Kaliningradzie, zaplanować podróż służbową i przygotować się do pobytu w hotelu Akademicheskaya.','加里宁格勒首日游览建议、商务出行及学府酒店入住指南。'][i])
 return html.replace(/<h2>[^<]+<\/h2>/,pageHeading(heading))
  .replace(/<title>.*?<\/title>/,'<title>'+title+'</title>')
  .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*"/g,(_,prefix)=>prefix+description+'"')
  .replace(/(<meta property="og:title" content=")[^"]*"/g,(_,prefix)=>prefix+title+'"')
}
function structured(data){
 return '<script type="application/ld+json">'+JSON.stringify(data).replaceAll('<','\\u003c')+'</script>'
}
function galleryData(html,i,f){
 const photos=new Map()
 for(const [tag] of html.matchAll(/<img\b[^>]*>/g)){
   const src=tag.match(/\bsrc="(assets\/gallery\/\d+\.webp)"/)?.[1]
   const caption=tag.match(/\balt="([^"]+)"/)?.[1]
   if(!src||!caption)continue
   photos.set(src,{'@type':'ImageObject',contentUrl:new URL(src,url(i,f)).href,caption:caption.replaceAll('&amp;','&').replaceAll('&quot;','"')})
 }
 if(!photos.size)return ''
 return structured({'@context':'https://schema.org','@type':'ImageGallery',name:rows[59][i],url:url(i,f),inLanguage:labels[i],about:{'@id':url(0,'index.html')+'#hotel'},image:[...photos.values()]})
}
function localArticle(src,i,f){
 const original=src.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1]
 if(!original)return ''
 const article=JSON.parse(original)
 if(article['@type']!=='Article')return ''
 const canonical=url(i,f)
 const summary=src.match(/<p class="intro">([^<]+)/)?.[1]||article.description
 return structured({...article,headline:dictionary.get(article.headline)?.[i]||article.headline,description:dictionary.get(summary)?.[i]||summary,inLanguage:labels[i],url:canonical,mainEntityOfPage:canonical,publisher:{'@type':'Organization',name:brand[i]}})
}
function tripPage(html,id,i){
 const [head,titles,copy,target,label]=tripPages[id]
 const title=escape(titles[i]+' | '+(i?brand[i]:'Академическая'))
 const intro=escape(copy[i])
 const description=id==='rooms'?escape([
  'Номера в Калининграде '+rows[46][i]+' за сутки. Сравните цены и фото. Для третьего гостя в двухместном номере можно запросить дополнительную кровать.',
  'Rooms in Kaliningrad. '+rows[46][i]+' per night. Compare prices and photos. An extra bed for a third guest is available on request.',
  'Zimmer in Kaliningrad. '+rows[46][i]+' pro Nacht. Preise und Fotos vergleichen. Zustellbett für eine dritte Person auf Anfrage.',
  'Pokoje w Kaliningradzie. '+rows[46][i]+' za noc. Porównaj ceny i zdjęcia. Dostawka dla trzeciej osoby na życzenie.',
  '加里宁格勒酒店客房每晚'+rows[46][i]+'。查看房价和照片。三人入住标准双人房可申请加床。'
 ][i]):intro
 const link='<a style="color:var(--navy);text-decoration:underline;text-underline-offset:3px" href="'+file(i,target)+'">'+escape(rows[label][i])+' →</a>'
 const heading=pageHeading(head[i])
 html=html.replace(/<title>.*?<\/title>/,'<title>'+title+'</title>')
  .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*"/g,(_,prefix)=>prefix+description+'"')
  .replace(/(<meta property="og:title" content=")[^"]*"/g,(_,prefix)=>prefix+title+'"')
  .replace(/<h2>[^<]+<\/h2>/,heading)
 if(id==='guests'){
   const qs=['Какой номер выбрать на троих?','Which room sleeps three?','Welches Zimmer eignet sich für drei Gäste?','Jaki pokój wybrać dla trzech osób?','三人同行适合哪种房型？']
   const room='<details><summary>'+qs[i]+'</summary><p>'+escape(tripPages.rooms[2][i])+' '+linkToRoom(i)+'</p></details>'
   return html.replace('</p></details>',' '+link+'</p></details>'+room)
 }
 return html.replace(/<p class="intro">([^<]*)<\/p>/,(_,old)=>'<p class="intro">'+(id==='rooms'?old+' ':'')+intro+' '+link+'</p>')
}
function linkToRoom(i){
 return '<a href="'+file(i,'double-room.html')+'" style="text-decoration:underline">'+escape(rows[49][i])+' →</a>'
}

function cinema(html,i,settings){
 const watch=['Смотреть','Watch','Ansehen','Obejrzyj','播放'][i]
 const videoLabel=['Видео о гостинице','Hotel video','Hotelvideo','Wideo o hotelu','酒店视频'][i]
 const failed=['Видео не загрузилось. Проверьте соединение и попробуйте ещё раз.','Unable to load the video. Please try again.','Video konnte nicht geladen werden. Bitte erneut versuchen.','Nie udało się odtworzyć wideo. Spróbuj ponownie.','视频加载失败，请重试。'][i]
 const close=['Закрыть','Close','Schließen','Zamknij','关闭'][i]
 if(settings.film===false||!html.includes('<div class="hero-photo">'))return html
 const button='<button type="button" class="flight-open" data-flight="assets/flight.mp4" aria-haspopup="dialog" aria-controls="flight-view" hidden>'+watch+' <time datetime="PT38S">0:38</time></button>'
 const player='<dialog id="flight-view" aria-label="'+videoLabel+'"><button type="button" autofocus aria-label="'+close+'">×</button><video controls playsinline preload="none" lang="ru" aria-label="'+brand[i]+'"></video><p hidden>'+failed+'</p></dialog>'
 return html.replace('<div class="hero-photo">','<div class="hero-photo">'+button).replace('</body>',player+'</body>')
}
async function hotelSettings(dir){
 let raw
 try{raw=await readFile(join(dir,'assets/studio.json'),'utf8')}catch(e){if(e.code==='ENOENT')return {};throw e}
 const options=JSON.parse(raw).pages?.index?.hotel||{}
 for(const [key,value] of Object.entries(options.prices||{})){
   const [plan,room,period]=key.split('.')
   if(!/^[a-z0-9]+\.[a-z]+\.[012]$/.test(key)||!Object.hasOwn(rates,plan)||!Object.hasOwn(rates[plan],room)||!Number.isInteger(value)||value<1||value>1000000)throw Error('Проверьте цену '+key)
 }
 for(const item of options.answers||[]){
   if(!langs.includes(item.lang)||![item.question,item.answer].every(v=>typeof v==='string'&&v.trim()&&v.length<=600))throw Error('Проверьте вопрос и ответ консьержа')
 }
 for(const item of options.translations||[]){
   if(!langs.slice(1).includes(item.lang)||![item.original,item.translation].every(v=>typeof v==='string'&&v.trim()&&v.length<=2000))throw Error('Проверьте перевод')
 }
 return options
}
function customCopy(html,settings,i){
 const answers=(settings.answers||[]).filter(a=>a.lang===langs[i])
 if(answers.length)html=html.replace('</head>',()=>'<meta name="hotel-answers" content="'+escape(JSON.stringify(answers))+'"></head>')
 if(settings.prices&&Object.keys(settings.prices).length){
   const prices=settings.prices
   for(const kind of ['single','double','comfort']){
     const old=Math.min(...rates.standard[kind])
     const price=Math.min(...rates.standard[kind].map((p,n)=>prices['standard.'+kind+'.'+n]??p))
     if(price===old)continue
     const pattern=String(old).replace(/(\d)(\d{3})$/,'$1[ ,.\\u00a0\\u202f]?$2')
     html=html.replace(new RegExp('(?<![0-9])'+pattern+'(?=[ \\u00a0\\u202f]*₽)','g'),'@@hotel_'+kind+'_'+price+'@@')
   }
   html=html.replace(/@@hotel_[a-z]+_(\d+)@@/g,(_,n)=>Number(n).toLocaleString(labels[i]))
   html=html.replace('</head>',()=>'<meta name="hotel-prices" content="'+escape(JSON.stringify(prices))+'"></head>')
 }
 return html
}
export async function localize(dir){
 const settings=await hotelSettings(dir)
 const overrides=(settings.translations||[]).map(t=>[langs.indexOf(t.lang),t.original.trim(),t.translation.trim()])
 const names=await readdir(dir)
 if(!names.includes('index.html')||!(await readFile(join(dir,'index.html'),'utf8')).includes('hotel-brand-wide.svg'))return
 const files=new Set(names.filter(f=>f.endsWith('.html')&&(Object.hasOwn(section,f.slice(0,-5))||/^news-[a-z0-9-]+\.html$/.test(f))))
 const extra=[]
 for(const f of files){
   const src=await readFile(join(dir,f),'utf8')
   if(src.includes('class="locale-picker"'))continue
   const id=f.slice(0,-5)
   const alternates=labels.map((l,j)=>'<link rel="alternate" hreflang="'+l+'" href="'+url(j,f)+'">').join('')+'<link rel="alternate" hreflang="x-default" href="'+url(0,f)+'">'
   for(const [i,lang] of langs.entries()){
     let html=src
     if(i){
       const copy=Object.fromEntries(runtime.map(n=>[rows[n][0],rows[n][i]]))
       const article=id.startsWith('news-')
       const title=article?translate(src.match(/<h1[^>]*>([^<]+)/)?.[1]||'Новости',i):rows[section[id]][i]
       const description=article?translate(src.match(/<p class="intro">([^<]+)/)?.[1]||'Новости',i):searchCopy(id,i)
       const local=!article&&!['privacy','feedback','news','about'].includes(id)
       const pageTitle=id==='index'?landing[i]:(i===4&&local?'加里宁格勒':'')+title+(local?geo[i]:'')+' | '+brand[i]
       const canonical=url(i,f)
       html=html.replace(/<html\b[^>]*>/,'<html lang="'+labels[i]+'" data-reviews-mode="snapshot">')
          .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g,'')
          .replace(/<title>.*?<\/title>|<meta (?:name="description"|property="og:(?:title|description|url|locale)")[^>]*>|<link rel="canonical"[^>]*>/g,'')
          .replace('</head>',()=>'<meta name="hotel-labels" content="'+escape(JSON.stringify(copy))+'"><title>'+escape(pageTitle)+'</title><meta name="description" content="'+escape(description)+'"><link rel="canonical" href="'+canonical+'"><meta property="og:url" content="'+canonical+'"><meta property="og:locale" content="'+regions[i]+'"><meta property="og:title" content="'+escape(pageTitle)+'"><meta property="og:description" content="'+escape(description)+'"></head>')
          .replace(/<script[^>]*src="assets\/live-news.mjs[^"]*"><\/script>/g,'')
       const start=html.indexOf('<body')
       html=html.slice(0,start)+html.slice(start)
         .replace(/>([^<>]+)</g,(_,s)=>'>'+translate(s,i)+'<')
         .replace(/(aria-label|alt|placeholder|title|data-room)="([^"]+)"/g,(_,attr,v)=>attr+'="'+translate(v,i)+'"')
         .replace(/href="([a-z0-9-]+\.html)(?=["#?])/g,(m,target)=>files.has(target)?'href="'+file(i,target):m)
         .replace('id="review-list"','id="review-list" lang="ru"')

       if(f!=='feedback.html')extra.push('<url><loc>'+canonical+'</loc></url>')
     }
     if(Object.hasOwn(tripPages,id))html=tripPage(html,id,i)
     if(Object.hasOwn(travelHeadings,id))html=travelPage(html,id,i)
     if(i&&overrides.length){
       const phrases=new Map(overrides.filter(([lang])=>lang===i).map(([,k,v])=>[k,v]))
       html=html.replace(/>([^<>]+)</g,(full,t)=>phrases.has(t.trim())?'>'+escape(phrases.get(t.trim()))+'<':full)
     }
     if(id==='index')html=cinema(html,i,settings)
     html=customCopy(html,settings,i)
     const social=regions.filter((_,idx)=>idx!==i).map(region=>'<meta property="og:locale:alternate" content="'+region+'">').join('')
     const schema=id==='index'||id==='contacts'?hotelSchema(i):roomMeta[id]?roomSchema(i,id,f,src):id==='gallery'?galleryData(html,i,f):i&&id.startsWith('news-')?localArticle(src,i,f):''
     if(!html.includes('property="og:locale"'))html=html.replace('</head>','<meta property="og:locale" content="'+regions[i]+'"></head>')
     html=html.replace('</head>',alternates+schema+social+(html.includes('assets/guest.css')?'':'<link rel="stylesheet" href="assets/guest.css?v=world-2">')+'<script type="module" src="assets/guest.mjs?v=trip-3"></script><link rel="stylesheet" href="assets/motion.css?v=glass-1"><script type="module" src="assets/motion.mjs?v=1"></script></head>')
     .replace('assets/site.js?v=hourly-1','assets/site.js?v=greeting-hours-1')
     if(id!=='feedback'){
       html=html.replace(/<meta http-equiv="Content-Security-Policy"[^>]+>/,policy=>{
         const host=' https://mc.yandex.ru'
         const tagged=policy.replace("script-src 'self'","script-src 'self'"+host).replace("img-src 'self'","img-src 'self'"+host)
         return tagged.includes('connect-src ')?tagged.replace("connect-src 'self'","connect-src 'self'"+host):tagged.replace("default-src 'self';","default-src 'self'; connect-src 'self'"+host+';')
       }).replace('</head>','<link rel="stylesheet" href="assets/trip.css?v=3"><script type="module" src="assets/metrics.mjs?v=1"></script></head>')
     }
     if(id==='guests'){
       const tips=[
        [['Вечер на острове Канта','An evening on Kant Island','Ein Abend auf der Kant-Insel','Wieczór na Wyspie Kanta','康德岛的傍晚'][i],
        ['Если до ужина остался час, начните у Кафедрального собора. Обойдите его со стороны реки, а затем пройдите вдоль набережной к Медовому мосту. С моста удобно снять собор целиком. Если темнеет, начните с моста, чтобы застать последние минуты дневного света.',
        'An hour before dinner? Start at the cathedral, walk around the riverside façade and follow the embankment to Honey Bridge. From the bridge you can fit the whole cathedral in a photo. At dusk, start on the bridge to catch the last daylight.',
        'Noch eine Stunde bis zum Abendessen? Gehen Sie vom Dom an der Flussseite entlang zur Honigbrücke. Von dort passt der ganze Dom aufs Foto. In der Dämmerung lohnt es sich, an der Brücke zu beginnen, um das letzte Tageslicht zu nutzen.',
        'Masz godzinę do kolacji? Zacznij przy katedrze, obejdź ją od strony rzeki i idź nabrzeżem do Mostu Miodowego. Z mostu zmieścisz w kadrze całą katedrę. O zmierzchu zacznij od mostu, żeby wykorzystać ostatnie chwile dziennego światła.',
        '晚餐前还有一个小时？从大教堂出发，绕到临河的一侧，沿河岸走到蜂蜜桥。从桥上可以拍到教堂全景。天色渐暗时，建议先去桥上，赶在日落前拍照。'][i]],
        [['У Верхнего озера в переменчивую погоду','Upper Lake in changing weather','Am Oberteich bei wechselhaftem Wetter','Nad Jeziorem Górnym przy zmiennej pogodzie','天气多变时的上湖之行'][i],
        ['Поставьте на карте точку «Музей янтаря». Музей находится в башне Дона у Верхнего озера. В сухую погоду начните с прогулки у воды. Для короткого маршрута пройдите по берегу 15 минут и вернитесь к башне. Если идёт дождь, сначала загляните в музей. Перед поездкой проверьте часы работы и время последнего входа.',
         'Set your destination to the Amber Museum in Dohna Tower beside Upper Lake. If the weather is dry, walk along the shore for 15 minutes and return to the tower. If it rains, visit the museum first. Check opening hours and last admission before you leave.',
         'Wählen Sie als Ziel das Bernsteinmuseum im Dohnaturm am Oberteich. Bei trockenem Wetter gehen Sie eine Viertelstunde am Ufer entlang und kehren dann zum Turm zurück. Bei Regen beginnen Sie im Museum. Prüfen Sie vor der Abfahrt die Öffnungszeiten und den letzten Einlass.',
         'Wybierz na mapie Muzeum Bursztynu w baszcie Dohna nad Jeziorem Górnym. Jeśli nie pada, idź brzegiem przez kwadrans i wróć do baszty. W deszczu zacznij od muzeum. Przed wyjazdem sprawdź godziny otwarcia i porę ostatniego wejścia.',
         '在地图上搜索琥珀博物馆。博物馆位于上湖畔的多纳塔内。天气晴好时，沿湖岸步行约十五分钟，再原路返回塔楼。下雨时可以先参观博物馆。出发前请确认开放时间和最晚入馆时间。'][i]]
       ]
       const guide=tips.map(([title,body])=>'<details class="city-tip"><summary>'+title+'</summary><p>'+body+'</p></details>').join('')
       html=html.replace(/(<section [^>]*id="city"[^>]*>[\s\S]*?)(<\/div><\/section>)/,(_,a,b)=>a+guide+b)
     }
     html=publicReviewsAsset(html)
     if(i&&html.includes('id="review-list"'))html=html.replace(/<div [^>]*id="review-list"/,tag=>'<p class="muted">'+rows[363][i]+'</p>'+tag)
     if(f==='feedback.html')html=html.replace('<main>','<main>'+picker(i,f))
     else html=html.replace('</nav><a class="btn"','</nav>'+picker(i,f)+'<a class="btn"')
     if(!html.includes('class="locale-picker"'))throw Error('Missing language control on '+f)
     await writeFile(join(dir,file(i,f)),html)
   }
 }
 if(names.includes('sitemap.xml')){
   const map=await readFile(join(dir,'sitemap.xml'),'utf8')
   await writeFile(join(dir,'sitemap.xml'),map.replace('</urlset>',extra.join('\n')+'\n</urlset>'))
 }
 if(['index','guests','rooms','contacts','services','offers'].every(id=>files.has(id+'.html'))&&names.includes('sitemap.xml'))await weekend(dir,{file,langs,brand,settings,pageHeading})
 console.log('Hotel languages:',files.size,'pages in',langs.join(', '))
}
