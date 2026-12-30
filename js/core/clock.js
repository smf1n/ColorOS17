/* ============================================================
   ColorOS 17 · Core · Clock
   Живые часы и дата. Один тикер на всю систему.
   Обновляет все элементы с [data-clock], [data-date], [data-clock-sec].
   ============================================================ */

const DAYS_FULL = [
  'Воскресенье', 'Понедельник', 'Вторник', 'Среда',
  'Четверг', 'Пятница', 'Суббота'
];
const DAYS_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

const MONTHS_FULL = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'
];
const MONTHS_SHORT = [
  'янв', 'фев', 'мар', 'апр', 'мая', 'июн',
  'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'
];

const pad2 = n => (n < 10 ? '0' + n : '' + n);

/* ---------- Форматтеры ---------- */
function formatHM(date) {
  return pad2(date.getHours()) + ':' + pad2(date.getMinutes());
}

function formatHMS(date) {
  return pad2(date.getHours()) + ':' + pad2(date.getMinutes()) + ':' + pad2(date.getSeconds());
}

function formatDateFull(date) {
  return DAYS_FULL[date.getDay()] + ', ' + date.getDate() + ' ' + MONTHS_FULL[date.getMonth()];
}

function formatDateShort(date) {
  return DAYS_SHORT[date.getDay()] + ', ' + date.getDate() + ' ' + MONTHS_SHORT[date.getMonth()] + '.';
}

function formatDateOnly(date) {
  return date.getDate() + ' ' + MONTHS_FULL[date.getMonth()];
}

function formatDayOnly(date) {
  return DAYS_FULL[date.getDay()];
}

function formatTimeForCity(date, offsetHours) {
  const utc = date.getTime() + date.getTimezoneOffset() * 60000;
  const city = new Date(utc + offsetHours * 3600000);
  return {
    hm: formatHM(city),
    hms: formatHMS(city),
    day: DAYS_SHORT[city.getDay()],
    date: city.getDate() + ' ' + MONTHS_SHORT[city.getMonth()],
    isNight: city.getHours() < 6 || city.getHours() >= 22,
    hours: city.getHours(),
    minutes: city.getMinutes(),
    seconds: city.getSeconds()
  };
}

/* ---------- Обновление DOM ---------- */
function updateAll(date) {
  const hm = formatHM(date);
  const hms = formatHMS(date);

  /* Часы MM:HH */
  document.querySelectorAll('[data-clock="hm"]').forEach(el => {
    if (el.textContent !== hm) el.textContent = hm;
  });

  /* Часы с секундами */
  document.querySelectorAll('[data-clock="hms"]').forEach(el => {
    if (el.textContent !== hms) el.textContent = hms;
  });

  /* Только секунды */
  document.querySelectorAll('[data-clock="sec"]').forEach(el => {
    const s = pad2(date.getSeconds());
    if (el.textContent !== s) el.textContent = s;
  });

  /* Дата полная: «Понедельник, 30 декабря» */
  document.querySelectorAll('[data-date="full"]').forEach(el => {
    const t = formatDateFull(date);
    if (el.textContent !== t) el.textContent = t;
  });

  /* Дата короткая: «Ср, 30 дек.» */
  document.querySelectorAll('[data-date="short"]').forEach(el => {
    const t = formatDateShort(date);
    if (el.textContent !== t) el.textContent = t;
  });

  /* Только день месяца: «30 декабря» */
  document.querySelectorAll('[data-date="only"]').forEach(el => {
    const t = formatDateOnly(date);
    if (el.textContent !== t) el.textContent = t;
  });

  /* Только день недели: «Понедельник» */
  document.querySelectorAll('[data-date="day"]').forEach(el => {
    const t = formatDayOnly(date);
    if (el.textContent !== t) el.textContent = t;
  });
}

/* ---------- Тикер ----------
   Синхронизируем с реальной секундой, чтобы не было дрейфа.
   На 120 Гц обновление раз в секунду — норм.
   Плюс: используем setTimeout до следующей секунды + 10 мс,
   чтобы не тикать 60 раз в секунду. */
let tickTimer = null;

function scheduleTick() {
  const now = new Date();
  const msToNext = 1000 - now.getMilliseconds() + 10;
  tickTimer = setTimeout(() => {
    updateAll(new Date());
    scheduleTick();
  }, msToNext);
}

/* ---------- Публичный API ---------- */
export function startClock() {
  if (tickTimer) return;
  updateAll(new Date());
  scheduleTick();
}

export function stopClock() {
  if (tickTimer) {
    clearTimeout(tickTimer);
    tickTimer = null;
  }
}

/* Принудительное обновление (например, после смены локали) */
export function refreshClock() {
  updateAll(new Date());
}

/* Утилиты для других модулей */
export const ClockUtils = {
  formatHM,
  formatHMS,
  formatDateFull,
  formatDateShort,
  formatDateOnly,
  formatDayOnly,
  formatTimeForCity,
  pad2
};

export default ClockUtils;
