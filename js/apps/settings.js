/* ============================================================
   ColorOS 17 · Apps · Settings
   Полноценный экран «Настройки»:
     - Крупный заголовок
     - Стеклянная строка поиска с живой фильтрацией
     - Карточка профиля
     - 3 группы: Связь, Персонализация, Система
     - Рабочие тумблеры
     - Мини-панель выбора акцентного цвета
     - Вложенный экран «О телефоне»
   ============================================================ */

import SystemState from '../core/state.js';
import { registerApp, closeApp } from './registry.js';
import { qs } from '../core/renderer.js';
import { icon as svgIcon } from '../../assets/icons.js';

/* ============================================================
   КОНФИГ ГРУПП
   ============================================================ */
const GROUPS = [
  {
    id: 'connectivity',
    title: 'Связь',
    items: [
      {
        id: 'wifi',
        title: 'Wi-Fi',
        icon: 'wifi',
        color: '#34c759',
        getValue: () => SystemState.wifiOn ? (SystemState.activeWifi || 'Подключено') : 'Выкл',
        onClick: () => toggleItem('wifiOn')
      },
      {
        id: 'bluetooth',
        title: 'Bluetooth',
        icon: 'bluetooth',
        color: '#007aff',
        toggle: {
          get: () => SystemState.bluetoothOn,
          set: (v) => SystemState.set('bluetoothOn', v)
        }
      },
      {
        id: 'mobile',
        title: 'Мобильная сеть',
        icon: 'signal',
        color: '#30b0c7',
        getValue: () => SystemState.mobileOn ? (SystemState.carrier || 'MegaFon 5G') : 'Выкл',
        onClick: () => toggleItem('mobileOn')
      }
    ]
  },
  {
    id: 'personalization',
    title: 'Персонализация',
    items: [
      {
        id: 'wallpaper',
        title: 'Обои и стиль',
        icon: 'brush',
        color: '#ff9500',
        onClick: () => toggleAccentPanel()
      },
      {
        id: 'display',
        title: 'Экран и яркость',
        icon: 'sun',
        color: '#ffcc00',
        toggle: {
          get: () => SystemState.darkMode,
          set: (v) => SystemState.setTheme(v ? 'dark' : 'light')
        }
      }
    ]
  },
  {
    id: 'system',
    title: 'Система',
    items: [
      {
        id: 'battery',
        title: 'Батарея',
        icon: 'battery',
        color: '#34c759',
        getValue: () => `${SystemState.battery}% · Осталось ~18 ч`
      },
      {
        id: 'about',
        title: 'О телефоне',
        icon: 'info',
        color: '#636366',
        getValue: () => SystemState.deviceName,
        onClick: () => openAboutScreen()
      }
    ]
  }
];

/* ============================================================
   СОСТОЯНИЕ
   ============================================================ */
let rootEl = null;
let scrollEl = null;
let searchInput = null;
let aboutOpen = false;
let accentPanelOpen = false;

/* ============================================================
   РЕНДЕР
   ============================================================ */
function render() {
  if (!rootEl) return;

  rootEl.innerHTML = `
    <div class="cos-settings-root">
      <div class="cos-settings-scroll" id="settingsScroll">
        ${aboutOpen ? renderAbout() : renderMain()}
      </div>
    </div>
  `;

  scrollEl = qs('#settingsScroll', rootEl);

  if (aboutOpen) {
    bindAbout();
  } else {
    bindMain();
  }
}

/* ============================================================
   ГЛАВНЫЙ ЭКРАН
   ============================================================ */
function renderMain() {
  return `
    <h1 class="cos-header">Настройки</h1>

    <div class="cos-search" id="settingsSearch">
      ${svgIcon('search', { size: 18 })}
      <input type="text" id="settingsSearchInput" placeholder="Поиск настроек" autocomplete="off" spellcheck="false">
    </div>

    ${renderAccountCard()}

    ${GROUPS.map(group => renderGroup(group)).join('')}

    <div class="cos-accent-panel" id="accentPanel"></div>
  `;
}

function renderAccountCard() {
  return `
    <div class="cos-card cos-account" id="accountCard">
      <div class="cos-avatar">O</div>
      <div class="cos-account-info">
        <div class="cos-account-name">OPPO User</div>
        <div class="cos-account-sub">Аккаунт HeyTap · Облако 5 ГБ</div>
      </div>
      ${svgIcon('chevron-right', { size: 18, class: 'cos-account-arrow' })}
    </div>
  `;
}

function renderGroup(group) {
  const items = group.items.map(item => renderItem(item)).join('');
  return `
    <div class="cos-group-title">${group.title}</div>
    <div class="cos-card" data-group="${group.id}">
      ${items}
    </div>
  `;
}

function renderItem(item) {
  const value = item.getValue ? item.getValue() : '';
  const hasToggle = !!item.toggle;
  const toggleOn = hasToggle ? item.toggle.get() : false;

  return `
    <div class="cos-list-item" data-item="${item.id}" data-searchable="${item.title.toLowerCase()}">
      <div class="cos-list-icon" style="background:${item.color}">
        ${svgIcon(item.icon, { size: 18 })}
      </div>
      <div class="cos-list-text">
        <div class="cos-list-title">${item.title}</div>
        ${value ? `<div class="cos-list-sub">${value}</div>` : ''}
      </div>
      ${hasToggle ? `
        <div class="cos-switch ${toggleOn ? 'on' : ''}" data-switch="${item.id}"></div>
      ` : `
        ${svgIcon('chevron-right', { size: 16, class: 'cos-list-arrow' })}
      `}
    </div>
  `;
}

/* ============================================================
   ВЛОЖЕННЫЙ ЭКРАН «О ТЕЛЕФОНЕ»
   ============================================================ */
function renderAbout() {
  return `
    <div class="cos-about">
      <button class="cos-about-back" id="aboutBackBtn">
        ${svgIcon('chevron-left', { size: 20 })}
        <span>Настройки</span>
      </button>

      <h1 class="cos-header">О телефоне</h1>

      <div class="cos-card cos-about-hero">
        <div class="cos-about-device">${SystemState.deviceName}</div>
        <div class="cos-about-os">${SystemState.systemVersion}</div>
      </div>

      <div class="cos-card">
        <div class="cos-list-item">
          <div class="cos-list-icon" style="background:#007aff">
            ${svgIcon('theme', { size: 18 })}
          </div>
          <div class="cos-list-text">
            <div class="cos-list-title">ColorOS</div>
            <div class="cos-list-sub">${SystemState.systemVersion}</div>
          </div>
        </div>
        <div class="cos-list-item">
          <div class="cos-list-icon" style="background:#34c759">
            ${svgIcon('apps', { size: 18 })}
          </div>
          <div class="cos-list-text">
            <div class="cos-list-title">Android</div>
            <div class="cos-list-sub">${SystemState.androidVersion}</div>
          </div>
        </div>
        <div class="cos-list-item">
          <div class="cos-list-icon" style="background:#ff9500">
            ${svgIcon('settings', { size: 18 })}
          </div>
          <div class="cos-list-text">
            <div class="cos-list-title">Процессор</div>
            <div class="cos-list-sub">${SystemState.cpu}</div>
          </div>
        </div>
        <div class="cos-list-item">
          <div class="cos-list-icon" style="background:#af52de">
            ${svgIcon('files', { size: 18 })}
          </div>
          <div class="cos-list-text">
            <div class="cos-list-title">ОЗУ</div>
            <div class="cos-list-sub">${SystemState.ram}</div>
          </div>
        </div>
        <div class="cos-list-item">
          <div class="cos-list-icon" style="background:#636366">
            ${svgIcon('info', { size: 18 })}
          </div>
          <div class="cos-list-text">
            <div class="cos-list-title">Накопитель</div>
            <div class="cos-list-sub">${SystemState.storage}</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

/* ============================================================
   ПРИВЯЗКА СОБЫТИЙ — ГЛАВНЫЙ ЭКРАН
   ============================================================ */
function bindMain() {
  searchInput = qs('#settingsSearchInput', rootEl);

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      filterItems(searchInput.value.trim().toLowerCase());
    });
  }

  const accountCard = qs('#accountCard', rootEl);
  if (accountCard) {
    accountCard.addEventListener('pointerup', () => {
      /* Заглушка */
    });
  }

  rootEl.querySelectorAll('.cos-list-item').forEach(itemEl => {
    const id = itemEl.dataset.item;
    const item = findItem(id);
    if (!item) return;

    const switchEl = itemEl.querySelector('.cos-switch');
    if (switchEl && item.toggle) {
      switchEl.addEventListener('pointerup', (e) => {
        e.stopPropagation();
        const newVal = !item.toggle.get();
        item.toggle.set(newVal);
        switchEl.classList.toggle('on', newVal);
        if (item.getValue) {
          const sub = itemEl.querySelector('.cos-list-sub');
          if (sub) sub.textContent = item.getValue();
        }
      });
    }

    if (item.onClick && !item.toggle) {
      itemEl.addEventListener('pointerup', (e) => {
        e.stopPropagation();
        item.onClick();
      });
    }
  });

  renderAccentPanel();
}

/* ============================================================
   ФИЛЬТРАЦИЯ
   ============================================================ */
function filterItems(query) {
  if (!rootEl) return;

  const items = rootEl.querySelectorAll('.cos-list-item');
  const groups = rootEl.querySelectorAll('.cos-card[data-group]');
  const groupTitles = rootEl.querySelectorAll('.cos-group-title');

  if (!query) {
    items.forEach(el => el.classList.remove('hidden'));
    groups.forEach(el => el.classList.remove('hidden'));
    groupTitles.forEach(el => el.classList.remove('hidden'));
    return;
  }

  items.forEach(el => {
    const text = el.dataset.searchable || '';
    el.classList.toggle('hidden', !text.includes(query));
  });

  groups.forEach(card => {
    const visible = card.querySelectorAll('.cos-list-item:not(.hidden)').length > 0;
    card.classList.toggle('hidden', !visible);
  });

  groupTitles.forEach((title, idx) => {
    const card = groups[idx];
    if (card) {
      title.classList.toggle('hidden', card.classList.contains('hidden'));
    }
  });
}

/* ============================================================
   АКЦЕНТНЫЙ ЦВЕТ
   ============================================================ */
function renderAccentPanel() {
  const panel = qs('#accentPanel', rootEl);
  if (!panel) return;

  const colors = SystemState.accentPresets || ['#1E6BFF', '#00B87C', '#FF6B00', '#8A4FFF', '#FF2E63'];

  panel.innerHTML = `
    <div class="cos-accent-label">Акцентный цвет системы</div>
    <div class="cos-accent-swatches">
      ${colors.map(c => `
        <button class="cos-accent-swatch ${c === SystemState.accentColor ? 'active' : ''}" data-color="${c}" style="background:${c}" aria-label="${c}"></button>
      `).join('')}
    </div>
  `;

  panel.querySelectorAll('.cos-accent-swatch').forEach(btn => {
    btn.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      const color = btn.dataset.color;
      SystemState.setAccent(color);
      panel.querySelectorAll('.cos-accent-swatch').forEach(b => {
        b.classList.toggle('active', b.dataset.color === color);
      });
    });
  });
}

function toggleAccentPanel() {
  accentPanelOpen = !accentPanelOpen;
  const panel = qs('#accentPanel', rootEl);
  if (panel) panel.classList.toggle('open', accentPanelOpen);
}

/* ============================================================
   ВЛОЖЕННЫЙ ЭКРАН «О ТЕЛЕФОНЕ»
   ============================================================ */
function openAboutScreen() {
  aboutOpen = true;
  render();
}

function bindAbout() {
  const backBtn = qs('#aboutBackBtn', rootEl);
  if (backBtn) {
    backBtn.addEventListener('pointerup', () => {
      aboutOpen = false;
      render();
    });
  }
}

/* ============================================================
   ХЕЛПЕРЫ
   ============================================================ */
function findItem(id) {
  for (const group of GROUPS) {
    const found = group.items.find(item => item.id === id);
    if (found) return found;
  }
  return null;
}

function toggleItem(key) {
  SystemState.set(key, !SystemState[key]);
  render();
}

/* ============================================================
   ПУБЛИЧНЫЙ API
   ============================================================ */
function openSettings(root) {
  rootEl = root;
  aboutOpen = false;
  accentPanelOpen = false;
  render();
}

function closeSettings() {
  rootEl = null;
  aboutOpen = false;
  accentPanelOpen = false;
}

/* ============================================================
   РЕГИСТРАЦИЯ
   ============================================================ */
registerApp({
  id: 'settings',
  label: 'Настройки',
  icon: 'settings',
  themeMode: 'auto',
  bg: 'linear-gradient(135deg,#8e8e93,#636366)',
  open: openSettings,
  close: closeSettings
});

export { openSettings, closeSettings };
export default { open: openSettings, close: closeSettings };
