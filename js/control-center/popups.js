/* ============================================================
   ColorOS 17 · Control Center · Popups
   Мини-окна для Wi-Fi, Bluetooth, мобильной сети.
   ============================================================ */

import SystemState from '../core/state.js';
import { qs, clear, icon as rendererIcon } from '../core/renderer.js';
import { icon as svgIcon } from '../../assets/icons.js';

/* ============================================================
   ЭЛЕМЕНТЫ
   ============================================================ */
let popupEl = null;
let cardEl = null;
let titleEl = null;
let bodyEl = null;
let closeBtn = null;

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
export function initPopups() {
  popupEl = qs('#ccPopup');
  cardEl = qs('#ccPopupCard');
  titleEl = qs('#ccPopupTitle');
  bodyEl = qs('#ccPopupBody');
  closeBtn = qs('#ccPopupClose');

  if (!popupEl) return null;

  if (closeBtn) {
    closeBtn.addEventListener('pointerup', closePopup);
  }

  popupEl.addEventListener('pointerup', (e) => {
    if (e.target === popupEl) closePopup();
  });

  return {
    open: openPopup,
    close: closePopup,
    openWifi: openWifiPopup,
    openBluetooth: openBluetoothPopup,
    openMobile: openMobilePopup
  };
}

/* ============================================================
   ОТКРЫТИЕ / ЗАКРЫТИЕ
   ============================================================ */
export function openPopup(title, builder) {
  if (!popupEl) return;

  if (titleEl) titleEl.textContent = title;
  if (bodyEl) {
    clear(bodyEl);
    builder(bodyEl);
  }
  popupEl.classList.add('open');
}

export function closePopup() {
  if (!popupEl) return;
  popupEl.classList.remove('open');
}

/* ============================================================
   WI-FI
   ============================================================ */
export function openWifiPopup() {
  openPopup('Wi-Fi', (body) => {
    const networks = SystemState.wifiNetworks || [];

    networks.forEach(n => {
      const item = document.createElement('div');
      const isActive = n.ssid === SystemState.activeWifi && SystemState.wifiOn;
      item.className = 'cc-popup-item' + (isActive ? ' active' : '');

      item.innerHTML = `
        <div class="cc-popup-item-icon">
          ${svgIcon(n.secured ? 'lock' : 'wifi', { size: 16 })}
        </div>
        <div class="cc-popup-item-text">
          <div class="cc-popup-item-title">${escapeHTML(n.ssid)}</div>
          <div class="cc-popup-item-sub">${escapeHTML(n.status || '')}</div>
        </div>
        ${isActive ? `<div class="cc-popup-item-check">${svgIcon('check', { size: 18 })}</div>` : ''}
      `;

      item.addEventListener('pointerup', () => {
        SystemState.activeWifi = n.ssid;
        SystemState.wifiOn = true;
        SystemState._emit('wifiOn', true);
        SystemState._emit('activeWifi', n.ssid);
        closePopup();
      });

      body.appendChild(item);
    });

    /* Кнопка «Готово» */
    const done = document.createElement('button');
    done.className = 'cc-popup-done';
    done.textContent = 'Готово';
    done.addEventListener('pointerup', closePopup);
    body.appendChild(done);
  });
}

/* ============================================================
   BLUETOOTH
   ============================================================ */
export function openBluetoothPopup() {
  openPopup('Bluetooth', (body) => {
    const devices = SystemState.bluetoothDevices || [];

    devices.forEach(d => {
      const item = document.createElement('div');
      item.className = 'cc-popup-item' + (d.connected ? ' active' : '');

      item.innerHTML = `
        <div class="cc-popup-item-icon">
          ${svgIcon(d.icon || 'headphones', { size: 16 })}
        </div>
        <div class="cc-popup-item-text">
          <div class="cc-popup-item-title">${escapeHTML(d.name)}</div>
          <div class="cc-popup-item-sub">${escapeHTML(d.status || (d.connected ? 'Подключено' : 'Отключено'))}</div>
        </div>
        ${d.connected ? `<div class="cc-popup-item-check">${svgIcon('check', { size: 18 })}</div>` : ''}
      `;

      item.addEventListener('pointerup', () => {
        /* Переключаем подключение устройства */
        d.connected = !d.connected;
        d.status = d.connected ? 'Подключено' : 'Отключено';
        SystemState.bluetoothOn = true;
        SystemState._emit('bluetoothOn', true);
        closePopup();
      });

      body.appendChild(item);
    });

    const done = document.createElement('button');
    done.className = 'cc-popup-done';
    done.textContent = 'Готово';
    done.addEventListener('pointerup', closePopup);
    body.appendChild(done);
  });
}

/* ============================================================
   МОБИЛЬНАЯ СЕТЬ
   ============================================================ */
export function openMobilePopup() {
  openPopup('Мобильная сеть', (body) => {
    const carriers = SystemState.carriers || [];

    carriers.forEach(c => {
      const item = document.createElement('div');
      const isActive = c.name === SystemState.carrier;
      item.className = 'cc-popup-item' + (isActive ? ' active' : '');

      item.innerHTML = `
        <div class="cc-popup-item-icon">
          ${svgIcon('signal', { size: 16 })}
        </div>
        <div class="cc-popup-item-text">
          <div class="cc-popup-item-title">${escapeHTML(c.name)}</div>
          <div class="cc-popup-item-sub">${escapeHTML(c.status || '')}</div>
        </div>
        ${isActive ? `<div class="cc-popup-item-check">${svgIcon('check', { size: 18 })}</div>` : ''}
      `;

      item.addEventListener('pointerup', () => {
        SystemState.carrier = c.name;
        SystemState.mobileOn = true;
        SystemState._emit('carrier', c.name);
        SystemState._emit('mobileOn', true);
        closePopup();
      });

      body.appendChild(item);
    });

    const done = document.createElement('button');
    done.className = 'cc-popup-done';
    done.textContent = 'Готово';
    done.addEventListener('pointerup', closePopup);
    body.appendChild(done);
  });
}

/* ============================================================
   УТИЛИТА
   ============================================================ */
function escapeHTML(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default {
  initPopups,
  openPopup,
  closePopup,
  openWifiPopup,
  openBluetoothPopup,
  openMobilePopup
};
