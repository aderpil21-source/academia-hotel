import {atHour} from './hotel-weather.mjs'

export function attachWeatherBadge(chat){
 // The build publishes the forecast on our origin; no geolocation or third-party browser request.
 const weatherBadge = document.createElement('a')
 weatherBadge.className = 'chat-weather'
 weatherBadge.href = 'https://www.met.no/en'
 weatherBadge.target = '_blank'
 weatherBadge.rel = 'noopener noreferrer'
 weatherBadge.hidden = true
 chat?.querySelector('.chat-head > div')?.append(weatherBadge)
 const weatherSymbols = {sun:'☀',moon:'☾',cloud:'☁',cloudSun:'⛅',cloudMoon:'☁',fog:'≋',rain:'☂',snow:'❄',sleet:'❄',storm:'ϟ'}
 let weatherData, retryWeatherAt=0, fetchingWeather=false
 function refreshWeather(){
   if(!chat || chat.hidden)return
   const now=Date.now()
   const weather=atHour(weatherData,now)
   weatherBadge.hidden=!weather
   if(weather){
     weatherBadge.textContent=weatherSymbols[weather.icon]+' '+weather.degrees
     weatherBadge.title=weather.label+' · Почасовой прогноз у гостиницы, '+weather.start+'–'+weather.end+' · MET Norway'
     weatherBadge.setAttribute('aria-label',weather.degrees+', '+weatherBadge.title)
   }
   if(fetchingWeather || now<retryWeatherAt)return
   retryWeatherAt=now+15*60*1000
   fetchingWeather=true
   fetch(new URL('./hotel-weather.json',import.meta.url),{cache:'no-cache',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(4500)})
     .then(r=>r.ok?r.json():null)
     .then(data=>{weatherData=data})
     .catch(()=>{})
     .finally(()=>{fetchingWeather=false;refreshWeather()})
 }
 return refreshWeather
}
