/* ============================================================
   ColorOS 17 · Apps · Phone
   Экран «Телефон»:
     - Плавающие вкладки: Вызовы / Контакты
     - Список недавних вызовов с типами (входящий/исходящий/пропущенный)
     - Выдвижной стеклянный дайлер снизу
     - Сетка 3×4 круглых кнопок с буквами
     - Зелёная капсульная кнопка вызова
     - Полноэкранный интерфейс активного звонка с таймером
   ============================================================ */

import SystemState from '../core/state.js';
import { registerApp } from './registry.js';
import { qs, h } from '../core/renderer.js';
import { icon as svgIcon } from '../../assets/icons.js';
import { attachSwipe } from '../core/gestures.js';
import { onFrame } from '../core/raf.js';

/* ============================================================
   СОСТОЯНИЕ
   ============================================================ */
let rootEl = null;
let activeTab = 'calls';
let dialerOpen = false;
let callActive = false;
let callTimerOff = null;
let callStartTime = 0;

const state = {
  /* Недавние вызовы */
  recentCalls: [
    { id: 1, name: 'Анна Петрова',   type: 'incoming', time: '14:32',  date: 'Сегодня' },
    { id: 2, name: 'Максим Иванов',  type: 'missed',   time: '12:15',  date: 'Сегодня' },
    { id: 3, name: 'Дмитрий',        type: 'outgoing', time: '10:04',  date: 'Сегодня' },
    { id: 4, name: 'Мама',           type: 'incoming', time: '21:30',  date: 'Вчера'   },
    { id: 5, name: 'Сергей',         type: 'missed',   time: '18:47',  date: 'Вчера'   },
    { id: 6, name: 'Екатерина',      type: 'outgoing', time: '09:22',  date: 'Вчера'   },
    { id: 7, name: '+7 999 123-45-67', type: 'missed', time: '08:15',  date: 'Вчера'   }
  ],

  /* Контакты */
  contacts: [
    { id: 1, name: 'Анна Петрова',   phone: '+7 999 111-22-33', letter: 'А' },
    { id: 2, name: 'Дмитрий',        phone: '+7 999 222-33-44', letter: 'Д' },
    { id: 3, name: 'Екатерина',      phone: '+7 999 333-44-55', letter: 'Е' },
    { id: 4, name: 'Максим Иванов',  phone: '+7 999 444-55-66', letter: 'М' },
    { id: 5, name: 'Мама',           phone: '+7 999 555-66-77', letter: 'М' },
    { id: 6, name: 'Сергей',         phone: '+7 999 666-77-88', letter: 'С' }
  ],

  /* Дайлер */
  dialer: {
    number: ''
  },

  /* Активный звонок */
  activeCall: {
    name: '',
    number: '',
    startTime: 0,
    speakerOn: false,
    micOn: true,
    keyboardOpen: false
  }
};

/* ============================================================
   РЕНДЕР
   ============================================================ */
function render() {
  if (!rootEl) return;

  rootEl.innerHTML = `
    <div class="cos-phone-root">
      <div class="cos-phone-scroll" id="phoneScroll">
        <div class="cos-phone-tab ${activeTab === 'calls' ? 'active' : ''}" data-tab="calls">
          ${renderCallsTab()}
        </div>
        <div class="cos-phone-tab ${activeTab === 'contacts' ? 'active' : ''}" data-tab="contacts">
          ${renderContactsTab()}
        </div>
      </div>

      <nav class="cos-floating-tabs" id="phoneTabs" aria-label="Вкладки телефона">
        <button class="cos-floating-tab ${activeTab === 'calls' ? 'active' : ''}" data-tab="calls">Вызовы</button>
        <button class="cos-floating-tab ${activeTab === 'contacts' ? 'active' : ''}" data-tab="contacts">Контакты</button>
      </nav>

      <!-- Дайлер -->
      <div class="cos-dialer ${dialerOpen ? 'open' : ''}" id="phoneDialer">
        <div class="cos-dialer-handle" id="dialerHandle"></div>
        <div class="cos-dialer-display">
          <div class="cos-dialer-number" id="dialerNumber"></div>
          <button class="cos-dialer-backspace" id="dialerBackspace" aria-label="Удалить">
            ${svgIcon('backspace', { size: 22 })}
          </button>
        </div>
        <div class="cos-dialer-grid" id="dialerGrid">
          ${renderDialerKeys()}
        </div>
        <button class="cos-dialer-call" id="dialerCallBtn" aria-label="Вызвать">
          ${svgIcon('phone', { size: 26 })}
        </button>
      </div>

      <!-- Активный звонок -->
      <div class="cos-call-screen ${callActive ? 'open' : ''}" id="phoneCallScreen">
        ${renderCallScreen()}
      </div>
    </div>
  `;

  bindTabs();
  bindCallsTab();
  bindContactsTab();
  bindDialer();
  bindCallScreen();
}

/* ============================================================
   ВКЛАДКА «ВЫЗОВЫ»
   ============================================================ */
function renderCallsTab() {
  return `
    <h1 class="cos-header">Телефон</h1>
    <div class="cos-calls-list" id="callsList">
      ${state.recentCalls.map(c => renderCallItem(c)).join('')}
    </div>
  `;
}

function renderCallItem(call) {
  const typeIcon = call.type === 'incoming' ? '↙' : call.type === 'outgoing' ? '↗' : '✕';
  const typeClass = call.type === 'missed' ? 'missed' : '';
  return `
    <div class="cos-card cos-call-item" data-call="${call.id}">
      <div class="cos-call-type ${typeClass}">${typeIcon}</div>
      <div class="cos-call-info">
        <div class="cos-call-name ${typeClass}">${call.name}</div>
        <div class="cos-call-meta">${call.date} · ${call.time}</div>
      </div>
      <button class="cos-call-action" data-call-action="${call.id}" aria-label="Информация">
        ${svgIcon('info', { size: 18 })}
      </button>
    </div>
  `;
}

function bindCallsTab() {
  const listEl = qs('#callsList', rootEl);
  if (!listEl) return;

  listEl.addEventListener('pointerup', (e) => {
    const actionBtn = e.target.closest('.cos-call-action');
    if (actionBtn) {
      e.stopPropagation();
      /* Просто показываем toast/ничего */
      return;
    }

    const callEl = e.target.closest('.cos-call-item');
    if (!callEl) return;
    const id = parseInt(callEl.dataset.call, 10);
    const call = state.recentCalls.find(c => c.id === id);
    if (!call) return;
    startCall(call.name, call.name.includes('+') ? call.name : '');
  });
}

/* ============================================================
   ВКЛАДКА «КОНТАКТЫ»
   ============================================================ */
function renderContactsTab() {
  return `
    <h1 class="cos-header">Контакты</h1>
    <div class="cos-contacts-list" id="contactsList">
      ${state.contacts.map(c => renderContactItem(c)).join('')}
    </div>
  `;
}

function renderContactItem(contact) {
  return `
    <div class="cos-card cos-contact-item" data-contact="${contact.id}">
      <div class="cos-contact-avatar">${contact.name.charAt(0).toUpperCase()}</div>
      <div class="cos-contact-info">
        <div class="cos-contact-name">${contact.name}</div>
        <div class="cos-contact-phone">${contact.phone}</div>
      </div>
      <button class="cos-contact-call" data-contact-call="${contact.id}" aria-label="Позвонить">
        ${svgIcon('phone', { size: 18 })}
      </button>
    </div>
  `;
}

function bindContactsTab() {
  const listEl = qs('#contactsList', rootEl);
  if (!listEl) return;

  listEl.addEventListener('pointerup', (e) => {
    const callBtn = e.target.closest('.cos-contact-call');
    if (callBtn) {
      e.stopPropagation();
      const id = parseInt(callBtn.dataset.contactCall, 10);
      const contact = state.contacts.find(c => c.id === id);
      if (contact) startCall(contact.name, contact.phone);
      return;
    }

    const item = e.target.closest('.cos-contact-item');
    if (!item) return;
    const id = parseInt(item.dataset.contact, 10);
    const contact = state.contacts.find(c => c.id === id);
    if (contact) startCall(contact.name, contact.phone);
  });
}

/* ============================================================
   ВКЛАДКИ
   ============================================================ */
function bindTabs() {
  const tabsEl = qs('#phoneTabs', rootEl);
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
    rootEl.querySelectorAll('.cos-phone-tab').forEach(el => {
      el.classList.toggle('active', el.dataset.tab === tab);
    });
    rootEl.querySelectorAll('.cos-floating-tab').forEach(el => {
      el.classList.toggle('active', el.dataset.tab === tab);
    });
  }
}

/* ============================================================
   ДАЙЛЕР
   ============================================================ */
function renderDialerKeys() {
  const keys = [
    { digit: '1', letters: '' },
    { digit: '2', letters: 'ABC' },
    { digit: '3', letters: 'DEF' },
    { digit: '4', letters: 'GHI' },
    { digit: '5', letters: 'JKL' },
    { digit: '6', letters: 'MNO' },
    { digit: '7', letters: 'PQRS' },
    { digit: '8', letters: 'TUV' },
    { digit: '9', letters: 'WXYZ' },
    { digit: '*', letters: '' },
    { digit: '0', letters: '+' },
    { digit: '#', letters: '' }
  ];
  return keys.map(k => `
    <button class="cos-dialer-key" data-key="${k.digit}">
      <span class="cos-dialer-digit">${k.digit}</span>
      ${k.letters ? `<span class="cos-dialer-letters">${k.letters}</span>` : ''}
    </button>
  `).join('');
}

function bindDialer() {
  const grid = qs('#dialerGrid', rootEl);
  const backspace = qs('#dialerBackspace', rootEl);
  const callBtn = qs('#dialerCallBtn', rootEl);
  const dialer = qs('#phoneDialer', rootEl);
  const handle = qs('#dialerHandle', rootEl);

  if (grid) {
    grid.addEventListener('pointerup', (e) => {
      const key = e.target.closest('.cos-dialer-key');
      if (!key) return;
      const digit = key.dataset.key;
      if (state.dialer.number.length >= 15) return;
      state.dialer.number += digit;
      updateDialerDisplay();
      if (navigator.vibrate) {
        try { navigator.vibrate(8); } catch (_) {}
      }
    });
  }

  if (backspace) {
    backspace.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      state.dialer.number = state.dialer.number.slice(0, -1);
      updateDialerDisplay();
    });
  }

  if (callBtn) {
    callBtn.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      if (!state.dialer.number) return;
      const number = state.dialer.number;
      closeDialer();
      startCall(number, number);
    });
  }

  /* Свайп вверх по ручке — открыть, вниз — закрыть */
  if (handle && dialer) {
    let startY = 0;
    handle.addEventListener('pointerdown', (e) => {
      startY = e.clientY;
    });
    handle.addEventListener('pointermove', (e) => {
      if (startY === 0) return;
      const dy = e.clientY - startY;
      if (dy < -40) {
        openDialer();
        startY = 0;
      }
      if (dy > 40) {
        closeDialer();
        startY = 0;
      }
    });
    handle.addEventListener('pointerup', () => { startY = 0; });
  }
}

function openDialer() {
  dialerOpen = true;
  const dialer = qs('#phoneDialer', rootEl);
  if (dialer) dialer.classList.add('open');
  updateDialerDisplay();
}

function closeDialer() {
  dialerOpen = false;
  const dialer = qs('#phoneDialer', rootEl);
  if (dialer) dialer.classList.remove('open');
}

function updateDialerDisplay() {
  const numEl = qs('#dialerNumber', rootEl);
  if (numEl) {
    numEl.textContent = state.dialer.number || '';
  }
}

/* ============================================================
   АКТИВНЫЙ ЗВОНОК
   ============================================================ */
function renderCallScreen() {
  return `
    <div class="cos-call-bg"></div>
    <div class="cos-call-content">
      <div class="cos-call-name" id="callName">Анна Петрова</div>
      <div class="cos-call-number" id="callNumber"></div>
      <div class="cos-call-timer" id="callTimer">00:00</div>

      <div class="cos-call-controls">
        <button class="cos-call-ctrl" id="callSpeaker">
          ${svgIcon('speaker', { size: 22 })}
          <span>Динамик</span>
        </button>
        <button class="cos-call-ctrl" id="callMic">
          ${svgIcon('mic', { size: 22 })}
          <span>Микрофон</span>
        </button>
        <button class="cos-call-ctrl" id="callKeyboard">
          ${svgIcon('keyboard', { size: 22 })}
          <span>Клавиатура</span>
        </button>
      </div>

      <button class="cos-call-hangup" id="callHangup" aria-label="Завершить звонок">
        ${svgIcon('hangup', { size: 28 })}
      </button>
    </div>
  `;
}

function bindCallScreen() {
  const speaker = qs('#callSpeaker', rootEl);
  const mic = qs('#callMic', rootEl);
  const keyboard = qs('#callKeyboard', rootEl);
  const hangup = qs('#callHangup', rootEl);

  if (speaker) {
    speaker.addEventListener('pointerup', () => {
      state.activeCall.speakerOn = !state.activeCall.speakerOn;
      speaker.classList.toggle('active', state.activeCall.speakerOn);
    });
  }

  if (mic) {
    mic.addEventListener('pointerup', () => {
      state.activeCall.micOn = !state.activeCall.micOn;
      mic.classList.toggle('active', !state.activeCall.micOn);
    });
  }

  if (keyboard) {
    keyboard.addEventListener('pointerup', () => {
      keyboard.classList.toggle('active');
    });
  }

  if (hangup) {
    hangup.addEventListener('pointerup', () => endCall());
  }
}

function startCall(name, number) {
  state.activeCall.name = name || 'Неизвестный';
  state.activeCall.number = number || '';
  state.activeCall.startTime = performance.now();
  state.activeCall.speakerOn = false;
  state.activeCall.micOn = true;

  const screen = qs('#phoneCallScreen', rootEl);
  if (screen) screen.classList.add('open');

  const nameEl = qs('#callName', rootEl);
  const numEl = qs('#callNumber', rootEl);
  const timerEl = qs('#callTimer', rootEl);

  if (nameEl) nameEl.textContent = state.activeCall.name;
  if (numEl) numEl.textContent = state.activeCall.number;
  if (timerEl) timerEl.textContent = '00:00';

  callActive = true;
  startCallTimer();
}

function endCall() {
  callActive = false;
  state.activeCall.startTime = 0;

  const screen = qs('#phoneCallScreen', rootEl);
  if (screen) screen.classList.remove('open');

  stopCallTimer();
}

function startCallTimer() {
  if (callTimerOff) callTimerOff();
  callTimerOff = onFrame(() => {
    if (!callActive) return;
    const elapsed = Math.floor((performance.now() - state.activeCall.startTime) / 1000);
    const minutes = Math.floor(elapsed / 60);
    const seconds = elapsed % 60;
    const el = qs('#callTimer', rootEl);
    if (el) {
      el.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }
  });
}

function stopCallTimer() {
  if (callTimerOff) {
    callTimerOff();
    callTimerOff = null;
  }
}

/* ============================================================
   ПУБЛИЧНЫЙ API
   ============================================================ */
function openPhone(root) {
  rootEl = root;
  render();
}

function closePhone() {
  stopCallTimer();
  callActive = false;
  dialerOpen = false;
  rootEl = null;
}

/* ============================================================
   РЕГИСТРАЦИЯ
   ============================================================ */
registerApp({
  id: 'phone',
  label: 'Телефон',
  icon: 'phone',
  themeMode: 'auto',
  bg: 'linear-gradient(135deg,#34c759,#28a745)',
  open: openPhone,
  close: closePhone
});

export { openPhone, closePhone };
export default { open: openPhone, close: closePhone };
