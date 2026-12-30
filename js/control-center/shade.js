/* ============================================================
   ColorOS 17 · Control Center · Shade
   Управление открытием/закрытием шторки:
     - Открытие: свайп от верхнего края, клик по статус-бару
     - Режимы: split (Центр управления / Уведомления) и unified
     - Закрытие: свайп вверх, клик по scrim, Esc
     - Жесты горизонтального переключения между панелями
     - Синхронизация с SystemState (ccOpen, ccMode, ccLayout)
   ============================================================ */

import SystemState from '../core/state.js';
import { qs, addClass, removeClass, toggleClass } from '../core/renderer.js';
import { attachSwipe, detectEdgeSwipe } from '../core/gestures.js';

/* ============================================================
   СОСТОЯНИЕ
   ============================================================ */
let moduleEl = null;
let shadeEl = null;
let splitEl = null;
let scrimEl = null;
let unifiedEl = null;

let detachEdgeSwipe = null;
let detachGlobalSwipe = null;
let detachSplitSwipe = null;

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
function initShade() {
  moduleEl = qs('#ccModule');
  shadeEl = qs('#ccShade');
  splitEl = qs('#ccSplit');
  scrimEl = qs('#ccScrim');
  unifiedEl = qs('#ccUnified');

  if (!moduleEl) return;

  bindScrimClick();
  bindEdgeSwipe();
  bindGlobalSwipe();
  bindSplitSwipe();
  bindKeyboard();
  bindStateChanges();

  /* Применяем стартовое состояние */
  applyLayout(SystemState.ccLayout);
}

/* ============================================================
   ОТКРЫТИЕ / ЗАКРЫТИЕ
   ============================================================ */
export function openCC(mode = 'controls') {
  if (!moduleEl) return;

  SystemState.set('ccOpen', true);
  SystemState.set('ccMode', mode);

  moduleEl.classList.add('open');

  if (SystemState.ccLayout === 'split') {
    /* Split-режим */
    splitEl.style.display = 'flex';
    unifiedEl.style.display = 'none';
    splitEl.classList.toggle('show-notifs', mode === 'notifs');
  } else {
    /* Unified-режим */
    splitEl.style.display = 'none';
    unifiedEl.style.display = 'flex';
  }

  /* Дополнительные подсистемы */
  if (window.CC && typeof CC.renderTiles === 'function') {
    CC.renderTiles();
  }
  if (window.CC && typeof CC.renderNotifs === 'function') {
    CC.renderNotifs();
  }

  /* Эмит для модуля плиток */
  document.dispatchEvent(new CustomEvent('cc:opened', { detail: { mode } }));
}

export function closeCC() {
  if (!moduleEl) return;
  SystemState.set('ccOpen', false);
  moduleEl.classList.remove('open');
  document.dispatchEvent(new CustomEvent('cc:closed'));
}

export function toggleCC(mode = 'controls') {
  if (SystemState.ccOpen) closeCC();
  else openCC(mode);
}

/* ============================================================
   SCRIM — клик для закрытия
   ============================================================ */
function bindScrimClick() {
  if (!scrimEl) return;
  scrimEl.addEventListener('pointerup', () => closeCC());
}

/* ============================================================
   СВАЙП ОТ ВЕРХНЕГО КРАЯ
   ============================================================ */
function bindEdgeSwipe() {
  /* Свайп по верхней зоне экрана — открыть шторку */
  detachEdgeSwipe = detectEdgeSwipe(document.body, {
    edge: 'top',
    size: 28,
    onStart(x, y) {
      /* Не мешаем, если открыто приложение */
      if (SystemState.appOpen) return;
      if (SystemState.ccOpen) return;
    },
    onMove(x, y, dx, dy) {
      if (dy > 40 && !SystemState.ccOpen && !SystemState.appOpen) {
        const screenWidth = window.innerWidth;
        const isRightHalf = x > screenWidth / 2;

        if (SystemState.ccLayout === 'split') {
          openCC(isRightHalf ? 'controls' : 'notifs');
        } else {
          openCC('controls');
        }
      }
    },
    onEnd(dx, dy) {
      /* Открытие уже произошло в onMove */
    }
  });
}

/* ============================================================
   ГЛОБАЛЬНЫЕ СВАЙПЫ В ОТКРЫТОМ СОСТОЯНИИ
   ============================================================ */
function bindGlobalSwipe() {
  if (!moduleEl) return;

  /* Свайп вверх внутри шторки — закрыть */
  let startY = 0;

  moduleEl.addEventListener('pointerdown', (e) => {
    if (!SystemState.ccOpen) return;
    /* Игнорируем, если это тап по интерактивному элементу */
    if (e.target.closest('button, .cc-tile, .cc-capsule, .cc-slider-track')) return;
    if (e.target.closest('.cc-panel')) {
      /* Запоминаем точку старта только на "пустых" местах */
      startY = e.clientY;
    }
  }, { passive: true });

  moduleEl.addEventListener('pointermove', (e) => {
    if (!SystemState.ccOpen) return;
    if (startY === 0) return;
    const dy = e.clientY - startY;
    if (dy < -60) {
      startY = 0;
      closeCC();
    }
  }, { passive: true });

  moduleEl.addEventListener('pointerup', () => {
    startY = 0;
  }, { passive: true });
}

/* ============================================================
   ГОРИЗОНТАЛЬНЫЙ СВАЙП МЕЖДУ ПАНЕЛЯМИ (SPLIT)
   ============================================================ */
function bindSplitSwipe() {
  if (!splitEl) return;

  let startX = 0;
  let startY = 0;
  let active = false;

  splitEl.addEventListener('pointerdown', (e) => {
    if (SystemState.ccLayout !== 'split') return;
    if (!SystemState.ccOpen) return;
    if (e.target.closest('button, .cc-tile, .cc-capsule, .cc-slider-track, .cc-media')) return;
    active = true;
    startX = e.clientX;
    startY = e.clientY;
  }, { passive: true });

  splitEl.addEventListener('pointerup', (e) => {
    if (!active) return;
    active = false;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) {
        /* Свайп влево — переключаем на уведомления */
        splitEl.classList.add('show-notifs');
        SystemState.set('ccMode', 'notifs');
      } else {
        /* Свайп вправо — возвращаемся к центру управления */
        splitEl.classList.remove('show-notifs');
        SystemState.set('ccMode', 'controls');
      }
    }
  }, { passive: true });

  splitEl.addEventListener('pointercancel', () => {
    active = false;
  }, { passive: true });
}

/* ============================================================
   КЛАВИАТУРА (Esc для закрытия)
   ============================================================ */
function bindKeyboard() {
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && SystemState.ccOpen) {
      /* Не закрываем, если открыт попап или power-меню */
      const popupOpen = qs('#ccPopup') && qs('#ccPopup').classList.contains('open');
      const powerOpen = qs('#ccPower') && qs('#ccPower').classList.contains('open');
      if (!popupOpen && !powerOpen) {
        closeCC();
      }
    }
    /* Alt+C — открыть шторку (для тестов на десктопе) */
    if (e.altKey && e.code === 'KeyC') {
      openCC('controls');
    }
  });
}

/* ============================================================
   ПРИМЕНЕНИЕ LAYOUT
   ============================================================ */
function applyLayout(layout) {
  if (!splitEl || !unifiedEl) return;

  if (layout === 'unified') {
    splitEl.style.display = 'none';
    unifiedEl.style.display = SystemState.ccOpen ? 'flex' : 'none';
    if (SystemState.ccOpen && window.CC && typeof CC.renderUnified === 'function') {
      CC.renderUnified();
    }
  } else {
    splitEl.style.display = 'flex';
    unifiedEl.style.display = 'none';
  }
}

/* ============================================================
   РЕАКЦИЯ НА ИЗМЕНЕНИЯ STATE
   ============================================================ */
function bindStateChanges() {
  SystemState.on('ccLayout', (layout) => {
    applyLayout(layout);
  });

  SystemState.on('ccMode', (mode) => {
    if (!SystemState.ccOpen) return;
    if (SystemState.ccLayout === 'split') {
      splitEl.classList.toggle('show-notifs', mode === 'notifs');
    }
  });
}

/* ============================================================
   ПУБЛИЧНЫЙ API
   ============================================================ */
export function initShadeController() {
  initShade();

  return {
    open: openCC,
    close: closeCC,
    toggle: toggleCC
  };
}

/* ============================================================
   АВТО-ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initShadeController);
  } else {
    initShadeController();
  }
}

export default {
  openCC,
  closeCC,
  toggleCC,
  initShadeController
};
