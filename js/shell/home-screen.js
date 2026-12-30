/* ============================================================
   ColorOS 17 · Shell · Home Screen
   Рабочий стол: виджеты, 17 приложений, большая папка 2×2,
   плавающая навигация.
   ============================================================ */

import SystemState from '../core/state.js';
import { qs, qsa, h, icon, setIcon } from '../core/renderer.js';
import { icon as svgIcon } from '../../assets/icons.js';

/* ============================================================
   РЕЕСТР 17 ПРИЛОЖЕНИЙ
   ============================================================ */
const APPS = [
  { id: 'settings',   label: 'Настройки',          icon: 'settings',    bg: 'linear-gradient(135deg,#8e8e93,#636366)' },
  { id: 'phone',      label: 'Телефон',            icon: 'phone',       bg: 'linear-gradient(135deg,#34c759,#28a745)' },
  { id: 'messages',   label: 'Сообщения',          icon: 'message',     bg: 'linear-gradient(135deg,#5ac8fa,#007aff)' },
  { id: 'browser',    label: 'Браузер',            icon: 'browser',     bg: 'linear-gradient(135deg,#5ac8fa,#32ade6)' },
  { id: 'camera',     label: 'Камера',             icon: 'camera',      bg: 'linear-gradient(135deg,#2a2d33,#1a1d22)' },
  { id: 'gallery',    label: 'Фото',               icon: 'gallery',     bg: 'linear-gradient(135deg,#ffffff,#f0f0f0)' },
  { id: 'clock',      label: 'Часы',               icon: 'clock',       bg: 'linear-gradient(135deg,#1c1c1e,#000)' },
  { id: 'weather',    label: 'Погода',             icon: 'sunny',       bg: 'linear-gradient(135deg,#5ac8fa,#1a5fa8)' },
  { id: 'calendar',   label: 'Календарь',          icon: 'calendar',    bg: 'linear-gradient(135deg,#ffffff,#f0f0f0)' },
  { id: 'notes',      label: 'Заметки',            icon: 'notes',       bg: 'linear-gradient(135deg,#ffd60a,#ffb300)' },
  { id: 'calculator', label: 'Калькулятор',        icon: 'calculator',  bg: 'linear-gradient(135deg,#ff9500,#ff6b00)' },
  { id: 'recorder',   label: 'Диктофон',           icon: 'recorder',    bg: 'linear-gradient(135deg,#ff453a,#d70015)' },
  { id: 'files',      label: 'Мои файлы',          icon: 'files',       bg: 'linear-gradient(135deg,#ffcc00,#ff9500)' },
  { id: 'manager',    label: 'Диспетчер',          icon: 'shield',      bg: 'linear-gradient(135deg,#30b0c7,#0088aa)' },
  { id: 'music',      label: 'Музыка',             icon: 'music',       bg: 'linear-gradient(135deg,#ff2e63,#ff006e)' },
  { id: 'video',      label: 'Видео',              icon: 'video',       bg: 'linear-gradient(135deg,#5856d6,#3634a3)' },
  { id: 'theme',      label: 'Магазин тем',        icon: 'theme',       bg: 'linear-gradient(135deg,#ff9500,#ff2e63)' }
];

/* Раскладка: 4x6 сетка, первая ячейка (2×2) — папка */
const FOLDER_APPS = ['gallery', 'calendar', 'recorder', 'theme'];

/* Приложения, которые лежат не в папке */
const GRID_APPS = APPS.filter(a => !FOLDER_APPS.includes(a.id));

/* Док: 4 главных приложения */
const DOCK_APPS = ['phone', 'messages', 'browser', 'camera'];

/* ============================================================
   DOM-БИЛД
   ============================================================ */
function buildHomeScreen() {
  const root = qs('#homeScreen');
  if (!root) return;

  root.innerHTML = `
    <div class="home-status-bar">
      <span class="home-time" data-clock="hm">09:41</span>
      <span class="home-date" data-date="only">30 декабря</span>
    </div>

    <div class="home-widget-row">
      <div class="home-clock-widget">
        <div class="hc-time" data-clock="hm">09:41</div>
        <div class="hc-date" data-date="day">Понедельник</div>
      </div>
      <div class="home-weather-widget" id="homeWeatherWidget">
        <div class="w-icon" id="homeWeatherIcon">${svgIcon('sunny', { size: 24 })}</div>
        <div class="w-info">
          <div class="w-temp" id="homeWeatherTemp">+18°</div>
          <div class="w-city">СПб</div>
        </div>
      </div>
    </div>

    <div class="home-grid" id="homeGrid"></div>

    <nav class="floating-nav" id="floatingNav" aria-label="Навигация">
      ${DOCK_APPS.map(id => {
        const app = APPS.find(a => a.id === id);
        return `
          <button class="nav-icon" data-app="${app.id}" aria-label="${app.label}">
            ${svgIcon(app.icon, { size: 24 })}
          </button>
        `;
      }).join('')}
    </nav>
  `;

  buildGrid();
  buildDock();
  updateHomeWeather();
  bindGridEvents();
  bindDockEvents();
}

/* ============================================================
   СЕТКА
   ============================================================ */
function buildGrid() {
  const grid = qs('#homeGrid');
  if (!grid) return;

  grid.innerHTML = '';

  /* Сначала — большая папка (2×2) */
  const folder = h('div', { class: 'large-folder', id: 'largeFolder' });
  FOLDER_APPS.forEach(id => {
    const app = APPS.find(a => a.id === id);
    if (!app) return;
    const appEl = createFolderApp(app);
    folder.appendChild(appEl);
  });
  grid.appendChild(folder);

  /* Потом — остальные приложения */
  GRID_APPS.forEach(app => {
    grid.appendChild(createAppIcon(app));
  });
}

function createAppIcon(app) {
  const item = h('button', {
    class: 'app-item',
    'data-app': app.id,
    'aria-label': app.label
  });
  item.innerHTML = `
    <div class="app-icon" style="background:${app.bg}">
      ${svgIcon(app.icon, { size: 30 })}
    </div>
    <span class="app-label">${app.label}</span>
  `;
  return item;
}

function createFolderApp(app) {
  const item = h('button', {
    class: 'folder-app',
    'data-app': app.id,
    'aria-label': app.label
  });
  item.innerHTML = `
    <div class="folder-icon" style="background:${app.bg}">
      ${svgIcon(app.icon, { size: 24 })}
    </div>
    <span class="folder-label">${app.label}</span>
  `;
  return item;
}

/* ============================================================
   ДОК
   ============================================================ */
function buildDock() {
  const nav = qs('#floatingNav');
  if (!nav) return;
  /* Уже вставлен в buildHomeScreen() — просто навешиваем события */
}

/* ============================================================
   ПОГОДА
   ============================================================ */
function updateHomeWeather() {
  const isRain = SystemState.weather === 'rain';
  const iconEl = qs('#homeWeatherIcon');
  const tempEl = qs('#homeWeatherTemp');
  if (iconEl) iconEl.innerHTML = svgIcon(isRain ? 'rain' : 'sunny', { size: 24 });
  if (tempEl) tempEl.textContent = isRain ? '+14°' : '+18°';
}

/* ============================================================
   СОБЫТИЯ СЕТКИ
   ============================================================ */
function bindGridEvents() {
  const grid = qs('#homeGrid');
  if (!grid) return;

  /* Делегирование кликов по иконкам */
  grid.addEventListener('pointerup', (e) => {
    const target = e.target.closest('[data-app]');
    if (!target) return;

    /* Если это иконка внутри папки — открываем приложение */
    const appId = target.dataset.app;
    openApp(appId);
  });

  /* Клик по самой папке (не по иконке) — раскрыть */
  const folder = qs('#largeFolder');
  if (folder) {
    folder.addEventListener('pointerup', (e) => {
      const appTarget = e.target.closest('.folder-app');
      if (appTarget) {
        e.stopPropagation();
        openApp(appTarget.dataset.app);
      } else {
        openFolderModal();
      }
    });
  }
}

/* ============================================================
   СОБЫТИЯ ДОКА
   ============================================================ */
function bindDockEvents() {
  const nav = qs('#floatingNav');
  if (!nav) return;

  nav.addEventListener('pointerup', (e) => {
    const btn = e.target.closest('.nav-icon');
    if (!btn) return;
    openApp(btn.dataset.app);
  });
}

/* ============================================================
   ОТКРЫТИЕ ПРИЛОЖЕНИЯ
   ============================================================ */
function openApp(appId) {
  if (window.AppRegistry && AppRegistry[appId] && AppRegistry[appId].open) {
    AppRegistry[appId].open();
  } else {
    /* Fallback-модалка */
    openGenericModal(appId);
  }
}

function openGenericModal(appId) {
  const app = APPS.find(a => a.id === appId);
  if (!app) return;

  const modal = qs('#appModal');
  const root = qs('#appModalRoot');
  if (!modal || !root) return;

  root.innerHTML = `
    <div class="app-modal-inner">
      <div class="app-modal-icon" style="background:${app.bg}">
        ${svgIcon(app.icon, { size: 36 })}
      </div>
      <div class="app-modal-title">${app.label}</div>
      <div class="app-modal-sub">Приложение "${app.label}" запущено</div>
      <button class="app-modal-close" id="appModalCloseBtn">Закрыть</button>
    </div>
  `;

  modal.classList.add('open');

  const closeBtn = qs('#appModalCloseBtn');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      modal.classList.remove('open');
    });
  }
}

/* ============================================================
   РАСКРЫТИЕ ПАПКИ
   ============================================================ */
function openFolderModal() {
  const modal = qs('#folderModal');
  const root = qs('#folderModalRoot');
  if (!modal || !root) return;

  const appsHTML = FOLDER_APPS.map(id => {
    const app = APPS.find(a => a.id === id);
    if (!app) return '';
    return `
      <button class="folder-modal-app" data-app="${app.id}">
        <div class="folder-modal-icon" style="background:${app.bg}">
          ${svgIcon(app.icon, { size: 28 })}
        </div>
        <span class="folder-modal-label">${app.label}</span>
      </button>
    `;
  }).join('');

  root.innerHTML = `
    <div class="folder-modal-inner">
      <div class="folder-modal-title">Папка</div>
      <div class="folder-modal-grid">${appsHTML}</div>
      <button class="folder-modal-close" id="folderModalCloseBtn">Закрыть</button>
    </div>
  `;

  modal.classList.add('open');

  /* Клик по приложению внутри папки */
  root.querySelectorAll('.folder-modal-app').forEach(btn => {
    btn.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      const appId = btn.dataset.app;
      modal.classList.remove('open');
      openApp(appId);
    });
  });

  const closeBtn = qs('#folderModalCloseBtn');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      modal.classList.remove('open');
    });
  }

  /* Клик по backdrop — закрыть */
  modal.addEventListener('pointerup', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  }, { once: true });
}

/* ============================================================
   ПУБЛИЧНЫЙ API
   ============================================================ */
export function initHomeScreen() {
  buildHomeScreen();

  /* Смена погоды */
  SystemState.on('weather', () => updateHomeWeather());

  /* Смена темы — перерисовать ничего не нужно, CSS-переменные */
  SystemState.on('theme', () => {
    /* Виджеты могут пересчитать цвета, если нужно */
  });

  return {
    build: buildHomeScreen,
    openApp,
    openFolderModal
  };
}

export default { initHomeScreen, APPS };
