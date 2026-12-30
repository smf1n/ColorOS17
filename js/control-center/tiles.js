/* ============================================================
   ColorOS 17 · Control Center · Tiles
   Сетка быстрых переключателей:
     - Реестр плиток (12 + 7 в лотке)
     - Активные / неактивные состояния
     - 3 формы: circle / squircle / capsule
     - Подписи вкл/выкл
     - 2 страницы с горизонтальным свайпом
     - Drag & drop в edit-режиме
     - Изменение размера (1×1 ↔ 2×1)
     - Удаление / добавление из лотка
     - Прокрутка колеса мыши тоже переключает страницы
   ============================================================ */

import SystemState from '../core/state.js';
import { qs, h, clear, icon as rendererIcon } from '../core/renderer.js';
import { icon as svgIcon } from '../../assets/icons.js';
import { attachLongPress } from '../core/gestures.js';

/* ============================================================
   РЕЕСТР ПЛИТОК
   ============================================================ */
export const TILES = [
  /* Страница 1 */
  { id: 'bluetooth',  label: 'Bluetooth',        icon: 'bluetooth', page: 1, active: () => SystemState.bluetoothOn,  toggle: () => SystemState.toggle('bluetoothOn') },
  { id: 'flash',      label: 'Фонарик',          icon: 'flash',     page: 1, active: () => SystemState.flashOn,      toggle: () => { SystemState.toggle('flashOn'); toggleFlashlight(); } },
  { id: 'airplane',   label: 'Режим полета',     icon: 'airplane',  page: 1, active: () => SystemState.airplaneOn,   toggle: () => { SystemState.toggle('airplaneOn'); if (SystemState.airplaneOn) { SystemState.wifiOn = false; SystemState.mobileOn = false; } } },
  { id: 'rotate',     label: 'Автоповорот',      icon: 'rotate',    page: 1, active: () => SystemState.rotateOn,     toggle: () => SystemState.toggle('rotateOn') },
  { id: 'dark',       label: 'Темная тема',      icon: 'moon',      page: 1, active: () => SystemState.darkMode,     toggle: () => SystemState.toggleTheme() },
  { id: 'eco',        label: 'Энергосбережение', icon: 'battery-eco', page: 1, active: () => SystemState.ecoOn,      toggle: () => SystemState.toggle('ecoOn') },
  { id: 'dnd',        label: 'Не беспокоить',    icon: 'bell',      page: 1, active: () => SystemState.dndOn,        toggle: () => SystemState.toggle('dndOn') },
  { id: 'hotspot',    label: 'Точка доступа',    icon: 'hotspot',   page: 1, active: () => SystemState.hotspotOn,    toggle: () => SystemState.toggle('hotspotOn') },

  /* Страница 2 */
  { id: 'screenshot', label: 'Скриншот',         icon: 'screenshot', page: 2, active: () => false,                     toggle: () => screenFlashEffect() },
  { id: 'record',     label: 'Запись экрана',    icon: 'record',     page: 2, active: () => SystemState.recordingOn,    toggle: () => SystemState.toggle('recordingOn') },
  { id: 'nfc',        label: 'NFC',              icon: 'nfc',        page: 2, active: () => SystemState.nfcOn,          toggle: () => SystemState.toggle('nfcOn') },
  { id: 'geo',        label: 'Геолокация',       icon: 'location',   page: 2, active: () => SystemState.geoOn,          toggle: () => SystemState.toggle('geoOn') }
];

/* Лоток «Доступные переключатели» */
export const TRAY_TILES = [
  { id: 'calculator', label: 'Калькулятор', icon: 'calculator' },
  { id: 'qr',         label: 'Сканер QR',   icon: 'qr' },
  { id: 'read',       label: 'Режим чтения', icon: 'book' },
  { id: 'wallet',     label: 'Кошелек',     icon: 'wallet' },
  { id: 'timer',      label: 'Таймер',      icon: 'timer' },
  { id: 'mute',       label: 'Без звука',   icon: 'volume-mute' },
  { id: 'invert',     label: 'Инверсия',    icon: 'theme' }
];

const DEFAULT_LAYOUT = TILES.map(t => t.id);
const DEFAULT_TRAY = TRAY_TILES.map(t => t.id);

/* ============================================================
   СОСТОЯНИЕ
   ============================================================ */
let rootEl = null;
let pagesEl = null;
let dotsEl = null;
let trayEl = null;
let editMode = false;
let currentPage = 0;
let detached = [];

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
export function initTiles() {
  rootEl = qs('#ccTilesPages');
  pagesEl = qs('#ccTilesPages');
  dotsEl = qs('#ccPagerDots');
  trayEl = qs('#ccEditTrayGrid');

  /* Инициализация layout в SystemState */
  if (!Array.isArray(SystemState.ccTilesLayout)) {
    SystemState.ccTilesLayout = [...DEFAULT_LAYOUT];
  }
  if (!Array.isArray(SystemState.ccTrayTiles)) {
    SystemState.ccTrayTiles = [...DEFAULT_TRAY];
  }

  render();

  /* Слушаем смену темы — перерисовываем */
  SystemState.on('theme', () => render());

  /* Слушаем edit-режим */
  document.addEventListener('cc:edit-mode', (e) => {
    editMode = !!e.detail;
    render();
    renderTray();
    if (editMode) attachDragHandlers();
  });

  return {
    render,
    renderTray,
    setPage,
    addTile,
    removeTile
  };
}

/* ============================================================
   РЕНДЕР
   ============================================================ */
function render() {
  if (!pagesEl) return;

  const page1 = pagesEl.children[0];
  const page2 = pagesEl.children[1];
  if (!page1 || !page2) return;

  clear(page1);
  clear(page2);

  SystemState.ccTilesLayout.forEach(id => {
    const tileDef = TILES.find(t => t.id === id);
    if (!tileDef) return;

    const el = createTile(tileDef);
    const targetPage = tileDef.page === 1 ? page1 : page2;
    targetPage.appendChild(el);
  });

  updateTileStates();
  applyShapes();
  updateDots();

  /* Если editMode — сразу навешиваем drag */
  if (editMode) {
    attachDragHandlers();
  }
}

function createTile(tileDef) {
  const tile = document.createElement('div');
  tile.className = 'cc-tile';
  tile.dataset.id = tileDef.id;
  tile.dataset.page = String(tileDef.page);

  /* Форма */
  const shape = getShapeForTile(tileDef.id);
  if (shape === 'squircle') tile.classList.add('shape-squircle');
  else if (shape === 'capsule') tile.classList.add('shape-capsule');

  /* Подписи */
  if (!SystemState.ccTileLabels) tile.classList.add('no-label');

  /* Кнопка с иконкой */
  const btn = document.createElement('div');
  btn.className = 'cc-tile-btn';
  btn.innerHTML = svgIcon(tileDef.icon, { size: 22 });
  tile.appendChild(btn);

  /* Подпись */
  const lbl = document.createElement('div');
  lbl.className = 'cc-tile-label';
  lbl.textContent = tileDef.label;
  tile.appendChild(lbl);

  /* Кнопка удаления (только в editMode) */
  const minus = document.createElement('button');
  minus.className = 'cc-edit-mark-minus';
  minus.textContent = '−';
  minus.addEventListener('pointerup', (e) => {
    e.stopPropagation();
    removeTile(tileDef.id);
  });
  tile.appendChild(minus);

  /* Кнопка изменения размера */
  const resize = document.createElement('button');
  resize.className = 'cc-edit-mark-resize';
  resize.textContent = '⤢';
  resize.addEventListener('pointerup', (e) => {
    e.stopPropagation();
    toggleTileSize(tile, tileDef.id);
  });
  tile.appendChild(resize);

  /* Клик по плитке */
  tile.addEventListener('pointerup', (e) => {
    if (editMode) return;
    if (e.target.closest('.cc-edit-mark-minus') || e.target.closest('.cc-edit-mark-resize')) return;

    const def = TILES.find(t => t.id === tileDef.id);
    if (!def) return;

    if (def.toggle) {
      def.toggle();
      updateTileStates();
    }
  });

  /* Long-press — включить edit-режим */
  attachLongPress(tile, {
    duration: 500,
    onLongPress: () => {
      if (!editMode) {
        document.dispatchEvent(new CustomEvent('cc:request-edit'));
      }
    }
  });

  return tile;
}

/* ============================================================
   ФОРМЫ ПЛИТОК
   ============================================================ */
function getShapeForTile(id) {
  /* Сохранённая форма конкретной плитки */
  const custom = SystemState.ccTileCustomShapes && SystemState.ccTileCustomShapes[id];
  if (custom) return custom;

  /* Иначе — глобальная форма */
  return SystemState.ccTileShape || 'circle';
}

function applyShapes() {
  if (!pagesEl) return;
  pagesEl.querySelectorAll('.cc-tile').forEach(tile => {
    const id = tile.dataset.id;
    const shape = getShapeForTile(id);
    tile.classList.remove('shape-squircle', 'shape-capsule');
    if (shape === 'squircle') tile.classList.add('shape-squircle');
    if (shape === 'capsule') tile.classList.add('shape-capsule');
    tile.classList.toggle('no-label', !SystemState.ccTileLabels);
  });
}

/* ============================================================
   ОБНОВЛЕНИЕ СОСТОЯНИЙ
   ============================================================ */
function updateTileStates() {
  if (!pagesEl) return;
  pagesEl.querySelectorAll('.cc-tile').forEach(tile => {
    const id = tile.dataset.id;
    const def = TILES.find(t => t.id === id);
    if (!def) return;
    const isActive = def.active ? def.active() : false;
    tile.classList.toggle('active', isActive);
  });
}

/* ============================================================
   ИЗМЕНЕНИЕ РАЗМЕРА ПЛИТКИ
   ============================================================ */
function toggleTileSize(tile, id) {
  const current = getShapeForTile(id);
  const next = current === 'circle' ? 'capsule' : current === 'capsule' ? 'squircle' : 'circle';

  if (!SystemState.ccTileCustomShapes) SystemState.ccTileCustomShapes = {};
  SystemState.ccTileCustomShapes[id] = next;

  tile.classList.remove('shape-squircle', 'shape-capsule');
  if (next === 'squircle') tile.classList.add('shape-squircle');
  if (next === 'capsule') tile.classList.add('shape-capsule');
}

/* ============================================================
   УДАЛЕНИЕ / ДОБАВЛЕНИЕ
   ============================================================ */
export function removeTile(id) {
  if (!Array.isArray(SystemState.ccTilesLayout)) return;
  SystemState.ccTilesLayout = SystemState.ccTilesLayout.filter(t => t !== id);
  if (!SystemState.ccTrayTiles.includes(id)) {
    SystemState.ccTrayTiles.push(id);
  }
  render();
  renderTray();
}

export function addTile(id) {
  if (SystemState.ccTilesLayout.includes(id)) return;
  SystemState.ccTilesLayout.push(id);
  SystemState.ccTrayTiles = SystemState.ccTrayTiles.filter(t => t !== id);
  render();
  renderTray();
}

/* ============================================================
   ЛОТОК
   ============================================================ */
export function renderTray() {
  if (!trayEl) return;
  clear(trayEl);

  SystemState.ccTrayTiles.forEach(id => {
    const item = TRAY_TILES.find(t => t.id === id);
    if (!item) return;

    const el = document.createElement('div');
    el.className = 'cc-tray-item';
    el.innerHTML = `
      <div class="cc-tray-item-icon">${svgIcon(item.icon, { size: 16 })}</div>
      <div class="cc-tray-item-label">${item.label}</div>
      <button class="cc-tray-item-add" aria-label="Добавить">+</button>
    `;
    el.querySelector('.cc-tray-item-add').addEventListener('pointerup', (e) => {
      e.stopPropagation();
      addTile(id);
    });
    trayEl.appendChild(el);
  });
}

/* ============================================================
   СТРАНИЦЫ
   ============================================================ */
function setPage(idx) {
  currentPage = Math.max(0, Math.min(1, idx));
  if (pagesEl) {
    pagesEl.style.transform = `translate3d(-${currentPage * 100}%, 0, 0)`;
  }
  updateDots();
}

function updateDots() {
  if (!dotsEl) return;
  dotsEl.querySelectorAll('.dot').forEach((d, i) => {
    d.classList.toggle('active', i === currentPage);
  });
}

/* ============================================================
   СВАЙП ПО СТРАНИЦАМ
   ============================================================ */
(function bindPageSwipe() {
  if (typeof document === 'undefined') return;

  let startX = 0;
  let startY = 0;
  let active = false;

  document.addEventListener('pointerdown', (e) => {
    const wrap = e.target.closest('.cc-tiles-wrap');
    if (!wrap) return;
    if (editMode) return;
    active = true;
    startX = e.clientX;
    startY = e.clientY;
  }, { passive: true });

  document.addEventListener('pointerup', (e) => {
    if (!active) return;
    active = false;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) setPage(currentPage + 1);
      else setPage(currentPage - 1);
    }
  }, { passive: true });

  /* Колесо мыши */
  document.addEventListener('wheel', (e) => {
    const wrap = e.target.closest('.cc-tiles-wrap');
    if (!wrap) return;
    if (editMode) return;
    if (Math.abs(e.deltaX) > 30) {
      if (e.deltaX > 0) setPage(currentPage + 1);
      else setPage(currentPage - 1);
    }
  }, { passive: true });
})();

/* ============================================================
   DRAG & DROP
   ============================================================ */
function attachDragHandlers() {
  if (!pagesEl) return;

  let dragging = null;
  let placeholder = null;
  let startX = 0;
  let startY = 0;
  let pointerId = null;

  /* Убираем старые обработчики */
  pagesEl.querySelectorAll('.cc-tile').forEach(tile => {
    /* Просто клонируем, чтобы снять все старые листенеры? Нельзя — потеряем данные.
       Вместо этого полагаемся на флаг editMode и делегирование. */
  });

  function onDown(e) {
    if (!editMode) return;
    const tile = e.target.closest('.cc-tile');
    if (!tile) return;
    if (e.target.closest('.cc-edit-mark-minus') || e.target.closest('.cc-edit-mark-resize')) return;

    pointerId = e.pointerId;
    dragging = tile;
    startX = e.clientX;
    startY = e.clientY;

    const rect = tile.getBoundingClientRect();
    tile.classList.add('dragging');
    tile.style.position = 'fixed';
    tile.style.left = rect.left + 'px';
    tile.style.top = rect.top + 'px';
    tile.style.width = rect.width + 'px';
    tile.style.height = rect.height + 'px';
    tile.style.zIndex = '1000';
    tile.style.pointerEvents = 'none';

    placeholder = document.createElement('div');
    placeholder.className = 'cc-tile-placeholder';
    placeholder.style.width = rect.width + 'px';
    placeholder.style.height = rect.height + 'px';
    tile.parentElement.insertBefore(placeholder, tile);
  }

  function onMove(e) {
    if (!dragging || e.pointerId !== pointerId) return;

    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    dragging.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(1.06)`;

    /* Ищем цель под пальцем */
    const els = document.elementsFromPoint(e.clientX, e.clientY);
    const target = els.find(el => el.classList && el.classList.contains('cc-tile') && el !== dragging);
    if (target && target.parentElement === placeholder.parentElement) {
      const rect = target.getBoundingClientRect();
      if (e.clientX < rect.left + rect.width / 2) {
        target.parentElement.insertBefore(placeholder, target);
      } else {
        target.parentElement.insertBefore(placeholder, target.nextSibling);
      }
    }
  }

  function onUp(e) {
    if (!dragging) return;
    dragging.classList.remove('dragging');
    dragging.style.position = '';
    dragging.style.left = '';
    dragging.style.top = '';
    dragging.style.width = '';
    dragging.style.height = '';
    dragging.style.zIndex = '';
    dragging.style.transform = '';
    dragging.style.pointerEvents = '';

    if (placeholder && placeholder.parentElement) {
      placeholder.parentElement.insertBefore(dragging, placeholder);
      placeholder.remove();
    }

    /* Сохраняем новый порядок */
    const newLayout = [];
    pagesEl.querySelectorAll('.cc-tile').forEach(tile => {
      newLayout.push(tile.dataset.id);
    });
    SystemState.ccTilesLayout = newLayout;

    dragging = null;
    placeholder = null;
    pointerId = null;

    /* Пересчитываем страницы */
    redistributePages();
  }

  pagesEl.addEventListener('pointerdown', onDown, { passive: true });
  document.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerup', onUp, { passive: true });
  document.addEventListener('pointercancel', onUp, { passive: true });

  detached.push({ el: pagesEl, onDown });
}

/* ============================================================
   ПЕРЕРАСПРЕДЕЛЕНИЕ СТРАНИЦ
   ============================================================ */
function redistributePages() {
  if (!pagesEl) return;

  const page1 = pagesEl.children[0];
  const page2 = pagesEl.children[1];
  if (!page1 || !page2) return;

  const allTiles = Array.from(pagesEl.querySelectorAll('.cc-tile'));
  allTiles.forEach((tile, idx) => {
    const target = idx < 8 ? page1 : page2;
    if (tile.parentElement !== target) {
      target.appendChild(tile);
    }
  });
}

/* ============================================================
   ВСПЫШКА ЭКРАНА (скриншот)
   ============================================================ */
function screenFlashEffect() {
  let flash = document.getElementById('screenFlash');
  if (!flash) {
    flash = document.createElement('div');
    flash.id = 'screenFlash';
    flash.className = 'screen-flash';
    document.body.appendChild(flash);
  }
  flash.classList.add('on');
  setTimeout(() => flash.classList.remove('on'), 150);
}

/* ============================================================
   ФОНАРИК
   ============================================================ */
function toggleFlashlight() {
  let beam = document.getElementById('flashlightBeam');
  if (!beam) {
    beam = document.createElement('div');
    beam.id = 'flashlightBeam';
    beam.className = 'flashlight-beam';
    document.body.appendChild(beam);
  }
  beam.classList.toggle('on', !!SystemState.flashOn);
}

/* ============================================================
   ПУБЛИЧНЫЙ API
   ============================================================ */
export default {
  initTiles,
  render,
  renderTray,
  setPage,
  addTile,
  removeTile,
  TILES,
  TRAY_TILES
};
