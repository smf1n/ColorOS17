/* ============================================================
   ColorOS 17 · Apps · Registry
   Центральный реестр приложений.
   Каждое приложение регистрируется модулем (settings.js, camera.js и т.д.)
   и предоставляет:
     - id       — уникальный идентификатор
     - label    — название
     - icon     — SVG-иконка
     - themeMode: 'dark' | 'light' | 'auto' — тема окна приложения
     - open()   — открыть окно
     - close()  — закрыть окно
     - root     — DOM-корень приложения внутри модалки

   Реестр сам управляет общей модалкой и переключением между
   приложениями. На 120 Гц — открытие через transform + opacity,
   никаких reflow.
   ============================================================ */

import SystemState from '../core/state.js';
import { qs, h, clear, addClass, removeClass, icon as rendererIcon } from '../core/renderer.js';
import { attachSwipe } from '../core/gestures.js';

/* ============================================================
   СОСТОЯНИЕ
   ============================================================ */
const apps = new Map();
let currentAppId = null;
let modalEl = null;
let rootEl = null;
let closeSwipeDetach = null;

/* ============================================================
   РЕГИСТРАЦИЯ
   ============================================================ */
export function registerApp(config) {
  if (!config || !config.id) {
    console.warn('[AppRegistry] registerApp: id is required');
    return;
  }

  const entry = {
    id: config.id,
    label: config.label || config.id,
    icon: config.icon || 'apps',
    themeMode: config.themeMode || 'auto',
    bg: config.bg || 'linear-gradient(135deg,#5ac8fa,#007aff)',
    root: null,
    open: config.open || null,
    close: config.close || null,
    onMount: config.onMount || null,
    onUnmount: config.onUnmount || null,
    mounted: false
  };

  apps.set(config.id, entry);
  return entry;
}

export function getApp(id) {
  return apps.get(id) || null;
}

export function getAllApps() {
  return Array.from(apps.values());
}

/* ============================================================
   МОДАЛКА
   ============================================================ */
function ensureModal() {
  if (modalEl) return modalEl;

  modalEl = qs('#appModal');
  if (!modalEl) {
    modalEl = document.createElement('div');
    modalEl.id = 'appModal';
    modalEl.className = 'app-modal';
    document.body.appendChild(modalEl);
  }

  /* Очищаем и создаём контейнер */
  modalEl.innerHTML = '';

  rootEl = h('div', { class: 'app-modal-root', id: 'appModalRoot' });
  modalEl.appendChild(rootEl);

  /* Клик по backdrop — закрыть */
  modalEl.addEventListener('pointerup', (e) => {
    if (e.target === modalEl) {
      closeApp();
    }
  });

  return modalEl;
}

/* ============================================================
   ОТКРЫТИЕ
   ============================================================ */
export function openApp(id) {
  const app = apps.get(id);
  if (!app) {
    console.warn(`[AppRegistry] App "${id}" not registered`);
    return false;
  }

  /* Если другое приложение открыто — закрываем */
  if (currentAppId && currentAppId !== id) {
    closeApp(true /* silent */);
  }

  ensureModal();

  /* Применяем тему приложения */
  applyTheme(app.themeMode);

  /* Вызываем модульный open(), если он есть */
  if (typeof app.open === 'function') {
    const result = app.open(rootEl);
    if (result === false) return false;
  } else {
    /* Fallback — простая карточка */
    renderFallbackApp(app);
  }

  /* Показываем модалку */
  modalEl.classList.add('open');
  currentAppId = id;

  /* Добавляем свайп вниз для закрытия */
  attachCloseSwipe();

  /* Эмитим событие */
  SystemState.set('appOpen', id);

  if (typeof app.onMount === 'function') {
    app.onMount();
  }
  app.mounted = true;

  return true;
}

/* ============================================================
   ЗАКРЫТИЕ
   ============================================================ */
export function closeApp(silent = false) {
  if (!currentAppId) return;

  const app = apps.get(currentAppId);
  if (app) {
    if (typeof app.close === 'function') {
      try { app.close(); } catch (e) { console.error(e); }
    }
    if (typeof app.onUnmount === 'function') {
      try { app.onUnmount(); } catch (e) { console.error(e); }
    }
    app.mounted = false;
  }

  if (modalEl) {
    modalEl.classList.remove('open');
  }

  if (closeSwipeDetach) {
    closeSwipeDetach();
    closeSwipeDetach = null;
  }

  /* Сброс темы */
  applyTheme('auto');

  currentAppId = null;
  SystemState.set('appOpen', null);

  if (!silent) {
    /* Даём анимации закрытия завершиться */
    setTimeout(() => {
      if (!currentAppId && rootEl) {
        clear(rootEl);
      }
    }, 400);
  }
}

/* ============================================================
   СВАЙП ВНИЗ ДЛЯ ЗАКРЫТИЯ
   ============================================================ */
function attachCloseSwipe() {
  if (!modalEl || !rootEl) return;

  closeSwipeDetach = attachSwipe(modalEl, {
    axis: 'y',
    threshold: 80,
    onStart() {
      rootEl.style.transition = 'none';
    },
    onMove(x, y, dx, dy) {
      if (dy > 0) {
        /* Только вниз */
        const progress = Math.min(1, dy / 300);
        rootEl.style.transform = `translate3d(0, ${dy * 0.5}px, 0) scale(${1 - progress * 0.08})`;
        rootEl.style.opacity = Math.max(0.4, 1 - progress * 0.4);
      }
    },
    onEnd(dx, dy, velocity) {
      if (dy > 100 || velocity.y > 500) {
        /* Закрываем */
        rootEl.style.transition = 'transform 300ms cubic-bezier(.22,1,.36,1), opacity 300ms';
        rootEl.style.transform = 'translate3d(0, 120%, 0)';
        rootEl.style.opacity = '0';
        closeApp();
      } else {
        /* Возврат */
        rootEl.style.transition = 'transform 320ms cubic-bezier(.22,1,.36,1), opacity 320ms';
        rootEl.style.transform = '';
        rootEl.style.opacity = '';
        setTimeout(() => {
          if (rootEl) {
            rootEl.style.transition = '';
            rootEl.style.transform = '';
            rootEl.style.opacity = '';
          }
        }, 340);
      }
    },
    onCancel() {
      if (rootEl) {
        rootEl.style.transition = 'transform 320ms cubic-bezier(.22,1,.36,1), opacity 320ms';
        rootEl.style.transform = '';
        rootEl.style.opacity = '';
      }
    }
  });
}

/* ============================================================
   ТЕМА ПРИЛОЖЕНИЯ
   ============================================================ */
function applyTheme(mode) {
  if (!rootEl) return;

  rootEl.classList.remove('app-theme-dark', 'app-theme-light', 'app-theme-auto');

  if (mode === 'dark') {
    rootEl.classList.add('app-theme-dark');
  } else if (mode === 'light') {
    rootEl.classList.add('app-theme-light');
  } else {
    rootEl.classList.add('app-theme-auto');
  }
}

/* ============================================================
   FALLBACK-КАРТОЧКА
   ============================================================ */
function renderFallbackApp(app) {
  if (!rootEl) return;

  rootEl.innerHTML = `
    <div class="app-modal-inner" data-app-fallback="${app.id}">
      <div class="app-modal-icon" style="background:${app.bg}">
        ${rendererIcon(app.icon, { size: 36 })}
      </div>
      <div class="app-modal-title">${app.label}</div>
      <div class="app-modal-sub">Приложение «${app.label}» запущено</div>
      <button class="app-modal-close" id="appFallbackClose">Закрыть</button>
    </div>
  `;

  const closeBtn = qs('#appFallbackClose', rootEl);
  if (closeBtn) {
    closeBtn.addEventListener('click', () => closeApp());
  }
}

/* ============================================================
   ВСПОМОГАТЕЛЬНЫЕ МЕТОДЫ ДЛЯ ПРИЛОЖЕНИЙ
   ============================================================ */

/* Проверка, открыто ли приложение */
export function isOpen(id) {
  return currentAppId === id;
}

/* Получить текущий открытый id */
export function getCurrentAppId() {
  return currentAppId;
}

/* Получить root-контейнер приложения */
export function getAppRoot() {
  return rootEl;
}

/* Принудительно обновить тему (при смене темы системы) */
export function refreshTheme() {
  if (!currentAppId) return;
  const app = apps.get(currentAppId);
  if (!app) return;
  if (app.themeMode === 'auto') {
    applyTheme('auto');
  }
}

/* ============================================================
   ПОДПИСКА НА СМЕНУ ТЕМЫ
   ============================================================ */
SystemState.on('theme', () => {
  refreshTheme();
});

/* ============================================================
   ЗАКРЫТИЕ ПО ESC
   ============================================================ */
if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && currentAppId) {
      /* Не закрывать, если открыта шторка или попап */
      const ccOpen = qs('#ccModule') && qs('#ccModule').classList.contains('open');
      const popupOpen = qs('#ccPopup') && qs('#ccPopup').classList.contains('open');
      if (!ccOpen && !popupOpen) {
        closeApp();
      }
    }
  });
}

/* ============================================================
   ЭКСПОРТ ПО УМОЛЧАНИЮ
   ============================================================ */
export default {
  registerApp,
  getApp,
  getAllApps,
  openApp,
  closeApp,
  isOpen,
  getCurrentAppId,
  getAppRoot,
  refreshTheme
};
