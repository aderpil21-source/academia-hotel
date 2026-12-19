import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {point,atHour,condition} from '../assets/hotel-weather.mjs'
const source='https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=54.7327&lon=20.5538'
const file='assets/hotel-weather.json'
const agent={'User-Agent':'AkademicheskayaWeather/1.0 https://ranepa-hotel.ru/contacts.html'}
export function normalizeForecast(body,now=Date.now()){
 const {meta,timeseries}=body.properties
 if(meta.units.air_temperature!=='celsius'||!Array.isArray(timeseries))throw Error('Missing hourly weather')
 const hours=[]
 for(const {time,data} of timeseries){
   const t=Date.parse(time)
   const temp=data.instant?.details?.air_temperature
   const symbol=data.next_1_hours?.summary?.symbol_code
   if(Number.isFinite(t)&&t>=now-3600000&&t<now+48*3600000&&Number.isFinite(temp)&&temp>=-80&&temp<=65&&condition(symbol)&&/^[a-z_]{1,48}$/.test(symbol))hours.push([t,temp,symbol])
 }
 const result={point,issued:Date.parse(meta.updated_at),hours}
 if(!atHour(result,now))throw Error('No current local forecast')
 return result
}
async function previous(now){
 try{
   const res=await fetch('https://ranepa-hotel.ru/'+file,{headers:agent,signal:AbortSignal.timeout(4500)})
   if(!res.ok)return
   const data=await res.json()
   if(atHour(data,now)&&Number.isFinite(data.retryAfter)&&data.retryAfter<=now+86400000)return data
 }catch{}
}
export async function publishWeather(directory){
 const now=Date.now()
 const cached=await previous(now)
 let data=cached
 if(!cached||now>=cached.retryAfter){
   try{
     const response=await fetch(source,{headers:agent,signal:AbortSignal.timeout(9500),redirect:'error'})
     if(!response.ok)throw Error('Forecast provider HTTP '+response.status)
     const next=normalizeForecast(await response.json(),now)
     next.retryAfter=Math.max(now+3*3600000,Date.parse(response.headers.get('expires'))||0)
     if(!cached||cached.issued<=next.issued)data=next
   }catch(error){console.warn('Weather update:',error.message)}
 }
 // Keep booking available even when forecast data cannot be retrieved.
 if(!data){console.warn('::warning::Weather unavailable, badge hidden');return}
 await writeFile(join(directory,file),JSON.stringify(data))
 console.log('Hotel weather:',data===cached?'cached':'refreshed',new Date(data.issued).toISOString(),data.hours.length,'hourly slots')
}
export async function copyWeather(sourceDir,destination){
 const text=await readFile(join(sourceDir,file),'utf8').catch(()=>null)
 if(text&&atHour(JSON.parse(text)))await writeFile(join(destination,file),text)
}
