// Forecast for the hotel, independent of the visitor's location and time zone.
export const point='54.7327,20.5538'
const hour=3600000
export const clock=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Kaliningrad',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
export function condition(symbol){
 if(typeof symbol!=='string')return null
 const [name,phase]=symbol.split('_')
 const night=phase==='night'
 if(name.includes('thunder'))return ['storm','Гроза']
 if(name.includes('sleet'))return ['sleet','Мокрый снег']
 if(name.includes('snow'))return ['snow',name.includes('heavy')?'Сильный снег':name.includes('light')?'Небольшой снег':'Снег']
 if(name.includes('rain'))return ['rain',name.includes('heavy')?'Сильный дождь':name.includes('light')?'Небольшой дождь':'Дождь']
 if(name==='fog')return ['fog','Туман']
 if(name==='cloudy')return ['cloud','Пасмурно']
 if(name==='partlycloudy'||name==='fair')return [night?'cloudMoon':'cloudSun',name==='fair'?'Малооблачно':'Переменная облачность']
 if(name==='clearsky')return [night?'moon':'sun','Ясно']
 return null
}
export function atHour(data,now=Date.now()){
 if(data?.point!==point||!Array.isArray(data.hours)||!Number.isFinite(data.issued)||data.issued>now+5*60000||now-data.issued>36*hour)return null
 const t=Math.floor(now/hour)*hour
 const row=data.hours.find(r=>Array.isArray(r)&&r[0]===t)
 if(!row||!Number.isFinite(row[1])||row[1]<-80||row[1]>65)return null
 const sky=condition(row[2])
 if(!sky)return null
 const integer=Math.round(row[1])
 const degrees=(integer>0?'+':integer<0?'−':'')+Math.abs(integer)+' °C'
 return {icon:sky[0],label:sky[1],degrees,start:clock.format(t),end:clock.format(t+hour),issued:data.issued}
}
