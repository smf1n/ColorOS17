/* ============================================================
   ColorOS 17 · Control Center · Notifications
   Панель уведомлений:
     - Рендер карточек (иконка, заголовок, текст, время)
     - Свайп влево/вправо для удаления (порог 40% ширины)
     - «Очистить все» — все карточки улетают
     - Пружинное подтягивание соседних карточек
     - Синхронизация с SystemState.notifications
     - Поддержка пустого состояния
   ============================================================ */

import SystemState from '../core/state.js';
import { qs, clear } from '../core/renderer.js';
import { icon as svgIcon } from '../../assets/icons.js';

/* ============================================================
   ЭЛЕМЕНТЫ
   ============================================================ */
let listEl = null;
let clearAllBtn = null;

/* ============================================================
   ДЕФОЛТНЫЕ УВЕДОМЛЕНИЯ
   ============================================================ */
const DEFAULT_NOTIFS = [
  {
    id: 'n1',
    title: 'Сообщения',
    text: 'Привет, как продвигается проект?',
    time: '2 мин назад',
    icon: 'message',
    bg: 'linear-gradient(135deg,#5ac8fa,#007aff)'
  },
  {
    id: 'n2',
    title: 'Диспетчер телефона',
    text: 'Система оптимизирована на 100%',
    time: '15 мин назад',
    icon: 'shield',
    bg: 'linear-gradient(135deg,#00B87C,#00b894)'
  },
  {
    id: 'n3',
    title: 'Погода',
    text: 'Вечером ожидается небольшой дождь',
    time: '1 ч назад',
    icon: 'rain',
    bg: 'linear-gradient(135deg,#4a90e2,#1E6BFF)'
  },
  {
    id: 'n4',
    title: 'Fluid Cloud',
    text: 'Синхронизация завершена · 12 файлов',
    time: '2 ч назад',
    icon: 'cloud',
    bg: 'linear-gradient(135deg,#8a4fff,#1E6BFF)'
  }
];

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
export function initNotifications() {
  listEl = qs('#ccNotifList');
  clearAllBtn = qs('#ccClearAllBtn');

  if (!listEl) return null;

  /* Если уведомлений нет — заполняем дефолтными */
  if (!Array.isArray(SystemState.notifications) || SystemState.notifications.length === 0) {
    SystemState.notifications = DEFAULT_NOTIFS.map(n => ({ ...n }));
  }

  bindClearAll();
  render();

  /* Реакция на изменение списка */
  SystemState.on('notifications', () => render());

  return {
    render,
    clearAll: clearAllNotifications,
    add: addNotification,
    remove: removeNotification
  };
}

/* ============================================================
   ПРИВЯЗКА «ОЧИСТИТЬ ВСЕ»
   ============================================================ */
function bindClearAll() {
  if (!clearAllBtn) return;

  clearAllBtn.addEventListener('pointerup', () => {
    clearAllNotifications();
  });
}

/* ============================================================
   РЕНДЕР
   ============================================================ */
export function render() {
  if (!listEl) return;
  clear(listEl);

  const notifs = SystemState.notifications || [];

  if (notifs.length === 0) {
    renderEmpty();
    return;
  }

  notifs.forEach(n => {
    const card = createNotificationCard(n);
    listEl.appendChild(card);
  });

  /* Обновляем состояние кнопки «Очистить все» */
  if (clearAllBtn) {
    clearAllBtn.style.opacity = notifs.length ? '1' : '0.4';
    clearAllBtn.style.pointerEvents = notifs.length ? 'auto' : 'none';
  }
}

function renderEmpty() {
  if (!listEl) return;

  const empty = document.createElement('div');
  empty.className = 'cc-notif-empty';
  empty.innerHTML = `
    <div class="cc-notif-empty-icon">${svgIcon('bell', { size: 42 })}</div>
    <div class="cc-notif-empty-title">Нет уведомлений</div>
    <div class="cc-notif-empty-sub">Все события будут появляться здесь</div>
  `;
  listEl.appendChild(empty);
}

function createNotificationCard(n) {
  const card = document.createElement('div');
  card.className = 'cc-notif';
  card.dataset.id = n.id;

  card.innerHTML = `
    <div class="cc-notif-icon" style="background:${n.bg || 'linear-gradient(135deg,#5ac8fa,#007aff)'}">
      ${svgIcon(n.icon || 'bell', { size: 18 })}
    </div>
    <div class="cc-notif-body">
      <div class="cc-notif-title">${escapeHTML(n.title || '')}</div>
      <div class="cc-notif-text">${escapeHTML(n.text || '')}</div>
      <div class="cc-notif-time">${escapeHTML(n.time || '')}</div>
    </div>
  `;

  bindCardSwipe(card, n.id);

  return card;
}

/* ============================================================
   СВАЙП КАРТОЧКИ
   ============================================================ */
function bindCardSwipe(card, id) {
  let startX = 0;
  let startY = 0;
  let curX = 0;
  let dragging = false;
  let horizontal = null;
  let pointerId = null;

  function onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragging = true;
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    curX = 0;
    horizontal = null;
    card.style.transition = 'none';
    try { card.setPointerCapture(pointerId); } catch (_) {}
  }

  function onMove(e) {
    if (!dragging || e.pointerId !== pointerId) return;

    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    /* Определяем ось на первом значимом движении */
    if (horizontal === null) {
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8) {
        horizontal = true;
      } else if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) {
        horizontal = false;
      }
    }

    if (horizontal) {
      curX = dx;
      card.style.transform = `translate3d(${dx}px, 0, 0)`;
      card.style.opacity = String(1 - Math.min(0.5, Math.abs(dx) / 600));
    }
  }

  function onUp(e) {
    if (!dragging || (e && e.pointerId !== pointerId)) return;
    dragging = false;
    try { card.releasePointerCapture(pointerId); } catch (_) {}
    pointerId = null;

    card.style.transition = 'transform 350ms cubic-bezier(.22,1,.36,1), opacity 350ms';

    const width = card.offsetWidth || 300;
    if (Math.abs(curX) > width * 0.4) {
      /* Улетает за край */
      const targetX = curX > 0 ? width + 40 : -(width + 40);
      card.style.transform = `translate3d(${targetX}px, 0, 0)`;
      card.style.opacity = '0';

      setTimeout(() => {
        card.classList.add('dismissed');
        removeNotification(id, true);
      }, 350);
    } else {
      /* Возврат на место */
      card.style.transform = '';
      card.style.opacity = '';
      setTimeout(() => {
        card.style.transition = '';
      }, 360);
    }
  }

  function onCancel() {
    if (!dragging) return;
    dragging = false;
    card.style.transition = 'transform 350ms cubic-bezier(.22,1,.36,1), opacity 350ms';
    card.style.transform = '';
    card.style.opacity = '';
  }

  card.addEventListener('pointerdown', onDown, { passive: true });
  card.addEventListener('pointermove', onMove, { passive: true });
  card.addEventListener('pointerup', onUp, { passive: true });
  card.addEventListener('pointercancel', onCancel, { passive: true });
}

/* ============================================================
   ОПЕРАЦИИ С УВЕДОМЛЕНИЯМИ
   ============================================================ */
export function addNotification(notif) {
  const id = notif.id || 'n' + Date.now() + Math.random().toString(36).slice(2, 6);
  const entry = {
    id,
    timestamp: Date.now(),
    ...notif
  };
  SystemState.notifications = [entry, ...SystemState.notifications];
  SystemState._emit('notifications', SystemState.notifications);
  return entry;
}

export function removeNotification(id, silent = false) {
  SystemState.notifications = SystemState.notifications.filter(n => n.id !== id);
  SystemState._emit('notifications', SystemState.notifications);

  if (!silent) {
    /* Перерисовать полностью */
    render();
  }
}

export function clearAllNotifications() {
  if (!SystemState.notifications.length) return;

  /* Анимация: все карточки улетают вправо */
  if (listEl) {
    const cards = listEl.querySelectorAll('.cc-notif:not(.dismissed)');
    cards.forEach((card, idx) => {
      card.style.transition = 'transform 400ms cubic-bezier(.22,1,.36,1), opacity 400ms';
      card.style.transitionDelay = (idx * 30) + 'ms';
      card.style.transform = 'translate3d(120%, 0, 0)';
      card.style.opacity = '0';
    });
  }

  /* Очищаем состояние после анимации */
  setTimeout(() => {
    SystemState.notifications = [];
    SystemState._emit('notifications', SystemState.notifications);
    render();
  }, 500);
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

/* ============================================================
   ПУБЛИЧНЫЙ API
   ============================================================ */
export default {
  initNotifications,
  render,
  addNotification,
  removeNotification,
  clearAllNotifications
};
