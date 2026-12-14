import {activate,validate,ordered,render} from './news.mjs?v=album3'
activate(document)
async function load(){
 const r=await fetch('https://academia-hotel-studio.aderpil21.workers.dev/feed',{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(6000)})
 if(!r.ok)return
 const filter=new URLSearchParams(location.search).get('tag')
 const posts=ordered(validate(await r.json())).filter(p=>!filter||p.tags?.split(',').some(t=>t.trim()===filter))
 const grid=document.querySelector('.news-grid')
 const id=new URLSearchParams(location.search).get('article')||location.pathname.match(/\/news-([a-z0-9-]+)\.html$/)?.[1]
 if(id){
 const post=posts.find(p=>p.id===id)
 const wrap=document.querySelector('main .wrap')
 if(!wrap)return
 wrap.innerHTML=post?render(post,true):'<p>Публикация снята</p><a href="news.html">Все новости</a>'
 activate(wrap)
 document.title=(post?.title||'Новости')+' | Академическая'
 }else if(grid){
 if(filter){
  const back=document.createElement('a')
  back.href='news.html';back.textContent='← Все новости · Выбран тег «'+filter.slice(0,180)+'»'
  grid.before(back)
 }
 grid.innerHTML=posts.map(p=>render(p).replace('href="news-'+p.id+'.html"','href="news.html?article='+p.id+'"')).join('')||'<p>Пока нет публикаций</p>'
 }
}
load().catch(()=>{})
