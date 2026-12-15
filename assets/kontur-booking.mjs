// Official Kontur.Hotel widget v2; public hotel identifier, not an API credential.
export const HOTEL_ID = '7d2bedc5-4fc5-4c5e-8981-72580931780c';
export const WIDGET_URL = 'https://bookonline24.ru/widget.js';
export const HOTEL_PAGE = 'https://gostinicza-akademicheskaya.bookonline24.ru/';

export function widgetModules(width) {
  const compact = width < 960;
  return [
    { type: 'bookingForm', inline: !compact, appearance: { container: 'kontur-search' } },
    { type: 'roomsList', appearance: { container: 'kontur-rooms' } },
    { type: 'availabilityCalendar', months: compact ? 1 : 2, appearance: { container: 'kontur-calendar' } },
    ...(width < 576 ? [{ type: 'showCheckAvailabilityButtonForMobileDevices', appearance: { container: 'kontur-mobile' } }] : [])
  ];
}

export function startWidget(widget, width, onError) {
  widget.init({ hotelId: HOTEL_ID, version: '2', hooks: { onError } });
  for (const module of widgetModules(width)) widget.add(module);
}

export function attachBooking(document, window) {
  const button = document.getElementById('kontur-open');
  const status = document.getElementById('kontur-status');
  const panels = document.getElementById('kontur-panels');
  if (!button || !status || !panels) return;
  let state = 'idle';
  let script;
  let timer;
  let observer;
  const fallback = document.getElementById('kontur-fallback');
  const frame = document.getElementById('kontur-fallback-frame');
  function rendered() {
    if (state !== 'loading') return;
    if (!document.getElementById('kontur-search')?.querySelector('iframe,input,select,button,form')) return;
    window.clearTimeout(timer);
    observer?.disconnect();
    state = 'started';
    status.textContent = 'Выберите даты проживания. Если поиск недоступен, откройте страницу бронирования по ссылке.';
  }
  function failed() {
    window.clearTimeout(timer);
    if (state === 'failed') return;
    state = 'failed';
    observer?.disconnect();
    status.textContent = 'Встроенный модуль не загрузился. Открываем страницу бронирования гостиницы. Также доступна форма запроса администратору ниже.';
    if (fallback && frame) { fallback.hidden = false; frame.src = HOTEL_PAGE; }
    panels.hidden = true;
    button.disabled = true;
    // Do not retry initialization in the same page or log booking/guest details.
  }
  document.addEventListener?.('securitypolicyviolation', event => {
    if (state !== 'loading' && state !== 'started') return;
    try {
      const host = new URL(event.blockedURI).hostname;
      if (host === 'bookonline24.ru' || host.endsWith('.bookonline24.ru')) failed();
    } catch { /* No guest information or URLs are logged. */ }
  });
  button.addEventListener('click', () => {
    if (state !== 'idle') return;
    state = 'loading';
    button.disabled = true;
    status.textContent = 'Загружаем модуль Контур.Отеля…';
    script = document.createElement('script');
    script.src = WIDGET_URL;
    script.async = true;
    script.referrerPolicy = 'strict-origin-when-cross-origin';
    script.onerror = failed;
    script.onload = () => {
      if (state !== 'loading' || panels.hidden === false) return;
      if (!window.HotelWidget || typeof window.HotelWidget.init !== 'function' || typeof window.HotelWidget.add !== 'function') { failed(); return; }
      try {
        panels.hidden = false;
        if (window.MutationObserver) {
          observer = new window.MutationObserver(rendered);
          observer.observe(panels, { childList: true, subtree: true });
        }
        startWidget(window.HotelWidget, Math.min(window.innerWidth, panels.clientWidth || window.innerWidth), failed);
        rendered();
      } catch { failed(); }
    };
    timer = window.setTimeout(failed, 15000);
    document.head.append(script);
  });
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') attachBooking(document, window);
