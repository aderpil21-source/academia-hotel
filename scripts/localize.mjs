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
export async function localize(dir){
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
     const social=regions.filter((_,idx)=>idx!==i).map(region=>'<meta property="og:locale:alternate" content="'+region+'">').join('')
     const schema=id==='index'||id==='contacts'?hotelSchema(i):roomMeta[id]?roomSchema(i,id,f,src):''
     if(!html.includes('property="og:locale"'))html=html.replace('</head>','<meta property="og:locale" content="'+regions[i]+'"></head>')
     html=html.replace('</head>',alternates+schema+social+(html.includes('assets/guest.css')?'':'<link rel="stylesheet" href="assets/guest.css?v=world-2">')+'<script type="module" src="assets/guest.mjs?v=world-1"></script></head>')
     .replace('assets/site.js?v=hourly-1','assets/site.js?v=world-1')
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
 console.log('Hotel languages:',files.size,'pages in',langs.join(', '))
}
