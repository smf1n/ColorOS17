/* ============================================================
   ColorOS 17 · Control Center · Power Menu
   Вертикальный слайдер-капсула:
     - Верхний порог → перезагрузка
     - Нижний порог → выключение
     - Затемнение экрана на 1.5-2 секунды
   ============================================================ */

import SystemState from '../core/state.js';
import { qs } from '../core/renderer.js';
import { icon as svgIcon } from '../../assets/icons.js';

/* ============================================================
   ЭЛЕМЕНТЫ
   ============================================================ */
let powerEl = null;
let trackEl = null;
let knobEl = null;

/* ============================================================
   СОСТОЯНИЕ
   ============================================================ */
let dragging = false;
let startY = 0;
let startPct = 0.5;
let pointerId = null;

const MIN_PCT = 0.05;
const MAX_PCT = 0.95;
const REBOOT_THRESHOLD = 0.15;   /* верх */
const SHUTDOWN_THRESHOLD = 0.85;  /* низ */

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
export function initPowerMenu() {
  powerEl = qs('#ccPower');
  trackEl = qs('#ccPowerKnob')?.parentElement;
  knobEl = qs('#ccPowerKnob');

  if (!powerEl || !trackEl || !knobEl) return null;

  /* Иконка питания внутри кноба */
  knobEl.innerHTML = svgIcon('power', { size: 26 });

  bindBackdrop();
  bindKnob();

  return {
    open: openPowerMenu,
    close: closePowerMenu
  };
}

/* ============================================================
   ОТКРЫТИЕ / ЗАКРЫТИЕ
   ============================================================ */
export function openPowerMenu() {
  if (!powerEl) return;
  setKnobPct(0.5);
  powerEl.classList.add('open');
}

export function closePowerMenu() {
  if (!powerEl) return;
  powerEl.classList.remove('open');
}

function bindBackdrop() {
  powerEl.addEventListener('pointerup', (e) => {
    if (e.target === powerEl) closePowerMenu();
  });
}

/* ============================================================
   КНОБ — ПЕРЕТАСКИВАНИЕ
   ============================================================ */
function bindKnob() {
  knobEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragging = true;
    pointerId = e.pointerId;
    startY = e.clientY;
    startPct = getKnobPct();
    try { knobEl.setPointerCapture(pointerId); } catch (_) {}
    e.stopPropagation();
  }, { passive: true });

  knobEl.addEventListener('pointermove', (e) => {
    if (!dragging || e.pointerId !== pointerId) return;

    const rect = trackEl.getBoundingClientRect();
    const dy = (e.clientY - startY) / rect.height;
    const nextPct = clamp(startPct + dy, MIN_PCT, MAX_PCT);
    setKnobPct(nextPct);
  }, { passive: true });

  const stop = (e) => {
    if (!dragging) return;
    if (e && e.pointerId !== pointerId) return;
    dragging = false;
    try { knobEl.releasePointerCapture(pointerId); } catch (_) {}
    pointerId = null;
    onRelease();
  };

  knobEl.addEventListener('pointerup', stop, { passive: true });
  knobEl.addEventListener('pointercancel', stop, { passive: true });
}

/* ============================================================
   ОПРЕДЕЛЕНИЕ ПОРОГОВ
   ============================================================ */
function onRelease() {
  const pct = getKnobPct();

  if (pct <= REBOOT_THRESHOLD) {
    /* Перезагрузка */
    closePowerMenu();
    simulateReboot();
  } else if (pct >= SHUTDOWN_THRESHOLD) {
    /* Выключение */
    closePowerMenu();
    simulateShutdown();
  } else {
    /* Возврат в центр */
    setKnobPct(0.5);
  }
}

function simulateReboot() {
  const app = qs('#app');
  if (!app) return;

  app.style.transition = 'filter 400ms';
  app.style.filter = 'brightness(0)';

  setTimeout(() => {
    app.style.filter = '';
    app.style.transition = '';
  }, 1500);
}

function simulateShutdown() {
  const app = qs('#app');
  if (!app) return;

  app.style.transition = 'filter 400ms';
  app.style.filter = 'brightness(0)';

  setTimeout(() => {
    app.style.filter = '';
    app.style.transition = '';
  }, 2000);
}

/* ============================================================
   УТИЛИТЫ
   ============================================================ */
function getKnobPct() {
  const rect = trackEl.getBoundingClientRect();
  const knobRect = knobEl.getBoundingClientRect();
  const centerY = knobRect.top + knobRect.height / 2;
  return (centerY - rect.top) / rect.height;
}

function setKnobPct(pct) {
  pct = clamp(pct, MIN_PCT, MAX_PCT);
  knobEl.style.top = (pct * 100) + '%';
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export default {
  initPowerMenu,
  openPowerMenu,
  closePowerMenu
};
