import test from 'node:test'
import assert from 'node:assert/strict'
import {atHour,condition,point} from '../assets/hotel-weather.mjs'
import {normalizeForecast} from '../scripts/publish-weather.mjs'
const t=Date.parse('2026-12-19T21:00:00Z')
const hour=3600000
const weather={point,issued:t-hour,hours:[[t,-1.7,'lightsnow'],[t+hour,0.2,'clearsky_night']]}
test('Kaliningrad hour boundary and signed degrees',()=>{
 assert.deepEqual(atHour(weather,t+hour-1),{icon:'snow',degrees:'−2 °C',label:'Небольшой снег',start:'23:00',end:'00:00',issued:t-hour})
 assert.equal(atHour(weather,t+hour).icon,'moon')
 assert.equal(atHour(weather,t+hour).degrees,'0 °C')
 assert.equal(atHour(weather,t+2*hour),null)
})
test('unavailable, stale, wrong location and malformed weather stays hidden',()=>{
 for(const bad of [{point:'0,0'},{issued:t-37*hour},{issued:t+hour},{hours:null},{hours:[[t,99,'cloudy']]},{hours:[[t,null,'cloudy']]},{hours:[[t,5,'invalid']]}])assert.equal(atHour({...weather,...bad},t),null)
})
test('weather symbols distinguish cloud, light, fog and precipitation',()=>{
 for(const [code,icon] of Object.entries({clearsky_day:'sun',fair_day:'cloudSun',partlycloudy_night:'cloudMoon',rain:'rain',heavysnowshowers_day:'snow',rainandthunder:'storm',fog:'fog',cloudy:'cloud',sleet:'sleet'}))assert.equal(condition(code)[0],icon)
})
test('weather export keeps hourly Celsius data only',()=>{
 const sample={properties:{meta:{updated_at:new Date(t).toISOString(),units:{air_temperature:'celsius'}},timeseries:[{time:new Date(t).toISOString(),data:{instant:{details:{air_temperature:7.8}},next_1_hours:{summary:{symbol_code:'cloudy'}}}}]}}
 const exported=normalizeForecast(sample,t)
 assert.equal(atHour(exported,t).degrees,'+8 °C')
 sample.properties.meta.units.air_temperature='fahrenheit'
 assert.throws(()=>normalizeForecast(sample,t))
})