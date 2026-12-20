const film=document.querySelector('[data-flight]')
if(film){
 film.hidden=false
 const dialog=document.getElementById('flight-view')
 const player=dialog.querySelector('video')
 const close=dialog.querySelector('button')
 const error=dialog.querySelector('p')
 const release=()=>{
   player.pause()
   player.removeAttribute('src')
   player.load()
   error.hidden=true
 }
 film.addEventListener('click',()=>{
   dialog.showModal()
   player.src=film.dataset.flight
   player.play().catch(()=>{ /* Native controls remain available if playback requires a second gesture. */ })
 })
 player.addEventListener('error',()=>{if(player.hasAttribute('src'))error.hidden=false})
 close.onclick=()=>dialog.close()
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()})
 dialog.addEventListener('close',()=>{release();film.focus({preventScroll:true})})
 window.addEventListener('pagehide',()=>{if(dialog.open){dialog.close();release()}})
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const header=document.querySelector('.header')
const facade=document.querySelector('.home-hero .hero-photo img')
const fine=matchMedia('(min-width: 960px) and (pointer:fine)')
let pending=false
function refresh(){
 pending=false
 header?.classList.toggle('hotel-scrolled',scrollY>24)
 if(facade)facade.style.setProperty('--shift',(!reduced.matches&&fine.matches?Math.min(11,Math.max(0,scrollY)*.035):0)+'px')
}
function queue(){if(!pending){pending=true;requestAnimationFrame(refresh)}}
addEventListener('scroll',queue,{passive:true})
reduced.addEventListener('change',queue)
fine.addEventListener('change',queue)
refresh()
if('IntersectionObserver' in window){
 const observer=new IntersectionObserver(entries=>{
   for(const e of entries){
     if(!e.isIntersecting)continue
     observer.unobserve(e.target)
     if(!reduced.matches&&e.target.animate&&e.boundingClientRect.top>0)
       e.target.animate([{opacity:.55,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:420,easing:'cubic-bezier(.2,.7,.25,1)'})
   }
 },{rootMargin:'0px 0px -3% 0px'})
 for(const node of document.querySelectorAll('main .section h2,main .room,main .feature,main .place')){
   if(node.getBoundingClientRect().top>innerHeight)observer.observe(node)
 }
}

const replies=JSON.parse(document.querySelector('meta[name="hotel-answers"]')?.content||'[]')
const normalize=s=>s.trim().toLowerCase().replace(/[?!.。！？]+$/u,'').trim()
if(replies.length)document.querySelector('#chat-form')?.addEventListener('submit',e=>{
 const field=document.querySelector('#chat-input'),log=document.querySelector('#messages')
 const item=replies.find(x=>normalize(x.question)===normalize(field.value))
 if(!item||!log)return
 e.preventDefault();e.stopImmediatePropagation()
 document.querySelector('#chat').classList.remove('intro')
 for(const [text,css] of [[field.value,'bubble user arriving'],[item.answer,'bubble arriving']]){
   const b=document.createElement('div')
   b.className=css;b.textContent=text;log.append(b)
 }
 field.value='';field.dispatchEvent(new Event('input',{bubbles:true}))
 log.scrollTop=log.scrollHeight
},true)
