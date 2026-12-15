// Official Kontur.Hotel widget v2; public hotel identifier, not an API credential.
export const HOTEL_ID = '7d2bedc5-4fc5-4c5e-8981-72580931780c';
export const WIDGET_URL = 'https://bookonline24.ru/widget.js';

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
  function failed() {
    window.clearTimeout(timer);
    state = 'failed';
    status.textContent = 'Не удалось загрузить онлайн-бронирование. Воспользуйтесь формой запроса ниже или свяжитесь с администратором.';
    panels.hidden = true;
    button.disabled = true;
    // Do not retry initialization in the same page or log booking/guest details.
  }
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
      if (state !== 'loading') return;
      window.clearTimeout(timer);
      if (!window.HotelWidget || typeof window.HotelWidget.init !== 'function' || typeof window.HotelWidget.add !== 'function') { failed(); return; }
      try {
        panels.hidden = false;
        startWidget(window.HotelWidget, Math.min(window.innerWidth, panels.clientWidth || window.innerWidth), failed);
        if (state !== 'failed') {
          state = 'started';
          status.textContent = 'Выберите даты и проверьте наличие номеров. Если модуль не отображается, воспользуйтесь формой запроса ниже.';
        }
      } catch { failed(); }
    };
    timer = window.setTimeout(failed, 15000);
    document.head.append(script);
  });
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') attachBooking(document, window);
