import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { HOTEL_ID, WIDGET_URL, HOTEL_PAGE, widgetModules, startWidget, attachBooking } from '../assets/kontur-booking.mjs';

test('desktop and mobile use one search and one calendar each', () => {
  const desktop = widgetModules(1100);
  const mobile = widgetModules(360);
  assert.deepEqual(desktop.map(m=>m.type), ['bookingForm','roomsList','availabilityCalendar']);
  assert.deepEqual(mobile.map(m=>m.type), ['bookingForm','roomsList','availabilityCalendar','showCheckAvailabilityButtonForMobileDevices']);
  assert.equal(desktop[0].inline, true);
  assert.equal(desktop[2].months, 2);
  assert.equal(mobile[0].inline, false);
  assert.equal(mobile[2].months, 1);
});

test('official widget initialization contains public hotel ID and no booking data hook', () => {
  let options;
  const modules = [];
  const onError = () => {};
  startWidget({init: v=>options=v,add: v=>modules.push(v)}, 360, onError);
  assert.equal(options.hotelId, HOTEL_ID);
  assert.equal(options.version, '2');
  assert.deepEqual(Object.keys(options.hooks), ['onError']);
  assert.equal(options.hooks.onError, onError);
  assert.equal(modules.length, 4);
});

function fixture() {
  const button = {addEventListener: (event, cb)=>button.click=cb};
  const status = {};
  const panels = {hidden:true,clientWidth:360};
  const fallback = {hidden:true};
  const frame = {};
  const search = {querySelector:()=>null};
  const scripts = [];
  const document = {getElementById: id=>({'kontur-open':button,'kontur-status':status,'kontur-panels':panels,'kontur-fallback':fallback,'kontur-fallback-frame':frame,'kontur-search':search})[id],
    createElement:()=>({}),head:{append: script=>scripts.push(script)}};
  let timeout;
  const window = {innerWidth:390,setTimeout: cb=>{timeout=cb;return 1},clearTimeout:()=>{timeout=undefined}};
  return {button,status,panels,scripts,document,window,fallback,frame,search,expire:()=>timeout?.()};
}

test('vendor script loads only on user action; duplicate initialization is blocked', () => {
  const f = fixture();
  const added = [];
  f.window.HotelWidget={init:()=>{},add: v=>added.push(v)};
  attachBooking(f.document, f.window);
  assert.equal(f.scripts.length,0);
  f.button.click();f.button.click();
  assert.equal(f.scripts.length,1);
  assert.equal(f.scripts[0].src,WIDGET_URL);
  f.scripts[0].onload();
  assert.equal(f.panels.hidden,false);
  assert.equal(added.length,4);
  f.scripts[0].onload();
  assert.equal(added.length,4);
});

test('timeout preserves manual fallback and ignores late load', () => {
  const f = fixture();
  let called=0;
  f.window.HotelWidget={init:()=>called++,add:()=>{}};
  attachBooking(f.document, f.window);
  f.button.click();
  f.expire();
  assert.equal(f.panels.hidden,true);
  assert.match(f.status.textContent,/форм[аы] запроса/);
  assert.equal(f.fallback.hidden,false);
  assert.equal(f.frame.src,HOTEL_PAGE);
  f.scripts[0].onload();
  assert.equal(called,0);
});

test('booking HTML has all containers, local loader, terms and fallback; vendor CSP scoped', async () => {
  const html=await readFile(new URL('../booking.html',import.meta.url),'utf8');
  for(const id of ['kontur-search','kontur-rooms','kontur-calendar','kontur-mobile','book','booking-terms']) assert.equal(html.split('id="'+id+'"').length,2);
  assert.match(html,/src="assets\/kontur-booking\.mjs\?v=2"/);
  assert.doesNotMatch(html,/<script[^>]+src="https:\/\/bookonline24\.ru/);
  assert.match(html,/script-src 'self' https:\/\/bookonline24\.ru https:\/\/gostinicza-akademicheskaya\.bookonline24\.ru;/);
  assert.doesNotMatch(html,/script-src[^;]*unsafe-inline|unsafe-eval/);
  const home=await readFile(new URL('../index.html',import.meta.url),'utf8');
  assert.doesNotMatch(home,/bookonline24\.ru/);
});

test('loading a script without rendering does not signal success; fallback appears', () => {
 const f=fixture();
 f.window.HotelWidget={init:()=>{},add:()=>{}};
 attachBooking(f.document,f.window);
 f.button.click();f.scripts[0].onload();
 assert.match(f.status.textContent,/Загружаем/);
 f.expire();
 assert.equal(f.panels.hidden,true);
 assert.equal(f.frame.src,HOTEL_PAGE);
});
