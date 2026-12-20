import {atHour} from './hotel-weather.mjs'

export function attachWeatherBadge(chat){
 // The build publishes the forecast on our origin; no geolocation or third-party browser request.
 if(!chat)return ()=>{}
 const badge=document.createElement('details')
 badge.className='chat-weather'
 badge.hidden=true
 badge.innerHTML='<summary><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></svg><span></span></summary><aside>Артиллерийская, 62<br><span></span><br><a href="https://api.met.no/weatherapi/locationforecast/2.0/documentation" target="_blank" rel="noopener noreferrer">MET Norway</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a><br>Температура округлена</aside>'
 chat.querySelector('.chat-head > div').after(badge)
 const control=badge.querySelector('summary')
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
 document.addEventListener('click',event=>{if(!badge.contains(event.target))badge.open=false})
 badge.addEventListener('keydown',event=>{
   if(event.key==='Escape'&&badge.open){event.stopPropagation();badge.open=false;control.focus()}
 })
 let weatherData, retryWeatherAt=0, fetchingWeather=false
 function refreshWeather(){
   if(!chat || chat.hidden)return
   const now=Date.now()
   const weather=atHour(weatherData,now)
   badge.hidden=!weather
   if(!weather)badge.open=false
   if(weather){
     const label=weather.label+' · Прогноз на '+weather.start+'–'+weather.end
     if(control.title!==label||control.textContent!==weather.degrees){
       control.querySelector('svg').innerHTML=icons[weather.icon]
       control.querySelector('span').textContent=weather.degrees
       control.title=label
       control.setAttribute('aria-label','Погода у гостиницы, '+weather.degrees+', '+label)
       badge.querySelector('aside span').textContent=label
     }
   }
   if(fetchingWeather || now<retryWeatherAt)return
   retryWeatherAt=now+15*60*1000
   fetchingWeather=true
   fetch(new URL('./hotel-weather.json',import.meta.url),{cache:'no-cache',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(4500)})
     .then(r=>r.ok?r.json():null)
     .then(data=>{if(atHour(data))weatherData=data})
     .catch(()=>{})
     .finally(()=>{fetchingWeather=false;refreshWeather()})
 }
 return refreshWeather
}
