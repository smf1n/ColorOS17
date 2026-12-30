/* ============================================================
   ColorOS 17 · Control Center · Edit Studio
   Редактор кастомизации шторки:
     - Включение/выключение edit-режима
     - Тулбар: сброс, готово, компоновка, форма, подписи, акцент
     - Лоток доступных переключателей
     - Drag & drop плиток
     - Изменение размера (1×1 ↔ 2×1)
     - Удаление/добавление
   ============================================================ */

import SystemState from '../core/state.js';
import { qs, clear, icon as rendererIcon } from '../core/renderer.js';
import { icon as svgIcon } from '../../assets/icons.js';
import Tiles from './tiles.js';

/* ============================================================
   ЭЛЕМЕНТЫ
   ============================================================ */
let controlsEl = null;
let toolbarEl = null;
let trayEl = null;
let trayGridEl = null;
let gridEl = null;

let editMode = false;

/* ============================================================
   ДЕФОЛТЫ
   ============================================================ */
const DEFAULT_LAYOUT = Tiles.TILES.map(t => t.id);
const DEFAULT_TRAY = Tiles.TRAY_TILES.map(t => t.id);
const DEFAULT_ACCENT = '#1E6BFF';
const DEFAULT_SHAPE = 'circle';
const DEFAULT_LABELS = true;
const DEFAULT_COMPOSITION = 'split';

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
export function initEditStudio() {
  controlsEl = qs('#ccControls');
  toolbarEl = qs('#ccEditToolbar');
  trayEl = qs('#ccEditTray');
  trayGridEl = qs('#ccEditTrayGrid');
  gridEl = qs('#ccGrid');

  if (!controlsEl || !toolbarEl) return null;

  bindToolbarButtons();
  bindSwatches();
  bindColorDots();

  /* Реакция на внешний запрос edit-режима (long-press) */
  document.addEventListener('cc:request-edit', () => {
    if (!editMode) enterEditMode();
  });

  /* Реакция на кнопку «Карандаш» */
  const editBtn = qs('#ccEditBtn');
  if (editBtn) {
    editBtn.addEventListener('pointerup', () => {
      if (editMode) exitEditMode();
      else enterEditMode();
    });
  }

  /* Кнопка «Готово» */
  const doneBtn = qs('#ccDoneBtn');
  if (doneBtn) {
    doneBtn.addEventListener('pointerup', exitEditMode);
  }

  /* Кнопка «Сбросить» */
  const resetBtn = qs('#ccResetBtn');
  if (resetBtn) {
    resetBtn.addEventListener('pointerup', resetToDefaults);
  }

  return {
    enter: enterEditMode,
    exit: exitEditMode,
    reset: resetToDefaults,
    isEditMode: () => editMode
  };
}

/* ============================================================
   ВХОД / ВЫХОД ИЗ EDIT-РЕЖИМА
   ============================================================ */
export function enterEditMode() {
  editMode = true;
  SystemState.ccEditMode = true;
  if (controlsEl) controlsEl.classList.add('cc-edit-mode');
  document.dispatchEvent(new CustomEvent('cc:edit-mode', { detail: true }));
}

export function exitEditMode() {
  editMode = false;
  SystemState.ccEditMode = false;
  if (controlsEl) controlsEl.classList.remove('cc-edit-mode');
  document.dispatchEvent(new CustomEvent('cc:edit-mode', { detail: false }));
}

/* ============================================================
   ТУЛБАР — КНОПКИ
   ============================================================ */
function bindToolbarButtons() {
  /* Кнопки уже навешены в initEditStudio — здесь ничего не делаем */
}

/* ============================================================
   SWATCH BUTTONS (компоновка / форма / подписи)
   ============================================================ */
function bindSwatches() {
  if (!toolbarEl) return;

  toolbarEl.querySelectorAll('.cc-swatch-btn').forEach(btn => {
    btn.addEventListener('pointerup', () => {
      if (btn.dataset.layout) {
        SystemState.ccLayout = btn.dataset.layout;
        SystemState._emit('ccLayout', btn.dataset.layout);
      }
      if (btn.dataset.shape) {
        SystemState.ccTileShape = btn.dataset.shape;
        /* Сбрасываем индивидуальные формы плиток */
        SystemState.ccTileCustomShapes = {};
      }
      if (btn.dataset.labels) {
        SystemState.ccTileLabels = btn.dataset.labels === 'on';
      }
      updateToolbarState();
      Tiles.render();
      Tiles.renderTray();
    });
  });
}

function updateToolbarState() {
  if (!toolbarEl) return;

  toolbarEl.querySelectorAll('.cc-swatch-btn').forEach(btn => {
    btn.classList.remove('active');
    if (btn.dataset.layout && btn.dataset.layout === SystemState.ccLayout) {
      btn.classList.add('active');
    }
    if (btn.dataset.shape && btn.dataset.shape === SystemState.ccTileShape) {
      btn.classList.add('active');
    }
    if (btn.dataset.labels && ((btn.dataset.labels === 'on') === SystemState.ccTileLabels)) {
      btn.classList.add('active');
    }
  });

  toolbarEl.querySelectorAll('.cc-color-dot').forEach(dot => {
    dot.classList.toggle('active', dot.dataset.color === SystemState.accentColor);
  });
}

/* ============================================================
   ЦВЕТНЫЕ ТОЧКИ (акцент)
   ============================================================ */
function bindColorDots() {
  if (!toolbarEl) return;

  toolbarEl.querySelectorAll('.cc-color-dot').forEach(dot => {
    dot.addEventListener('pointerup', () => {
      const color = dot.dataset.color;
      if (!color) return;
      SystemState.setAccent(color);
      updateToolbarState();
    });
  });
}

/* ============================================================
   СБРОС К ЗАВОДСКИМ НАСТРОЙКАМ
   ============================================================ */
export function resetToDefaults() {
  SystemState.ccTilesLayout = [...DEFAULT_LAYOUT];
  SystemState.ccTrayTiles = [...DEFAULT_TRAY];
  SystemState.ccTileShape = DEFAULT_SHAPE;
  SystemState.ccTileLabels = DEFAULT_LABELS;
  SystemState.ccLayout = DEFAULT_COMPOSITION;
  SystemState.ccTileCustomShapes = {};
  SystemState.setAccent(DEFAULT_ACCENT);
  SystemState._emit('ccLayout', DEFAULT_COMPOSITION);

  updateToolbarState();
  Tiles.render();
  Tiles.renderTray();
}

/* ============================================================
   ПУБЛИЧНЫЙ API
   ============================================================ */
export default {
  initEditStudio,
  enterEditMode,
  exitEditMode,
  resetToDefaults,
  isEditMode: () => editMode
};
