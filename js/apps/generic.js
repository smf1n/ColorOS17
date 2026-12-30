/* ============================================================
   ColorOS 17 · Apps · Generic
   Заглушки-карточки для приложений, у которых нет
   собственного полноценного экрана:
     - Сообщения
     - Браузер
     - Галерея (Фото)
     - Календарь
     - Заметки
     - Диктофон
     - Мои файлы
     - Музыка
     - Видео
     - Магазин тем

   Каждое приложение открывает аккуратную тематическую
   карточку с иконкой, названием, подзаголовком и кнопкой
   возврата. Карточка оформлена в стиле ColorOS 17:
   стекло, Contour Glow, пружинные анимации.
   ============================================================ */

import SystemState from '../core/state.js';
import { registerApp, closeApp } from './registry.js';
import { qs, h } from '../core/renderer.js';
import { icon as svgIcon } from '../../assets/icons.js';

/* ============================================================
   КОНФИГУРАЦИЯ ЗАГЛУШЕК
   ============================================================ */
const GENERIC_APPS = [
  {
    id: 'messages',
    label: 'Сообщения',
    icon: 'message',
    bg: 'linear-gradient(135deg,#5ac8fa,#007aff)',
    subtitle: 'Обмен сообщениями и чаты',
    description: 'Здесь будут отображаться ваши диалоги, уведомления и вложения. Прототип приложения «Сообщения» в стиле ColorOS 17.'
  },
  {
    id: 'browser',
    label: 'Браузер',
    icon: 'browser',
    bg: 'linear-gradient(135deg,#5ac8fa,#32ade6)',
    subtitle: 'Быстрый и безопасный веб',
    description: 'Прототип браузера с поддержкой вкладок, режима инкогнито и синхронизацией с аккаунтом OPPO.'
  },
  {
    id: 'gallery',
    label: 'Фото',
    icon: 'gallery',
    bg: 'linear-gradient(135deg,#ffffff,#f0f0f0)',
    subtitle: 'Ваша медиатека',
    description: 'Галерея с умной сортировкой, альбомами и AI-поиском по содержимому снимков.'
  },
  {
    id: 'calendar',
    label: 'Календарь',
    icon: 'calendar',
    bg: 'linear-gradient(135deg,#ffffff,#f0f0f0)',
    subtitle: 'События и напоминания',
    description: 'Календарь с поддержкой нескольких учётных записей, напоминаниями и виджетами на рабочем столе.'
  },
  {
    id: 'notes',
    label: 'Заметки',
    icon: 'notes',
    bg: 'linear-gradient(135deg,#ffd60a,#ffb300)',
    subtitle: 'Записывайте идеи',
    description: 'Заметки с форматированием текста, чек-листами, вложениями и синхронизацией через облако OPPO.'
  },
  {
    id: 'recorder',
    label: 'Диктофон',
    icon: 'recorder',
    bg: 'linear-gradient(135deg,#ff453a,#d70015)',
    subtitle: 'Запись звука',
    description: 'Диктофон с высоким качеством записи, шумоподавлением и транскрибацией речи в текст.'
  },
  {
    id: 'files',
    label: 'Мои файлы',
    icon: 'files',
    bg: 'linear-gradient(135deg,#ffcc00,#ff9500)',
    subtitle: 'Файловый менеджер',
    description: 'Управление файлами: категории, облако, архив, корзина и анализ хранилища.'
  },
  {
    id: 'music',
    label: 'Музыка',
    icon: 'music',
    bg: 'linear-gradient(135deg,#ff2e63,#ff006e)',
    subtitle: 'Плеер и библиотека',
    description: 'Музыкальный плеер с эквалайзером, плейлистами и синхронизацией с Fluid Cloud.'
  },
  {
    id: 'video',
    label: 'Видео',
    icon: 'video',
    bg: 'linear-gradient(135deg,#5856d6,#3634a3)',
    subtitle: 'Видеоплеер',
    description: 'Просмотр видео в высоком качестве с поддержкой HDR, субтитров и жестов управления.'
  },
  {
    id: 'theme',
    label: 'Магазин тем',
    icon: 'theme',
    bg: 'linear-gradient(135deg,#ff9500,#ff2e63)',
    subtitle: 'Персонализация',
    description: 'Магазин тем, обоев, шрифтов и иконок. Меняйте стиль ColorOS 17 под себя.'
  }
];

/* ============================================================
   СОСТОЯНИЕ
   ============================================================ */
let rootEl = null;
let currentApp = null;

/* ============================================================
   РЕНДЕР ЗАГЛУШКИ
   ============================================================ */
function render() {
  if (!rootEl || !currentApp) return;

  rootEl.innerHTML = `
    <div class="cos-generic-root">
      <div class="cos-generic-bg" style="background:${currentApp.bg}"></div>

      <div class="cos-generic-content">
        <button class="cos-generic-back" id="genericBackBtn">
          ${svgIcon('chevron-left', { size: 20 })}
          <span>Назад</span>
        </button>

        <div class="cos-generic-hero">
          <div class="cos-generic-icon" style="background:${currentApp.bg}">
            ${svgIcon(currentApp.icon, { size: 46 })}
          </div>

          <h1 class="cos-generic-title">${currentApp.label}</h1>
          <div class="cos-generic-subtitle">${currentApp.subtitle}</div>
        </div>

        <div class="cos-card cos-generic-desc-card">
          <div class="cos-generic-desc">
            ${currentApp.description}
          </div>
        </div>

        <div class="cos-generic-hint">
          <span>Прототип · ${SystemState.systemVersion}</span>
        </div>
      </div>
    </div>
  `;

  bindBackBtn();
}

function bindBackBtn() {
  const btn = qs('#genericBackBtn', rootEl);
  if (btn) {
    btn.addEventListener('pointerup', () => {
      closeApp();
    });
  }
}

/* ============================================================
   ПУБЛИЧНЫЙ API
   ============================================================ */
function openGeneric(appId, root) {
  const app = GENERIC_APPS.find(a => a.id === appId);
  if (!app) {
    console.warn(`[generic] Unknown app: ${appId}`);
    return false;
  }
  rootEl = root;
  currentApp = app;
  render();
  return true;
}

function closeGeneric() {
  rootEl = null;
  currentApp = null;
}

/* ============================================================
   РЕГИСТРАЦИЯ ВСЕХ ЗАГЛУШЕК
   ============================================================ */
GENERIC_APPS.forEach(app => {
  registerApp({
    id: app.id,
    label: app.label,
    icon: app.icon,
    themeMode: 'auto',
    bg: app.bg,
    open: (root) => openGeneric(app.id, root),
    close: closeGeneric
  });
});

export { GENERIC_APPS, openGeneric, closeGeneric };
export default { GENERIC_APPS };
