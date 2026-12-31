import assert from 'node:assert/strict';

const debuggerOrigin = 'http://127.0.0.1:9222';
let page;
for (let attempt = 0; attempt < 100 && !page; attempt++) {
  try {
    const targets = await (await fetch(debuggerOrigin + '/json/list', { signal: AbortSignal.timeout(1000) })).json();
    page = targets.find(target => target.type === 'page');
  } catch {
    // Chromium may still be starting.
  }
  if (!page) await new Promise(resolve => setTimeout(resolve, 200));
}
assert.ok(page, 'Chromium debugging page did not start');

const socket = new WebSocket(page.webSocketDebuggerUrl);
const pending = new Map();
let serial = 0;
socket.addEventListener('message', event => {
  const message = JSON.parse(event.data);
  const finish = pending.get(message.id);
  if (finish) {
    pending.delete(message.id);
    finish(message);
  }
});
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});

function command(method, params = {}) {
  const id = ++serial;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(method + ' timed out'));
    }, 10000);
    pending.set(id, message => {
      clearTimeout(timer);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

let privateServer
let origin='http://127.0.0.1:8080'
try {
  await command('Emulation.setDeviceMetricsOverride', {
    width: 390, height: 844, deviceScaleFactor: 2, mobile: true,
  });
  await command('Page.navigate', { url: 'http://127.0.0.1:8080/' });
  let ready = false;
  for (let attempt = 0; attempt < 50 && !ready; attempt++) {
    const status = await command('Runtime.evaluate', {
      expression: "document.readyState === 'complete' && Boolean(document.querySelector('#arrive')?.value)",
      returnByValue: true,
    });
    ready = status.result.value;
    if (!ready) await new Promise(resolve => setTimeout(resolve, 200));
  }
  assert.ok(ready, 'Booking JavaScript did not initialize');

  const result = await command('Runtime.evaluate', {
    expression: '(' + exerciseGuestJourney.toString() + ')()',
    awaitPromise: true,
    returnByValue: true,
  });
  assert.ok(!result.exceptionDetails, result.exceptionDetails?.exception?.description);
  console.log(result.result.value);
  // Exercise each public layout with the same Chrome instance as the booking test.
  const layoutIssues = [];
  for (const file of ["index.html","rooms.html","services.html","offers.html","about.html","news.html","guests.html","contacts.html","single-room.html","double-room.html","comfort-room.html","gallery.html","feedback.html","privacy.html","booking.html"]) {
    await openPage('/' + file, 'main');
    for (const width of [320, 360, 390, 430, 768]) {
      await command('Emulation.setDeviceMetricsOverride', {width, height:844, deviceScaleFactor:2, mobile:true});
      const layout = await command('Runtime.evaluate', {
        expression: `(async () => {
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const root = document.documentElement;
          const offenders = [...document.querySelectorAll('body *')].filter(el =>
            el.getBoundingClientRect().right > innerWidth + 1 && el.getBoundingClientRect().width
          ).slice(0, 4).map(el => el.tagName + '.' + el.className);
          return {path: location.pathname, width: innerWidth, actual: root.scrollWidth, offenders};
        })()`,
        awaitPromise:true, returnByValue:true
      });
      assert.ok(!layout.exceptionDetails, layout.exceptionDetails?.exception?.description);
      const info = layout.result.value;
      assert.equal(info.path, '/' + file);
      if (info.width !== width || info.actual > width) layoutIssues.push({file, width, info});
    }
  }
  console.log('Mobile layout results:', JSON.stringify(layoutIssues));
  assert.equal(layoutIssues.length, 0, 'Horizontal overflow or unexpected mobile viewport');
  for(const width of [320,360,375,390,430,768,1024,1440]){
    await command('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<900})
    await openPage('/index.html','#chat-input')
    const report=await command('Runtime.evaluate',{
      expression:'('+exerciseWeatherHeader.toString()+')('+width+')',
      awaitPromise:true,returnByValue:true
    })
    assert.ok(!report.exceptionDetails,report.exceptionDetails?.exception?.description)
    console.log(report.result.value)
  }
  await openPage('/index.html', '#book');
  for (const width of [1024, 1280, 1440]) {
    await command('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
    await command('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:width===1024?'reduce':'no-preference'}]})
    const desktop = await command('Runtime.evaluate', {
      expression: '(' + exerciseDesktopLayout.toString() + ')(' + width + ')',
      awaitPromise: true,
      returnByValue: true,
    });
    assert.ok(!desktop.exceptionDetails, desktop.exceptionDetails?.exception?.description);
    console.log(desktop.result.value);
  }
  await openPage('/double-room.html', '#equipment-tab');
  const room = await command('Runtime.evaluate', {
    expression: `(() => {
      document.querySelector('#equipment-tab').click();
      if (document.querySelector('#equipment-panel').hidden) throw Error('Equipment tab did not open');
      document.querySelector('[data-photo]').click();
      if (!document.querySelector('#photo-dialog').open) throw Error('Room photo did not open');
      return [...document.querySelectorAll('a')].filter(a => a.textContent.trim() === 'Забронировать').every(a => a.href === 'https://gostinicza-akademicheskaya.bookonline24.ru/');
    })()`,
    returnByValue: true,
  });
  assert.equal(room.result.value, true, room.exceptionDetails?.exception?.description);
  await openPage('/booking.html', '#online-booking');
  const booking = await command('Runtime.evaluate', {
    expression: `(() => {
      return document.querySelector('#online-booking a').href === 'https://gostinicza-akademicheskaya.bookonline24.ru/' &&
        !document.querySelector('#book') && !document.querySelector('#request');
    })()`,
    returnByValue: true,
  });
  assert.equal(booking.result.value, true, 'Room selection did not reach the direct booking page');
  console.log('Standalone room, photo dialog and booking selection passed');
  await openPage('/rooms.html', '[data-room]');
  const catalog = await command('Runtime.evaluate', {
    expression: `[...document.querySelectorAll('a[data-room]')].length === 3 && [...document.querySelectorAll('a[data-room]')].every(a => a.href === 'https://gostinicza-akademicheskaya.bookonline24.ru/')`,
    returnByValue: true,
  });
  assert.equal(catalog.result.value, true, 'Catalog booking links must lead to the official booking page');
  for(const path of ['/studio.html','/editor.html','/assets/studio-pages.json','/assets/studio.mjs','/assets/editor.mjs']){
    assert.equal((await fetch('http://127.0.0.1:8080'+path)).status,404,path)
  }
  await checkTranslatedPages()
  const {makeServer}=await import('../internal/server.mjs')
  let code
  privateServer=await makeServer({notify:s=>code=s.split(' ').pop(),remote:async()=>{throw Error('disabled')}})
  await new Promise(resolve=>privateServer.listen(0,'127.0.0.1',resolve))
  origin='http://127.0.0.1:'+privateServer.address().port
  await openPage('/','input[name=code]')
  const auth=await command('Runtime.evaluate',{expression:"fetch('/login',{method:'POST',body:'code="+code+"'}).then(r=>r.status)",awaitPromise:true,returnByValue:true})
  assert.equal(auth.result.value,200)
  await openPage('/editor.html','#list button')
  const editor=await command('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
    const el=id=>document.getElementById(id)
    const source=await (await fetch('assets/news.json')).text()
    const content=btoa(unescape(encodeURIComponent(source)))
    let saved
    window.confirm=()=>true
    window.fetch=async(url,params)=> {
      if(url.startsWith('/upload?'))return Response.json({id:crypto.randomUUID(),step:524288})
      if(url.startsWith('/upload/'))return new Response(null,{status:204})
      if(params.method==='PUT')saved=JSON.parse(params.body)
      return Response.json({sha:'before',content})
    }
    if(!el('library')||!el('organize'))return 'missing block controls'
    if(!el('rich').isContentEditable||el('bar').children.length<8||!el('files').multiple)return 'missing visual tools'
    el('clone').click()
    el('rich').focus()
    const range=document.createRange()
    range.selectNodeContents(el('rich').firstChild)
    const sel=getSelection()
    sel.removeAllRanges();sel.addRange(range)
    el('bar').children[2].click()
    if(!el('rich').querySelector('b,strong'))return 'bold not applied'
    const choose=()=>{
     const r=document.createRange()
     r.selectNodeContents(el('rich').firstChild)
     sel.removeAllRanges();sel.addRange(r)
     document.dispatchEvent(new Event('selectionchange'))
    }
    choose()
    el('rich').dispatchEvent(new KeyboardEvent('keydown',{code:'KeyK',ctrlKey:true}))
    if(!el('addressBox').open)return 'link dialog'
    el('address').value='/rooms.html'
    el('applyAddress').click()
    if(!el('rich').querySelector('a[href="https://ranepa-hotel.ru/rooms.html"]'))return 'missing inline link'
    choose()
    const size=el('bar').querySelector('select')
    size.value='24';size.dispatchEvent(new Event('change'))
    const canvas=document.createElement('canvas')
    canvas.width=200;canvas.height=120
    const pic=await new Promise(resolve=>canvas.toBlob(resolve))
    const dt=new DataTransfer()
    dt.items.add(new File([pic],'example.png',{type:'image/png'}))
    dt.items.add(new File([new Uint8Array(600000)],'example.mp4',{type:'video/mp4'}))
    el('files').files=dt.files
    await el('files').onchange({target:el('files')})
    if(el('slides').children.length!==2)return el('progress').textContent
    el('slides').querySelectorAll('button')[1].click()
    if(!el('slides').firstChild.querySelector('video'))return 'slide order'
    el('title').value='Проверка редактора'
    el('title').dispatchEvent(new Event('input',{bubbles:true}))
    el('checkpoint').click()
    if(!el('versions').firstChild)return 'checkpoint'
    el('versions').firstChild.click()
    if(el('title').value!=='Проверка редактора')return 'restore'
    el('preview').click()
    if(!el('modal').open||!el('view').textContent.includes('Проверка редактора'))return 'preview'
    if(!el('view').querySelector('a[href="https://ranepa-hotel.ru/rooms.html"]')||!el('view').innerHTML.includes('24px'))return 'lost link or font'
    if(!el('view').querySelector('[data-album] video')||!el('view').querySelector('[data-album] img'))return 'mixed preview'
    el('close').click()

    el('publish').click()
    for(let i=0;i<50&&!saved;i++)await new Promise(r=>setTimeout(r,20))
    if(saved?.sha!=='before'||!decodeURIComponent(escape(atob(saved.content))).includes('Проверка редактора'))return el('status').textContent
    return 'ok'
  })()`})
  assert.equal(editor.result.value,'ok',editor.exceptionDetails?.exception?.description)
  console.log('News editor preview and simulated publication passed')
  await openPage('/studio.html','#page option')
  const studio=await command('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
    const el=id=>document.getElementById(id)
    const wait=async fn=>{for(let i=0;i<60;i++){if(fn())return true;await new Promise(r=>setTimeout(r,50))}return false}
    const doc=()=>el('preview').contentDocument
    if(!await wait(()=>doc()?.querySelector('html[data-editor-ready] h1[data-edit]')))return 'template: '+el('status').textContent
    doc().querySelector('h1').click()
    const area=el('fields').querySelector('textarea')
    if(!area)return 'selection'
    area.value='Новый заголовок'
    area.dispatchEvent(new Event('input'))
    if(!await wait(()=>doc()?.querySelector('h1')?.textContent==='Новый заголовок'))return 'heading'
    document.querySelector('[data-tab=colors]').click()
    if(document.querySelectorAll('.chip').length!==25)return 'palette'
    document.querySelectorAll('.chip')[1].click()
    if(!await wait(()=>doc()?.head?.innerHTML.includes('--navy:#CA0F3E')))return 'color'
    el('undo').click()
    if(!await wait(()=>doc()?.head&&!doc().head.innerHTML.includes('--navy:#CA0F3E')))return 'undo'
    document.querySelector('[data-tab=hotel]').click()
    if(el('hotel').querySelectorAll('input[type=number]').length!==3)return 'price periods'
    if(!el('hotel').textContent.includes('Flight'))return 'film toggle'
    document.querySelector('[data-tab=blocks]').click()
    el('add').click()
    if(!await wait(()=>doc()?.body?.textContent.includes('Новый блок')))return 'block'
    return 'ok'
  })()`})
  assert.equal(studio.result.value,'ok',studio.exceptionDetails?.exception?.description)
  console.log('Studio visual editing, brand palette, undo and blocks passed')

} finally {
  privateServer?.close()
  privateServer?.closeAllConnections()
  socket.close();
}

async function openPage(path, selector) {
  await command('Page.navigate', { url: origin + path });
  for (let attempt = 0; attempt < 50; attempt++) {
    const state = await command('Runtime.evaluate', {
      expression: 'document.readyState === "complete" && Boolean(document.querySelector(' + JSON.stringify(selector) + '))',
      returnByValue: true,
    });
    if (state.result.value) return;
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  throw new Error('Page did not initialize: ' + path);
}

async function exerciseGuestJourney() {
  const find = selector => document.querySelector(selector);
  function check(condition, message) {
    if (!condition) throw new Error(message);
  }
  check(window.innerWidth === 390, 'Unexpected mobile viewport');
  check(document.documentElement.scrollWidth <= window.innerWidth, 'Horizontal overflow on mobile');

  check(find('.skip-link').getAttribute('href') === '#home', 'Skip link is missing');
  find('.skip-link').click();
  check(document.activeElement === find('#home'), 'Skip link did not focus the main content');
  const menu = find('#menu');
  menu.click();
  check(menu.getAttribute('aria-expanded') === 'true', 'Menu did not open');
  const bookLink = find('#nav .mobile-book');
  check(bookLink.href === 'https://gostinicza-akademicheskaya.bookonline24.ru/', 'Mobile booking link is wrong');
  bookLink.addEventListener('click', event => event.preventDefault(), { once: true });
  bookLink.click();
  check(menu.getAttribute('aria-expanded') === 'false', 'Menu did not close after navigation');

  menu.click();
  find('main').click();
  check(menu.getAttribute('aria-expanded') === 'false', 'Outside click did not close the menu');
  menu.click();
  find('#nav a').focus();
  find('#nav a').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  check(document.activeElement === menu, 'Escape did not restore menu focus: ' + document.activeElement.tagName + ' #' + document.activeElement.id + '; expanded=' + menu.getAttribute('aria-expanded'));

  const arrival = find('#arrive');
  const departure = find('#depart');
  check(departure.value > arrival.value, 'Default checkout must follow arrival');
  arrival.value = '2099-12-31';
  arrival.dispatchEvent(new Event('change', { bubbles: true }));
  check(departure.value === '2100-01-01', 'Checkout did not roll into the next year');

  const room = find('a[data-room]');
  const target = new URL(room.href);
  check(target.origin === 'https://gostinicza-akademicheskaya.bookonline24.ru', 'Room link must lead directly to booking');
  check(target.searchParams.get('fromDate') === '31.12.2099', 'Arrival was not transferred');
  check(target.searchParams.get('toDate') === '01.01.2100', 'Checkout was not transferred');
  check(target.searchParams.get('adultsCount') === find('#guests').value, 'Guest count was not transferred');
  check(!find('#request'), 'Old booking request dialog remains');
  check(find('#book').action === 'https://gostinicza-akademicheskaya.bookonline24.ru/', 'Search form destination is wrong');

  for (const trigger of [room,find('#book button[type=submit]')]) {
    trigger.click();
    const policy=find('dialog[open] #standard-policy');
    check(policy?.textContent.trim() === 'При незаезде оплата за первые сутки не возвращается.', 'Missing cancellation notice');
    const panel=policy.closest('dialog');
    check(panel.querySelector('a').href===target.href,'Reservation parameters lost');
    panel.querySelector('button').click();
    check(!panel.open,'Booking notice did not close');
  }
  const launcher = find('.chat-launch');
  launcher.click();
  check(document.activeElement === find('#chatclose'), 'Mobile keyboard should stay closed');
  const track=find('.chat .quick');
  const dots=()=>Array.from(document.querySelectorAll('.prompt-dot'));
  const checkPage=async index=>{
    for(let i=0;i<90;i++){
      if(Math.abs(track.scrollLeft-index*track.clientWidth)<2&&dots()[index]?.getAttribute('aria-current')==='true')return;
      await new Promise(requestAnimationFrame);
    }
    throw new Error('Carousel and page indicator disagree at '+index);
  };
  check(find('#messages').scrollHeight<=find('#messages').clientHeight+1,'Greeting requires scrolling');
  // The approved holiday offer adds exactly one button, shifting the applicant shortcut.
  // Read the same Kaliningrad civil date (not UTC/CI runner's date).
  const dateParts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Kaliningrad',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(({type,value})=>[type,value]));
  const holiday=[dateParts.year,dateParts.month,dateParts.day].join('-')<='2027-01-10';
  const expectedPages=holiday?8:7;
  check(track.children.length===expectedPages && dots().length===expectedPages && track.children[0].children.length===2,'Tariff pages missing: expected '+expectedPages+', got '+track.children.length);
  const initialLabels=Array.from(track.querySelectorAll('button'),button=>button.textContent);
  check(initialLabels[0]==='Рассчитать стоимость'&&initialLabels[holiday?2:1]==='Тариф для абитуриентов'&&initialLabels[holiday?3:2]==='Такси до гостиницы','Missing booking, applicant or taxi shortcut');
  check(holiday?initialLabels[1]==='Новогодний тариф':!initialLabels.includes('Новогодний тариф'),'Unexpected seasonal tariff shortcut');
  const currentDay=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Kaliningrad',day:'numeric',month:'long'}).format(new Date());
  check(find('.open-calendar').textContent.includes(currentDay)&&find('.example-question').textContent.includes(currentDay),'Hotel date missing');
  find('.open-calendar').click();
  const calendar=find('dialog.arrival-calendar[open]');
  check(calendar&&calendar.querySelector('[aria-current=date]')&&!calendar.querySelector('[aria-current=date]').disabled,'Missing current date');
  const firstMonth=calendar.querySelector('.month-nav strong').textContent;
  calendar.querySelector('[aria-label="Следующий месяц"]').click();
  check(calendar.querySelector('.month-nav strong').textContent!==firstMonth,'Month did not change');
  calendar.querySelector('[aria-label="Предыдущий месяц"]').click();
  calendar.querySelector('[aria-label="Закрыть календарь"]').click();
  check(!find('.arrival-calendar[open]'),'Calendar did not close');
  find('.prompt-nav button:last-child').click();
  await checkPage(1);
  dots()[0].click();
  await checkPage(0);
  const sample=find('.example-question');
  const firstExample=sample.textContent;
  check(sample.offsetHeight>0 && firstExample.includes('на двоих'), 'Question examples missing');
  sample.click();
  check(find('#chat-input').value===sample.textContent && !find('#messages .user'), 'Example sent without editing');
  find('#chat-input').value='';
  find('#chat-input').dispatchEvent(new Event('input'));
  find('.quick button').click();
  check(find('#messages .stay-fields input[type=date]'), 'Concierge did not answer about rooms');
  const hintInput = find('#chat-input');
  const previousAnswer = find('#messages').lastElementChild;
  hintInput.value = 'абитур';
  hintInput.dispatchEvent(new Event('input'));
  const firstHint=find('#chat-hints [role=option]')?.textContent;
  check(firstHint && /абитуриент/i.test(firstHint), 'No relevant applicant suggestion');
  for(const key of ['ArrowDown','Enter']) hintInput.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
  check(hintInput.value === firstHint && find('#chat-hints').hidden && previousAnswer === find('#messages').lastElementChild, 'Hint selection failed');
  hintInput.value = '';
  const askGuest = text => {
    find('#chat-input').value = text;
    find('#chat-form').requestSubmit();
    return find('#messages').lastElementChild;
  };
  const julyQuote=askGuest('Двухместный в июле').textContent.replace(/\s/g,'');
  check(!julyQuote.includes('Спортивный'),'Unrequested comparison');
  askGuest('Сначала');
  askGuest('Нас 20 человек');
  const purpose=askGuest('Студенты другого вуза с 5 по 8 июля');
  check(!purpose.textContent.includes('₽')&&dots().length===3,'Group purpose skipped');
  const select=label=>{
    const button=Array.from(track.querySelectorAll('button')).find(b=>b.textContent===label);
    check(button&&button.offsetHeight>=44,'Missing choice '+label);
    button.click();
    return find('#messages').lastElementChild;
  };
  dots()[2].click();
  await checkPage(2);
  check(select('Едем как студенты').textContent.includes('вузах'),'Student status skipped');
  await checkPage(0);
  const party=select('Другой вуз');
  check(party.textContent.replace(/\s/g,'').includes('87000₽')&&party.querySelector('a[href^="tel:"]')&&!party.querySelector('a[href*="bookonline24"]'),'Group rate or handoff failed');
  check(select('Не та категория').querySelector('a[href^="tel:"]'),'Missing correction handoff');
  check(!julyQuote.includes('₽'),'Month alone produced a price');
  askGuest('Сначала');
  check(select('Тариф для абитуриентов').querySelector('[name=count]'),'Applicant count missing');
  select('Нас двое');
  const dates=select('Да');
  dates.querySelector('.open-calendar').click();
  find('dialog.arrival-calendar[open] [aria-current=date]').click();
  check(dates.querySelector('input[type=date]').value===dates.querySelector('input[type=date]').min,'Wrong day in stay form');
  dates.querySelector('input[name=nights]').value='2';
  dates.querySelector('form').requestSubmit();
  const academic=select('Двухместный');
  check(academic.textContent.includes('для абитуриентов')&&academic.querySelector('a[href^="tel:"]')&&!academic.querySelector('a[href*="bookonline24"]'),'Wrong applicant handoff');
  askGuest('Сначала');
  select('Тариф для спортивных команд');
  for(const [size,total] of [[14,63840],[15,62700]]){
    if(size===15)select('Изменить число гостей');
    check(askGuest(String(size)).textContent.includes('федерации'),'Team was refused or not verified');
    select('Да');
    if(size===14)askGuest('С 5 июля 2099 на две ночи');
    const team=select('По двое');
    const quote=team.textContent.replace(/\s/g,'');
    check(quote.includes('='+total+'₽')&&!/Спортивный[- ]?[23]0/.test(quote)&&team.querySelector('a[href^="tel:"]'),'Wrong sports quote at '+size);
  }
  askGuest('Сначала');
  select('Тариф для делегаций');
  const tooSmall=askGuest('9');
  check(tooSmall.textContent.includes('10')&&tooSmall.querySelector('a[href^="tel:"]')&&tooSmall.querySelector('a[href*="bookonline24"]'),'Small group fallback missing');
  askGuest('Сначала');
  const late=askGuest('Нас двое завтра на одну ночь, приедем в 21:00');
  check(late.textContent.includes('Поздний заезд')&&late.querySelector('a[href^="tel:"]'),'Late arrival not shown');
  late.querySelector('a[href*="bookonline24"]').click();
  const latePanel=find('dialog[open] #arrival-note')?.closest('dialog');
  check(latePanel&&latePanel.querySelector('a[href^="tel:"]')&&latePanel.querySelector('a[href*="bookonline24"]')&&latePanel.querySelector('#standard-policy'),'Booking reminder or links missing');
  latePanel.querySelector('button').click();
  askGuest('Сначала');
  const unknown=askGuest('Сколько стоит аренда велосипеда?');
  check(unknown.textContent.includes('Этот вопрос лучше уточнить') && !unknown.textContent.includes('Завтрак'),'Unrelated answer');
  check(unknown.querySelector('a[href="tel:+74012972377"]')?.textContent.includes('972-377'),'Missing direct reception number');
  for(const [question,point,other] of [['Как вызвать такси до гостиницы?','end','start'],['Как вызвать такси от гостиницы?','start','end']]){
    const taxiLink=askGuest(question).querySelector('a[href*="appmetrica.yandex.com"]');
    const target=new URL(taxiLink.href);
    check(target.searchParams.get(point+'-lat')==='54.7327003'&&target.searchParams.get(point+'-lon')==='20.5538006'&&!target.searchParams.has(other+'-lat'),'Taxi endpoints reversed');
  }
  askGuest('Сначала');
  check(askGuest('Где оставить багаж?').textContent.includes('первом этаже'), 'Luggage answer missing');
  const prompt=askGuest('Нас двое на три ночи');
  const start=prompt.querySelector('input[type=date]');
  check(start && !prompt.textContent.includes('₽'),'Date not requested');
  start.value='2099-12-31';
  prompt.querySelector('form').requestSubmit();
  check(find('#messages').lastElementChild.textContent.replace(/\s/g,'').includes('5700₽×3=17100₽'),'Formula missing');
  check(find('.example-question').textContent.includes('парковкой'), 'No contextual example');
  const upgrade = askGuest('А повышенный комфорт?');
  check(upgrade.textContent.replace(/\s/g,'').includes('21300'), 'Lost dates or nights');
  const checkLink = upgrade.querySelector('a[href*="bookonline24.ru"]');
  const params = new URL(checkLink.href).searchParams;
  check(params.get('adultsCount') === '2' && params.get('toDate') === '03.01.2100', 'Chat handoff lost guests or dates');
  check(dots().length>1 && track.scrollWidth>track.clientWidth,'Missing contextual suggestions');
  dots()[1].click();
  await checkPage(1);
  find('.chat-help').click();
  check(find('#messages').lastElementChild.querySelector('a[href="tel:+74012972377"]'),'Help number missing');
  check(find('#chat').scrollWidth <= find('#chat').clientWidth, 'Chat overflows');
  askGuest('Сначала');
  check(!find('#messages').querySelector('.user'),'Previous conversation was not cleared');
  find('#chat-input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  check(document.activeElement === launcher, 'Escape did not restore chat focus');
  check(find('#chat').hidden && launcher.getAttribute('aria-expanded') === 'false', 'Concierge did not close');
  return 'Mobile menu, booking links and concierge passed';
}

async function exerciseDesktopLayout(width) {
  await new Promise(requestAnimationFrame);
  const logo = document.querySelector('.hotel-logo');
  const box = logo.getBoundingClientRect();
  if (!logo.naturalWidth || box.width < 210 || box.left < 0 || box.right > width) {
    throw new Error('Hotel logo is missing or clipped at ' + width + 'px');
  }
  if (document.documentElement.scrollWidth > width) throw new Error('Horizontal overflow at ' + width + 'px');
  const controls = [...document.querySelectorAll('#book input, #book select, #book > button')];
  const bounds = controls.map(control => control.getBoundingClientRect());
  if (bounds.length !== 4 || bounds.some(rect => Math.abs(rect.top - bounds[0].top) > 1 || Math.abs(rect.height - bounds[0].height) > 1)) {
    throw new Error('Booking fields are not aligned at ' + width + 'px');
  }
  const cards = [...document.querySelectorAll('.room-price')];
  const prices = cards.map(card => card.textContent.replace(/\s+/g, ' ').trim());
  const expected = ['от 2 550 ₽ за сутки', 'от 2 750 ₽ за сутки', 'от 3 400 ₽ за сутки'];
  if (prices.join('|') !== expected.join('|') || cards.some(card => !card.getBoundingClientRect().height)) {
    throw new Error('Starting prices are missing at ' + width + 'px');
  }
  const chat=document.querySelector('#chat')
  document.querySelector('.chat-launch').click()
  if(chat.hidden||chat.querySelector('.messages').scrollHeight>chat.querySelector('.messages').clientHeight+1)throw Error('Intro scrolls on desktop')
  const ask=message=>{
    chat.querySelector('#chat-input').value=message
    chat.querySelector('#chat-form').requestSubmit()
    return chat.querySelector('#messages').lastElementChild
  }
  const answer=ask('Я студент')
  if(chat.offsetHeight!==693||!answer.textContent.includes('РАНХиГС'))throw Error('Desktop chat height or student prompt at '+width)
  if(matchMedia('(prefers-reduced-motion: no-preference)').matches){
    if(getComputedStyle(answer).animationName!=='concierge-reply'||getComputedStyle(answer.previousElementSibling).animationName!=='concierge-send')throw Error('Chat transition missing')
  }else if(getComputedStyle(answer).animationName!=='none')throw Error('Reduced motion ignored')
  const phone=ask('РАНХиГС')
  if(!phone.querySelector('a[href="tel:+74012972377"]')||phone.textContent.includes('₽'))throw Error('RANEPA student contact missing')
  chat.querySelector('.chat-reset').click()
  chat.querySelector('#chatclose').click()
  return 'Desktop chat, layout and three starting prices passed at ' + width + 'px';
}

async function exerciseWeatherHeader(width){
  const check=(ok,message)=>{if(!ok)throw Error(message+' at '+width+'px')}
  const find=s=>document.querySelector(s)
  const head=find('.chat-head'), badge=head.querySelector('.chat-temperature')
  const hour=3600000, start=Math.floor(Date.now()/hour)*hour
  const originalFetch=window.fetch, originalClock=Date.now
  let now=start+hour-100,requests=0
  Date.now=()=>now
  window.fetch=(url,options)=>{
    if(!String(url).endsWith('/assets/hotel-weather.json'))return originalFetch(url,options)
    check(new URL(url).origin===location.origin,'External weather request')
    requests++
    return Promise.resolve(new Response(JSON.stringify({point:'54.7327,20.5538',issued:start,
      hours:[[start,-18.2,'partlycloudy_day'],[start+hour,3.2,'rain']]})))
  }
  const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  function validate(expected){
    check(!badge.hidden&&badge.textContent===expected&&badge.querySelector('svg path'),'Missing icon or wrong temperature')
    check(!head.querySelector('summary,details,aside,a')&&!badge.hasAttribute('title')&&badge.tabIndex<0&&getComputedStyle(badge).pointerEvents==='none','Interactive weather')
    check(!/Прогноз|[0-9]:[0-9]/.test(head.innerText+' '+badge.getAttribute('aria-label')),'Forecast time shown')
    const visible=[...head.children].filter(e=>e.getBoundingClientRect().width)
    let right=head.getBoundingClientRect().left
    for(const element of visible){
      const box=element.getBoundingClientRect()
      check(box.left>=right-.5&&box.right<=head.getBoundingClientRect().right+.5&&element.scrollWidth<=element.clientWidth+1,'Header overlap or clipping: '+element.tagName+' '+element.className)
      right=box.right
    }
    check(head.scrollWidth<=head.clientWidth+1,'Header overflow')
    const title=head.querySelector('strong')
    check(title.getBoundingClientRect().right<=badge.getBoundingClientRect().left&&title.scrollWidth<=title.clientWidth+1,'Title overlaps temperature')
  }
  try{
    find('.chat-launch').click()
    await frame()
    validate('−18 °C')
    find('#chat-input').value='Я студент'
    find('#chat-form').requestSubmit()
    await frame()
    validate('−18 °C')
    check(requests===1,'Redundant weather request')
    now=start+hour
    document.dispatchEvent(new Event('visibilitychange'))
    await frame()
    validate('+3 °C')
    check(requests===2,'Hourly refresh missing')
    find('#chatclose').click()
  }finally{window.fetch=originalFetch;Date.now=originalClock}
  return 'Hourly weather and header passed at '+width+'px'
}

async function checkTranslatedPages(){
 const {localize}=await import('./localize.mjs')
 const {createServer}=await import('node:http')
 const {copyFile,readFile,mkdtemp,rm}=await import('node:fs/promises')
 const {tmpdir}=await import('node:os')
 const {join}=await import('node:path')
 const dir=await mkdtemp(join(tmpdir(),'i18n-smoke-'))
 const base=origin
 // Unlike a normal visit, this fixture fetches every asset for 30 rapid navigations
 // through one server-side client. Keep these requests below nginx's 30/s limit.
 let assetSchedule=Promise.resolve()
 function paceAsset(){
   const turn=assetSchedule
   assetSchedule=turn.then(()=>new Promise(resolve=>setTimeout(resolve,55)))
   return turn
 }
 const server=createServer(async(req,res)=>{
   const path=req.url.split('?')[0]
   try{
     if(/^\/[a-z-]+\.html$/.test(path)){
       const html=await readFile(join(dir,path.slice(1)))
       res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});res.end(html);return
     }
     if(!/^\/assets\/[a-z0-9._/-]+$/i.test(path)||path.includes('..'))throw Error()
     await paceAsset()
     const asset=await fetch(base+path)
     if(!asset.ok)console.error('Translated fixture asset:',asset.status,path)
     res.writeHead(asset.status,{'Content-Type':asset.headers.get('content-type')||'application/octet-stream'})
     res.end(Buffer.from(await asset.arrayBuffer()))
   }catch{res.writeHead(404);res.end()}
 })
 try{
   for(const name of ['index','rooms','double-room','services','offers','guests','contacts','booking','privacy','gallery','about','news'])await copyFile(name+'.html',join(dir,name+'.html'))
   await localize(dir)
   await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
   origin='http://127.0.0.1:'+server.address().port
   for(const width of [320,390,1280]){
     await command('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width<801})
     for(const prefix of ['','en-','de-','pl-','zh-']){
        await openPage('/'+prefix+'index.html','#book')
        const result=await command('Runtime.evaluate',{expression:'('+translatedJourney.toString()+')('+JSON.stringify(prefix)+')',awaitPromise:true,returnByValue:true})
        assert.ok(!result.exceptionDetails,result.exceptionDetails?.exception?.description)
        await openPage('/'+prefix+'double-room.html','#equipment-tab')
        const room=await command('Runtime.evaluate',{expression:`(async()=>{
          await new Promise(requestAnimationFrame)
          const stay=document.querySelector('.stay-estimate')
          if(!stay||!stay.textContent.includes('05.07.2099')||!stay.textContent.replace(/[^0-9]/g,'').includes('11400'))throw Error('Missing stay or price: '+stay?.textContent)
          document.querySelector('.album-open').click()
          if(!document.querySelector('#photo-dialog[open]'))throw Error('Album unavailable')
          document.querySelector('#photo-dialog').close()
          if(document.documentElement.scrollWidth>innerWidth+1)throw Error('Room overflows '+location.pathname)
        })()`,awaitPromise:true,returnByValue:true})
        assert.ok(!room.exceptionDetails,room.exceptionDetails?.exception?.description)
     }
     console.log('Five languages, dates, terms, concierge and room gallery passed at '+width+'px')
   }
 }finally{
   origin=base
   server.close();server.closeAllConnections()
   await rm(dir,{recursive:true,force:true})
 }
}
async function translatedJourney(prefix){
 const get=s=>document.querySelector(s)
 const check=(condition,message)=>{if(!condition)throw Error(location.pathname+' '+innerWidth+' '+message)}
 await new Promise(requestAnimationFrame)
 const selector=get('.locale-picker select')
 check(selector?.value===prefix+'index.html'&&selector.options.length===5,'language selector')
 const film=get('[data-flight]'),player=get('#flight-view video')
 if(film){
   check(player&&!player.hasAttribute('src')&&player.preload==='none'&&!film.hidden,'film should wait for click')
   check(film.offsetWidth&&film.getBoundingClientRect().right<=innerWidth+1,'film button layout')
   if(!prefix&&innerWidth===390){
     film.click()
     check(get('#flight-view').open&&player.src.endsWith('/assets/flight.mp4'),'film open')
     get('#flight-view button').click()
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
     check(!get('#flight-view').open&&!player.hasAttribute('src'),'film close')
   }
 }
 check(get('#nav a[href="'+prefix+'rooms.html"]'),'localized link')
 check(document.documentElement.scrollWidth<=innerWidth+1,'home overflow')
 get('#arrive').value='2099-07-05'
 get('#depart').value='2099-07-07'
 get('#guests').value='2'
 get('#arrive').dispatchEvent(new Event('change',{bubbles:true}))
 get('#book').requestSubmit()
 const panel=get('dialog[open]')
 check(panel&&panel.querySelector('a').href.includes('05.07.2099'),'date handoff')
 if(prefix)check(!/[а-яё]/i.test(panel.textContent),'Russian booking notice')
 panel.close()
 get('.chat-launch').click()
 check(!get('#chat').hidden&&get('.quick button'),'chat unavailable')
 if(prefix){
    get('.quick button').click()
    check(get('#messages input[type=date]'),'chat dates')
    check(!/[а-яё]/i.test(get('#chat').innerText),'Russian chat')
 }
 get('#chatclose').click()
}

