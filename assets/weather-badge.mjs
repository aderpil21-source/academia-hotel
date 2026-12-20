import {atHour} from './hotel-weather.mjs?v=hourly-1'

const hour=3600000
export function attachWeatherBadge(chat){
 const heading=chat?.querySelector('.chat-head > div')
 if(!heading)return ()=>{}
 const badge=document.createElement('span')
 badge.className='chat-temperature'
 badge.hidden=true
 badge.setAttribute('role','img')
 badge.innerHTML='<svg aria-hidden="true" focusable="false" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></svg><span></span>'
 heading.after(badge)
 const cloud='<path d="M6 16a4 4 0 0 1-.2-8 6.2 6.2 0 0 1 11.9 1A3.5 3.5 0 1 1 18 16Z"/>'
 const sun='<g stroke="#ffda91"><circle cx="12" cy="12" r="4.6"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></g>'
 const moon='<path stroke="#ffda91" d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z"/>'
 const layer='<g transform="translate(0 8) scale(.8)" fill="var(--navy)">'+cloud+'</g>'
 const partial=light=>'<g transform="translate(9 0) scale(.6)">'+light+'</g>'+layer
 const icons={sun,moon,cloud:'<g transform="translate(0 2)">'+cloud+'</g>',cloudSun:partial(sun),cloudMoon:partial(moon),
   fog:'<path d="M4 6h13M6 10h15M3 14h15M7 18h13"/>',
   rain:cloud+'<path d="m8 19-1 2m6-2-1 2m6-2-1 2"/>',
   sleet:cloud+'<path d="m7 19-1 2m6-1h.1m6-1-1 2"/>',
   snow:'<path d="M12 2v20M9 4l3 3 3-3M9 20l3-3 3 3M3.3 7l17.4 10M4 11l4-1-1-4m13 7-4 1 1 4M3.3 17 20.7 7M7 18l1-4-4-1M17 6l-1 4 4 1"/>',
   storm:cloud+'<path fill="var(--navy)" stroke="#ffda91" d="m14 11-5 6h4l-2 5 6-7h-5z"/>'}

 let data, timer, loading=false, nextFetch=0
 function refreshWeather(){
   clearTimeout(timer)
   if(chat.hidden||document.hidden)return
   const now=Date.now()
   const boundary=now-now%hour+hour
   const weather=atHour(data,now)
   badge.hidden=!weather
   if(weather){
     const label=document.documentElement.lang==='ru'?'У гостиницы '+weather.degrees+', '+weather.label.toLowerCase():weather.degrees+' '+weather.icon
     if(badge.getAttribute('aria-label')!==label){
       badge.firstElementChild.innerHTML=icons[weather.icon]
       badge.lastElementChild.textContent=weather.degrees
       badge.setAttribute('aria-label',label)
     }
   }
   if(loading)return
   if(now<nextFetch){
     timer=setTimeout(refreshWeather,Math.min(boundary,nextFetch)-now)
     return
   }
   loading=true
   nextFetch=boundary
   fetch(new URL('./hotel-weather.json',import.meta.url),{cache:'no-cache',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(4500)})
     .then(r=>r.ok?r.json():null)
     .then(fresh=>{if(atHour(fresh)&&(!data||fresh.issued>=data.issued))data=fresh})
     .catch(()=>{})
     .finally(()=>{
       loading=false
       if(!atHour(data))nextFetch=Math.min(boundary,Date.now()+5*60000)
       refreshWeather()
     })
 }
 return refreshWeather
}