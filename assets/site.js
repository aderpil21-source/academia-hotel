import { hotelDate, nextDate } from './booking-dates.mjs';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];const menu=$('#menu');menu.onclick=()=>{const v=$('#nav').classList.toggle('open');menu.setAttribute('aria-expanded',v)};$$('#nav a').forEach(a=>a.onclick=()=>{$('#nav').classList.remove('open');menu.setAttribute('aria-expanded','false')});const d=$('#request'),a=$('#arrive'),b=$('#depart'),g=$('#guests');
const nav = $('#nav');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
function closeMenu(restoreFocus = false) {
  if (menu.getAttribute('aria-expanded') !== 'true') return;
  if (restoreFocus || nav.contains(document.activeElement)) menu.focus({ preventScroll: true });
  nav.classList.remove('open');
  menu.setAttribute('aria-expanded', 'false');
}
document.addEventListener('click', event => {
  if (event.target instanceof Node && !nav.contains(event.target) && !menu.contains(event.target)) closeMenu();
});
const BOOKING_URL = 'https://gostinicza-akademicheskaya.bookonline24.ru/';
function showTerms(url) {
  const panel=document.createElement('dialog')
  panel.setAttribute('aria-labelledby','standard-title')
  panel.setAttribute('aria-describedby','standard-policy')
  panel.innerHTML='<h2 id="standard-title">Тариф «Стандартный»</h2><p id="standard-policy">При отмене до дня заезда вернём всю предоплату. При поздней отмене, опоздании или незаезде плата составит не больше стоимости одних суток проживания.</p><a class="btn">Продолжить бронирование</a><button type="button" class="btn outline">Вернуться</button><p>Если форма не открывается, позвоните администратору <a href="tel:+74012972377">+7 (4012) 972-377</a></p>'
  panel.querySelector('a').href=url
  panel.querySelector('a').onclick=()=>panel.close()
  panel.querySelector('button').onclick=()=>panel.close()
  panel.addEventListener('close',()=>panel.remove(),{once:true})
  document.body.append(panel)
  panel.showModal()
}
document.addEventListener('click',event=>{
  const link=event.target.closest('a[href]')
  if(event.defaultPrevented||!link||link.closest('dialog')||!link.href.startsWith(BOOKING_URL)||event.metaKey||event.ctrlKey||event.shiftKey)return
  event.preventDefault()
  showTerms(link.href)
})
const book = $('#book');
if (book && a && b && g) {
  a.min = hotelDate(); a.value = a.min;
  b.min = nextDate(a.value); b.value = b.min;
  a.onchange = () => {
    if (!a.value) return;
    b.min = nextDate(a.value);
    if (!b.value || b.value < b.min) b.value = b.min;
  };
  const displayDate = value => value.split('-').reverse().join('.');
  function destination() {
    if (!a.value || !b.value || b.value <= a.value || !['1','2','3'].includes(g.value)) return BOOKING_URL;
    const url = new URL(BOOKING_URL);
    url.searchParams.set('fromDate', displayDate(a.value));
    url.searchParams.set('toDate', displayDate(b.value));
    url.searchParams.set('adultsCount', g.value);
    return url.href;
  }
  book.addEventListener('submit', event => {
    event.preventDefault();
    if (!book.reportValidity() || b.value <= a.value) return;
    showTerms(destination());
  });
  const updateRoomLinks = () => {
    for (const link of $$('a[data-room]')) link.href = destination();
  };
  book.addEventListener('change', updateRoomLinks);
  updateRoomLinks();
}
const requestClose = d?.querySelector('.close');
if (requestClose) requestClose.onclick=()=>d.close();const chat = $('#chat');
const chatLaunchers = $$('[data-chat]');
const welcome = chat?.querySelector('.messages .bubble');
if (welcome) welcome.textContent += ' Не указывайте здесь паспортные данные, номера телефонов, банковских карт и сведения о бронировании.';
let chatOpener;
function toggleChat(open) {
  chat.hidden = !open;
  chatLaunchers.forEach(button => button.setAttribute('aria-expanded', String(open)));
  if (open) $('#chat-input').focus();
  else chatOpener?.focus();
}
chatLaunchers.forEach(button => button.onclick = () => {
  if (chat.hidden) {
    chatOpener = button;
    toggleChat(true);
  } else {
    toggleChat(false);
  }
});
$('#chatclose').onclick = () => toggleChat(false);
function answer(s){s=s.toLowerCase();if(/администратор|человек|телефон|связ|контакт/.test(s))return 'Администратор доступен круглосуточно: +7 (4012) 972-377, khotel-zf@ranepa.ru.';if(/отмен|оплат|безнал|карт/.test(s))return 'Оплата банковской картой или безналичным переводом. При отмене до дня заезда вернём всю предоплату. При поздней отмене, опоздании или незаезде плата составит не больше стоимости одних суток проживания. Реквизиты уточнит администратор: +7 (4012) 972-377.';if(/скид|акци/.test(s))return 'Онлайн-бронирование предусмотрено по стандартному тарифу. Специальные условия для делегаций, спортивных команд, командированных гостей, студентов, абитуриентов, сотрудников и групп уточняйте в гостинице: +7 (4012) 972-377.';if(/отзыв/.test(s))return 'В разделе «Отзывы» собраны ссылки на Яндекс Путешествия и Островок.';if(/новост|афиш/.test(s))return 'В разделе «Новости» есть полезные материалы и ссылка на туристическую афишу региона.';if(/цен|стоим|брон|номер|тариф/.test(s))return 'Есть одноместный стандарт (от 18 м²), двухместный стандарт (от 24 м²) и двухместный повышенного комфорта (от 28 м²). Актуальные цены и наличие проверьте в разделе «Бронирование».';if(/заезд|выезд|засел|время/.test(s))return 'Заезд с 14:00, выезд до 12:00. Другие условия согласуйте с администратором.';if(/парков|машин/.test(s))return 'При гостинице есть гостевая парковка. Условия уточняются на стойке регистрации.';if(/завтрак|кафе|питан|обед/.test(s))return 'В кафе доступны завтрак и обед. Питание оплачивается отдельно. Завтрак с 8:00 до 10:00.';if(/wifi|wi-fi|интернет|вай/.test(s))return 'Wi-Fi бесплатно в номерах и на территории гостиницы.';if(/город|посмотр|маршрут|достопримеч|калининград/.test(s))return 'Начните с острова Канта, Музея янтаря и Амалиенау. Ссылки на маршруты есть в разделе «Калининград».';if(/адрес|проезд|где/.test(s))return 'Калининград, улица Артиллерийская, 62. Маршрут доступен в разделе «Контакты».';if(/багаж|такси/.test(s))return 'Администратор поможет с хранением багажа и вызовом такси. Телефон +7 (4012) 972-377.';return 'Этот вопрос лучше уточнить у администратора: +7 (4012) 972-377.'}function add(s,c){let el=document.createElement('div');el.className='bubble '+c;el.textContent=s;$('#messages').append(el);$('#messages').scrollTop=$('#messages').scrollHeight}function send(s){if(!s.trim())return;add(s,'user');add(answer(s),'');$('#chat-input').value=''}$('#chat-form').onsubmit=e=>{e.preventDefault();send($('#chat-input').value)};$$('.quick button').forEach(x=>x.onclick=()=>send(x.textContent));document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (!chat.hidden) {
    toggleChat(false);
  } else {
    closeMenu(true);
  }
});

const oldLinks = {"rooms":"rooms.html","services":"services.html","cafe":"services.html#cafe","offers":"offers.html","business":"offers.html#business","concierge":"guests.html#concierge","city":"guests.html#city","faq":"guests.html#faq","news":"news.html","about":"about.html","gallery":"about.html#gallery","reviews":"about.html#reviews","contacts":"contacts.html","booking":BOOKING_URL,"home":"index.html"};
const legacyAnchor = location.hash.slice(1);
if ((location.pathname.endsWith('/') || location.pathname.endsWith('/index.html')) &&
    Object.hasOwn(oldLinks, legacyAnchor) && !document.getElementById(legacyAnchor)) {
  location.replace(oldLinks[legacyAnchor]);
}

const photoButton = $('[data-photo]');
if (photoButton) photoButton.addEventListener('click', () => $('#photo-dialog').showModal());

const tabs = $$('.room-tabs [role="tab"]');
function setRoomTab(tab, focus) {
  for (const item of tabs) {
    const active = item === tab;
    item.setAttribute('aria-selected', String(active));
    item.tabIndex = active ? 0 : -1;
    document.getElementById(item.getAttribute('aria-controls')).hidden = !active;
  }
  if (focus) tab.focus();
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => setRoomTab(tab, false));
  tab.addEventListener('keydown', event => {
    const { key } = event;
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(key)) return;
    event.preventDefault();
    const next = key === 'Home' ? 0 : key === 'End' ? tabs.length - 1 : (index + (key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    setRoomTab(tabs[next], true);
  });
});
