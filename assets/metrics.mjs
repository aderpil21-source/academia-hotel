import {locale,page} from './locale.mjs'
const container=document.querySelector('.footer-links')
if(container&&location.hostname==='ranepa-hotel.ru'){
 const i=['ru','en','de','pl','zh'].indexOf(locale)
 const key='hotel:analytics-1'
 const label=['Аналитика','Analytics','Analyse','Analityka','分析设置'][i]
 let enabled=false
 const box=document.createElement('dialog')
 box.className='metric-choice';box.setAttribute('aria-label',label)
 const button=(root,text,fn)=>{
   const b=document.createElement('button')
   b.type='button';b.textContent=text;b.onclick=fn;root.append(b)
   return b
 }
 const info=document.createElement('p')
 info.textContent=['Разрешить Яндекс Метрике использовать cookie для статистики посещений и переходов к бронированию?','Allow Yandex Metrica cookies to count visits and booking clicks?','Cookies von Yandex Metrica für Besuchsstatistik und Buchungsklicks erlauben?','Zezwolić Yandex Metrica na używanie plików cookie do statystyk wizyt i kliknięć rezerwacji?','允许 Yandex Metrica 使用 Cookie 统计访问量及预订链接点击量吗？'][i]
 const link=document.createElement('a')
 link.href=page('privacy.html');link.textContent=['Подробнее','Details','Details','Szczegóły','详情'][i]
 info.append(' ',link);box.append(info)
 const id=115198662
 function start(){
   if(enabled)return
   enabled=true
   const ym=window.ym=window.ym||function(){(ym.a=ym.a||[]).push(arguments)}
   ym.l=Date.now()
   ym(id,'init',{webvisor:false,clickmap:false,trackLinks:false,accurateTrackBounce:false,sendTitle:false,url:location.origin+location.pathname,referrer:document.referrer?new URL(document.referrer).origin:''})
   const script=document.createElement('script')
   script.src='https://mc.yandex.ru/metrika/tag.js';script.async=true;script.referrerPolicy='origin';document.head.append(script)
   document.addEventListener('click',e=>{
     const a=e.target.closest('a')
     if(!enabled||!a)return
     if(a.hostname==='gostinicza-akademicheskaya.bookonline24.ru'&&a.closest('dialog'))ym(id,'reachGoal','booking_handoff')
     if(a.protocol==='tel:')ym(id,'reachGoal','reception_call')
   },true)
 }
 function choose(ok){
   try{localStorage.setItem(key,ok?'yes':'no')}catch{}
   box.close()
   if(ok)start()
   else if(enabled){enabled=false;window.ym?.(id,'destruct');location.reload()}
 }
 button(box,['Разрешить','Allow','Zulassen','Zezwól','允许'][i],()=>choose(true))
 button(box,['Отклонить','Decline','Ablehnen','Odrzuć','拒绝'][i],()=>choose(false))
 document.body.append(box)
 const open=button(container,label,()=>box.showModal())
 open.className='metrics-link'
 let choice
 try{choice=localStorage.getItem(key)}catch{}
 if(choice==='yes')start()
 else if(!choice){
   const consent=document.createElement('div')
   consent.className='metric-choice metric-inline'
   consent.append(info.cloneNode(true))
   for(const action of box.querySelectorAll('button'))button(consent,action.textContent,()=>action.click())
   box.addEventListener('close',()=>consent.remove())
   for(const b of consent.querySelectorAll('button'))b.addEventListener('click',()=>consent.remove())
   document.querySelector('.foot').before(consent)
 }
}