/* ============================================================
   ColorOS 17 · Apps · Clock
   Экран «Часы» с плавающей панелью вкладок:
     - Будильник (по умолчанию): карточки с временем,
       подписями дней, рабочими тумблерами, FAB «+»
     - Часы (мировое время): крупные часы с секундами,
       карточки городов (Москва, Токио, Лондон, Нью-Йорк)
     - Секундомер: моноширинный таймер в стеклянном круге,
       кнопки Старт/Пауза и Круг/Сброс, список отсечек
     - Таймер: ввод минут/секунд, обратный отсчёт
   ============================================================ */

import SystemState from '../core/state.js';
import { registerApp } from './registry.js';
import { qs, h } from '../core/renderer.js';
import { icon as svgIcon } from '../../assets/icons.js';
import { onFrame } from '../core/raf.js';

/* ============================================================
   СОСТОЯНИЕ
   ============================================================ */
let rootEl = null;
let activeTab = 'alarm';
let tickerOff = null;

const state = {
  /* Будильники */
  alarms: [
    { id: 1, time: '07:30', label: 'Пн, Вт, Ср, Чт, Пт', enabled: true },
    { id: 2, time: '08:45', label: 'Выходные', enabled: true },
    { id: 3, time: '10:00', label: 'Ежедневно', enabled: false }
  ],

  /* Мировое время */
  cities: [
    { name: 'Москва',    offset: 3 },
    { name: 'Токио',     offset: 9 },
    { name: 'Лондон',    offset: 0 },
    { name: 'Нью-Йорк',  offset: -5 }
  ],

  /* Секундомер */
  stopwatch: {
    running: false,
    startTime: 0,
    elapsed: 0,
    laps: []
  },

  /* Таймер */
  timer: {
    running: false,
    totalMs: 0,
    remainingMs: 0,
    endTime: 0
  }
};

/* ============================================================
   РЕНДЕР КОРНЯ
   ============================================================ */
function render() {
  if (!rootEl) return;

  rootEl.innerHTML = `
    <div class="cos-clock-root">
      <div class="cos-clock-scroll" id="clockScroll">
        <div class="cos-clock-tab ${activeTab === 'alarm' ? 'active' : ''}" data-tab="alarm">
          ${renderAlarmTab()}
        </div>
        <div class="cos-clock-tab ${activeTab === 'world' ? 'active' : ''}" data-tab="world">
          ${renderWorldTab()}
        </div>
        <div class="cos-clock-tab ${activeTab === 'stopwatch' ? 'active' : ''}" data-tab="stopwatch">
          ${renderStopwatchTab()}
        </div>
        <div class="cos-clock-tab ${activeTab === 'timer' ? 'active' : ''}" data-tab="timer">
          ${renderTimerTab()}
        </div>
      </div>

      <nav class="cos-floating-tabs" id="clockTabs" aria-label="Вкладки часов">
        <button class="cos-floating-tab ${activeTab === 'alarm' ? 'active' : ''}" data-tab="alarm">Будильник</button>
        <button class="cos-floating-tab ${activeTab === 'world' ? 'active' : ''}" data-tab="world">Часы</button>
        <button class="cos-floating-tab ${activeTab === 'stopwatch' ? 'active' : ''}" data-tab="stopwatch">Секундомер</button>
        <button class="cos-floating-tab ${activeTab === 'timer' ? 'active' : ''}" data-tab="timer">Таймер</button>
      </nav>
    </div>
  `;

  bindTabs();
  bindAlarmTab();
  bindWorldTab();
  bindStopwatchTab();
  bindTimerTab();

  startTicker();
}

/* ============================================================
   ВКЛАДКА «БУДИЛЬНИК»
   ============================================================ */
function renderAlarmTab() {
  return `
    <h1 class="cos-header">Будильник</h1>

    <div class="cos-clock-alarms" id="clockAlarms">
      ${state.alarms.map(a => `
        <div class="cos-card cos-alarm-card ${a.enabled ? '' : 'disabled'}" data-alarm="${a.id}">
          <div class="cos-alarm-info">
            <div class="cos-alarm-time">${a.time}</div>
            <div class="cos-alarm-label">${a.label}</div>
          </div>
          <div class="cos-switch ${a.enabled ? 'on' : ''}" data-alarm-switch="${a.id}"></div>
        </div>
      `).join('')}
    </div>

    <button class="cos-fab" id="alarmAddBtn" aria-label="Добавить будильник">
      ${svgIcon('plus', { size: 24 })}
    </button>
  `;
}

function bindAlarmTab() {
  const alarmsEl = qs('#clockAlarms', rootEl);
  if (!alarmsEl) return;

  alarmsEl.addEventListener('pointerup', (e) => {
    const switchEl = e.target.closest('.cos-switch');
    if (switchEl) {
      const id = parseInt(switchEl.dataset.alarmSwitch, 10);
      const alarm = state.alarms.find(a => a.id === id);
      if (!alarm) return;
      alarm.enabled = !alarm.enabled;
      switchEl.classList.toggle('on', alarm.enabled);
      const card = switchEl.closest('.cos-alarm-card');
      if (card) card.classList.toggle('disabled', !alarm.enabled);
      e.stopPropagation();
    }
  });

  const addBtn = qs('#alarmAddBtn', rootEl);
  if (addBtn) {
    addBtn.addEventListener('pointerup', () => {
      /* Простое добавление нового будильника */
      const now = new Date();
      const hh = String((now.getHours() + 1) % 24).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const newId = state.alarms.length ? Math.max(...state.alarms.map(a => a.id)) + 1 : 1;
      state.alarms.push({
        id: newId,
        time: `${hh}:${mm}`,
        label: 'Новый',
        enabled: true
      });
      render();
    });
  }
}

/* ============================================================
   ВКЛАДКА «МИРОВОЕ ВРЕМЯ»
   ============================================================ */
function renderWorldTab() {
  return `
    <div class="cos-world-header">
      <div class="cos-world-clock" data-clock="hms">00:00:00</div>
      <div class="cos-world-date" data-date="full">Понедельник, 30 декабря</div>
    </div>

    <div class="cos-world-cities" id="worldCities">
      ${state.cities.map((c, idx) => `
        <div class="cos-card cos-world-card" data-city="${idx}">
          <div class="cos-world-city-info">
            <div class="cos-world-city-name">${c.name}</div>
            <div class="cos-world-city-offset">${formatOffset(c.offset)}</div>
          </div>
          <div class="cos-world-city-time" data-city-time="${idx}">--:--</div>
        </div>
      `).join('')}
    </div>
  `;
}

function formatOffset(offset) {
  if (offset === 0) return 'GMT';
  return (offset > 0 ? '+' : '') + offset + ' ч';
}

function updateWorldCities() {
  if (!rootEl) return;
  const now = new Date();
  state.cities.forEach((c, idx) => {
    const el = qs(`[data-city-time="${idx}"]`, rootEl);
    if (!el) return;
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    const city = new Date(utc + c.offset * 3600000);
    const hh = String(city.getHours()).padStart(2, '0');
    const mm = String(city.getMinutes()).padStart(2, '0');
    el.textContent = `${hh}:${mm}`;
  });
}

function bindWorldTab() {
  updateWorldCities();
}

/* ============================================================
   ВКЛАДКА «СЕКУНДОМЕР»
   ============================================================ */
function renderStopwatchTab() {
  return `
    <div class="cos-stopwatch-wrap">
      <div class="cos-stopwatch-circle">
        <div class="cos-stopwatch-time" id="stopwatchTime">00:00.00</div>
      </div>

      <div class="cos-stopwatch-buttons">
        <button class="cos-capsule-btn" id="swLapBtn" disabled>Круг</button>
        <button class="cos-capsule-btn accent" id="swStartBtn">${state.stopwatch.running ? 'Пауза' : 'Старт'}</button>
      </div>

      <div class="cos-stopwatch-laps" id="swLaps"></div>
    </div>
  `;
}

function bindStopwatchTab() {
  const startBtn = qs('#swStartBtn', rootEl);
  const lapBtn = qs('#swLapBtn', rootEl);

  if (startBtn) {
    startBtn.addEventListener('pointerup', () => {
      toggleStopwatch();
    });
  }

  if (lapBtn) {
    lapBtn.addEventListener('pointerup', () => {
      if (state.stopwatch.running) {
        recordLap();
      } else {
        resetStopwatch();
      }
    });
  }

  updateStopwatchUI();
}

function toggleStopwatch() {
  const sw = state.stopwatch;
  if (sw.running) {
    /* Пауза */
    sw.elapsed += performance.now() - sw.startTime;
    sw.running = false;
  } else {
    /* Старт/продолжение */
    sw.startTime = performance.now();
    sw.running = true;
  }
  updateStopwatchUI();
}

function resetStopwatch() {
  const sw = state.stopwatch;
  sw.running = false;
  sw.elapsed = 0;
  sw.startTime = 0;
  sw.laps = [];
  updateStopwatchUI();
  renderLaps();
}

function recordLap() {
  const sw = state.stopwatch;
  const current = sw.elapsed + (performance.now() - sw.startTime);
  sw.laps.unshift(current);
  renderLaps();
}

function updateStopwatchUI() {
  if (!rootEl) return;
  const startBtn = qs('#swStartBtn', rootEl);
  const lapBtn = qs('#swLapBtn', rootEl);

  if (startBtn) {
    startBtn.textContent = state.stopwatch.running ? 'Пауза' : 'Старт';
  }

  if (lapBtn) {
    if (state.stopwatch.running) {
      lapBtn.textContent = 'Круг';
      lapBtn.disabled = false;
    } else if (state.stopwatch.elapsed > 0) {
      lapBtn.textContent = 'Сброс';
      lapBtn.disabled = false;
    } else {
      lapBtn.textContent = 'Круг';
      lapBtn.disabled = true;
    }
  }

  updateStopwatchTime();
}

function updateStopwatchTime() {
  if (!rootEl) return;
  const timeEl = qs('#stopwatchTime', rootEl);
  if (!timeEl) return;

  const sw = state.stopwatch;
  const current = sw.elapsed + (sw.running ? performance.now() - sw.startTime : 0);
  timeEl.textContent = formatStopwatchTime(current);
}

function formatStopwatchTime(ms) {
  const totalSec = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function renderLaps() {
  if (!rootEl) return;
  const lapsEl = qs('#swLaps', rootEl);
  if (!lapsEl) return;

  if (!state.stopwatch.laps.length) {
    lapsEl.innerHTML = '';
    return;
  }

  lapsEl.innerHTML = state.stopwatch.laps.map((lap, idx) => {
    const num = state.stopwatch.laps.length - idx;
    return `
      <div class="cos-stopwatch-lap">
        <span class="cos-stopwatch-lap-num">Круг ${num}</span>
        <span class="cos-stopwatch-lap-time">${formatStopwatchTime(lap)}</span>
      </div>
    `;
  }).join('');
}

/* ============================================================
   ВКЛАДКА «ТАЙМЕР»
   ============================================================ */
function renderTimerTab() {
  return `
    <div class="cos-timer-wrap">
      <div class="cos-timer-circle">
        <div class="cos-timer-time" id="timerTime">00:00</div>
        <div class="cos-timer-label" id="timerLabel">Таймер не запущен</div>
      </div>

      <div class="cos-timer-presets" id="timerPresets">
        <button class="cos-capsule-btn" data-timer-preset="60">1 мин</button>
        <button class="cos-capsule-btn" data-timer-preset="300">5 мин</button>
        <button class="cos-capsule-btn" data-timer-preset="600">10 мин</button>
        <button class="cos-capsule-btn" data-timer-preset="1800">30 мин</button>
      </div>

      <div class="cos-stopwatch-buttons">
        <button class="cos-capsule-btn" id="timerResetBtn">Сброс</button>
        <button class="cos-capsule-btn accent" id="timerStartBtn">Старт</button>
      </div>
    </div>
  `;
}

function bindTimerTab() {
  const startBtn = qs('#timerStartBtn', rootEl);
  const resetBtn = qs('#timerResetBtn', rootEl);
  const presetsEl = qs('#timerPresets', rootEl);

  if (startBtn) {
    startBtn.addEventListener('pointerup', () => toggleTimer());
  }

  if (resetBtn) {
    resetBtn.addEventListener('pointerup', () => resetTimer());
  }

  if (presetsEl) {
    presetsEl.addEventListener('pointerup', (e) => {
      const btn = e.target.closest('[data-timer-preset]');
      if (!btn) return;
      const seconds = parseInt(btn.dataset.timerPreset, 10);
      setTimer(seconds);
    });
  }

  updateTimerUI();
}

function setTimer(seconds) {
  const t = state.timer;
  t.totalMs = seconds * 1000;
  t.remainingMs = t.totalMs;
  t.running = false;
  t.endTime = 0;
  updateTimerUI();
}

function toggleTimer() {
  const t = state.timer;
  if (t.running) {
    /* Пауза */
    t.remainingMs = Math.max(0, t.endTime - performance.now());
    t.running = false;
  } else {
    if (t.remainingMs <= 0) {
      /* Если не задано — ставим 1 минуту по умолчанию */
      t.totalMs = 60000;
      t.remainingMs = 60000;
    }
    t.endTime = performance.now() + t.remainingMs;
    t.running = true;
  }
  updateTimerUI();
}

function resetTimer() {
  const t = state.timer;
  t.running = false;
  t.remainingMs = 0;
  t.totalMs = 0;
  t.endTime = 0;
  updateTimerUI();
}

function updateTimerUI() {
  if (!rootEl) return;
  const startBtn = qs('#timerStartBtn', rootEl);
  if (startBtn) {
    startBtn.textContent = state.timer.running ? 'Пауза' : 'Старт';
  }
  updateTimerTime();
}

function updateTimerTime() {
  if (!rootEl) return;
  const timeEl = qs('#timerTime', rootEl);
  const labelEl = qs('#timerLabel', rootEl);
  if (!timeEl) return;

  const t = state.timer;
  let remaining = t.remainingMs;
  if (t.running) {
    remaining = Math.max(0, t.endTime - performance.now());
  }

  const totalSec = Math.ceil(remaining / 1000);
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;

  timeEl.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  if (labelEl) {
    if (t.running) {
      labelEl.textContent = 'Идёт отсчёт';
    } else if (remaining > 0) {
      labelEl.textContent = 'Пауза';
    } else {
      labelEl.textContent = 'Таймер не запущен';
    }
  }
}

/* ============================================================
   ВКЛАДКИ
   ============================================================ */
function bindTabs() {
  const tabsEl = qs('#clockTabs', rootEl);
  if (!tabsEl) return;

  tabsEl.addEventListener('pointerup', (e) => {
    const btn = e.target.closest('.cos-floating-tab');
    if (!btn) return;
    const tab = btn.dataset.tab;
    if (!tab || tab === activeTab) return;
    switchTab(tab);
  });
}

function switchTab(tab) {
  activeTab = tab;

  if (rootEl) {
    rootEl.querySelectorAll('.cos-clock-tab').forEach(el => {
      el.classList.toggle('active', el.dataset.tab === tab);
    });
    rootEl.querySelectorAll('.cos-floating-tab').forEach(el => {
      el.classList.toggle('active', el.dataset.tab === tab);
    });
  }

  /* Специальные действия при переключении */
  if (tab === 'world') {
    updateWorldCities();
  }
}

/* ============================================================
   ТИКЕР (rAF)
   ============================================================ */
function startTicker() {
  if (tickerOff) return;

  tickerOff = onFrame(() => {
    if (!rootEl) return;

    /* Секундомер */
    if (state.stopwatch.running) {
      updateStopwatchTime();
    }

    /* Таймер */
    if (state.timer.running) {
      updateTimerTime();
      if (state.timer.endTime <= performance.now()) {
        state.timer.running = false;
        state.timer.remainingMs = 0;
        updateTimerUI();
      }
    }
  });
}

function stopTicker() {
  if (tickerOff) {
    tickerOff();
    tickerOff = null;
  }
}

/* ============================================================
   ПУБЛИЧНЫЙ API
   ============================================================ */
function openClock(root) {
  rootEl = root;
  render();
}

function closeClock() {
  stopTicker();
  rootEl = null;
}

/* ============================================================
   РЕГИСТРАЦИЯ
   ============================================================ */
registerApp({
  id: 'clock',
  label: 'Часы',
  icon: 'clock',
  themeMode: 'auto',
  bg: 'linear-gradient(135deg,#1c1c1e,#000)',
  open: openClock,
  close: closeClock
});

export { openClock, closeClock };
export default { open: openClock, close: closeClock };
