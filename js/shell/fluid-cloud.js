/* ============================================================
   ColorOS 17 · Shell · Fluid Cloud
   Dynamic Island: сворачивание/разворачивание, синхронизация
   с плеером, тестовые уведомления (таймер, зарядка, звонок).
   ============================================================ */

import SystemState from '../core/state.js';
import { qs, h, icon as rendererIcon } from '../core/renderer.js';
import { icon as svgIcon } from '../../assets/icons.js';
import { animateNumber, onFrame } from '../core/raf.js';

/* ============================================================
   СОСТОЯНИЕ
   ============================================================ */
let islandEl = null;
let collapsedEl = null;
let expandedEl = null;
let alertTimer = null;
let progressTicker = null;

/* ============================================================
   DOM
   ============================================================ */
function buildFluidCloud() {
  islandEl = qs('#fluidIsland');
  if (!islandEl) return;

  /* Собираем содержимое с нуля */
  islandEl.innerHTML = `
    <div class="island-collapsed" id="islandCollapsed">
      <div class="eq-bar"></div>
      <div class="eq-bar"></div>
      <div class="eq-bar"></div>
      <div class="eq-bar"></div>
    </div>
    <div class="island-expanded" id="islandExpanded">
      <div class="island-cover" id="islandCover">${svgIcon('music', { size: 28 })}</div>
      <div class="island-info">
        <div class="island-title" id="islandTitle">Midnight City</div>
        <div class="island-artist" id="islandArtist">M83</div>
        <div class="island-progress"><i id="islandProgress"></i></div>
      </div>
      <div class="island-controls">
        <button class="island-ctrl" id="islandPlay" aria-label="Play/Pause">
          ${svgIcon('pause', { size: 16 })}
        </button>
        <button class="island-ctrl" id="islandNext" aria-label="Next">
          ${svgIcon('next', { size: 16 })}
        </button>
      </div>
    </div>
  `;

  collapsedEl = qs('#islandCollapsed');
  expandedEl = qs('#islandExpanded');

  bindIslandEvents();
  syncFromState();

  /* Реагируем на смену трека и playing */
  SystemState.on('trackIndex', () => syncFromState());
  SystemState.on('playing', () => syncFromState());
  SystemState.on('islandOpen', (v) => setOpen(v));
  SystemState.on('islandAlert', (alert) => handleAlert(alert));

  startProgressTicker();
}

/* ============================================================
   ОТКРЫТИЕ / ЗАКРЫТИЕ
   ============================================================ */
function setOpen(open) {
  if (!islandEl) return;
  islandEl.classList.toggle('expanded', !!open);
  SystemState.islandOpen = !!open;
}

function toggleIsland() {
  setOpen(!SystemState.islandOpen);
}

/* ============================================================
   СОБЫТИЯ
   ============================================================ */
function bindIslandEvents() {
  if (!islandEl) return;

  /* Клик по острову — toggle */
  islandEl.addEventListener('pointerup', (e) => {
    /* Не переключать, если кликнули по кнопке управления */
    if (e.target.closest('.island-ctrl')) return;
    toggleIsland();
  });

  /* Play / Pause */
  const playBtn = qs('#islandPlay');
  if (playBtn) {
    playBtn.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      SystemState.toggle('playing');
    });
  }

  /* Next */
  const nextBtn = qs('#islandNext');
  if (nextBtn) {
    nextBtn.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      SystemState.nextTrack();
    });
  }
}

/* ============================================================
   СИНХРОНИЗАЦИЯ С СОСТОЯНИЕМ
   ============================================================ */
function syncFromState() {
  const track = SystemState.currentTrack();
  if (!track) return;

  const titleEl = qs('#islandTitle');
  const artistEl = qs('#islandArtist');
  const coverEl = qs('#islandCover');
  const playBtn = qs('#islandPlay');
  const progressEl = qs('#islandProgress');

  if (titleEl) titleEl.textContent = track.title;
  if (artistEl) artistEl.textContent = track.artist;
  if (coverEl) {
    coverEl.innerHTML = svgIcon(track.icon || 'music', { size: 28 });
    coverEl.style.background = track.bg || '';
  }

  if (playBtn) {
    playBtn.innerHTML = svgIcon(SystemState.playing ? 'pause' : 'play', { size: 16 });
  }

  if (progressEl) {
    progressEl.style.width = (SystemState.progress || 0) + '%';
  }
}

/* ============================================================
   ПРОГРЕСС-БАР — плавное обновление через rAF
   ============================================================ */
function startProgressTicker() {
  if (progressTicker) return;

  let accum = 0;
  const step = 0.4; /* % за 500 мс */
  const stepMs = 500;

  progressTicker = onFrame((now, delta) => {
    if (!SystemState.playing) return;
    accum += delta;
    while (accum >= stepMs) {
      accum -= stepMs;
      const next = (SystemState.progress + step) % 100;
      SystemState.progress = next;

      /* Обновляем UI без эмита события */
      const progressEl = qs('#islandProgress');
      if (progressEl) progressEl.style.width = next + '%';
    }
  });
}

/* ============================================================
   ALERTS (таймер, зарядка, звонок)
   ============================================================ */
function handleAlert(alert) {
  if (!alert) {
    closeAlert();
    return;
  }

  /* Открываем остров */
  setOpen(true);

  /* Меняем содержимое expanded-области под тип алерта */
  const expanded = qs('#islandExpanded');
  if (!expanded) return;

  expanded.innerHTML = buildAlertContent(alert);

  /* Закрываем через timeout, если задан */
  if (alertTimer) clearTimeout(alertTimer);
  const timeout = alert.timeout || 3000;
  alertTimer = setTimeout(() => {
    closeAlert();
  }, timeout);

  /* Кнопки закрытия, если есть */
  expanded.querySelectorAll('[data-alert-action]').forEach(btn => {
    btn.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      const action = btn.dataset.alertAction;
      if (action === 'close') closeAlert();
      if (action === 'call' && window.AppRegistry && AppRegistry.phone) {
        closeAlert();
        AppRegistry.phone.open();
      }
    });
  });

  /* Анимация прогресса, если alert.progress */
  if (typeof alert.progress === 'number') {
    const bar = expanded.querySelector('.island-alert-progress i');
    if (bar) {
      bar.style.width = alert.progress + '%';
      if (alert.autoProgress) {
        animateNumber({
          from: alert.progress,
          to: 100,
          duration: timeout,
          ease: (t) => t,
          onUpdate: (v) => {
            bar.style.width = Math.min(100, v) + '%';
          },
          onComplete: () => {
            if (alert.onComplete) alert.onComplete();
          }
        });
      }
    }
  }
}

function closeAlert() {
  if (alertTimer) {
    clearTimeout(alertTimer);
    alertTimer = null;
  }
  SystemState.islandAlert = null;

  /* Восстанавливаем плеер */
  const expanded = qs('#islandExpanded');
  if (expanded) {
    expanded.innerHTML = `
      <div class="island-cover" id="islandCover"></div>
      <div class="island-info">
        <div class="island-title" id="islandTitle">Midnight City</div>
        <div class="island-artist" id="islandArtist">M83</div>
        <div class="island-progress"><i id="islandProgress"></i></div>
      </div>
      <div class="island-controls">
        <button class="island-ctrl" id="islandPlay" aria-label="Play/Pause"></button>
        <button class="island-ctrl" id="islandNext" aria-label="Next"></button>
      </div>
    `;

    /* Перепривязываем события */
    const playBtn = qs('#islandPlay');
    const nextBtn = qs('#islandNext');
    if (playBtn) {
      playBtn.addEventListener('pointerup', (e) => {
        e.stopPropagation();
        SystemState.toggle('playing');
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('pointerup', (e) => {
        e.stopPropagation();
        SystemState.nextTrack();
      });
    }

    syncFromState();
  }

  setOpen(false);
}

/* ============================================================
   СБОРКА КОНТЕНТА АЛЕРТА
   ============================================================ */
function buildAlertContent(alert) {
  const type = alert.type || 'info';

  if (type === 'timer') {
    return `
      <div class="island-alert-icon">${svgIcon('timer', { size: 24 })}</div>
      <div class="island-info">
        <div class="island-title">${alert.title || 'Таймер'}</div>
        <div class="island-artist">${alert.text || '05:00'}</div>
        <div class="island-progress island-alert-progress"><i></i></div>
      </div>
      <div class="island-controls">
        <button class="island-ctrl" data-alert-action="close" aria-label="Отмена">
          ${svgIcon('close', { size: 14 })}
        </button>
      </div>
    `;
  }

  if (type === 'charge') {
    return `
      <div class="island-alert-icon">${svgIcon('battery', { size: 24 })}</div>
      <div class="island-info">
        <div class="island-title">${alert.title || 'Зарядка'}</div>
        <div class="island-artist">${alert.text || 'Быстрая зарядка · 86%'}</div>
        <div class="island-progress island-alert-progress"><i></i></div>
      </div>
      <div class="island-controls">
        <button class="island-ctrl" data-alert-action="close" aria-label="Закрыть">
          ${svgIcon('close', { size: 14 })}
        </button>
      </div>
    `;
  }

  if (type === 'call') {
    return `
      <div class="island-alert-icon">${svgIcon('phone', { size: 22 })}</div>
      <div class="island-info">
        <div class="island-title">${alert.title || 'Входящий вызов'}</div>
        <div class="island-artist">${alert.text || 'Анна'}</div>
      </div>
      <div class="island-controls">
        <button class="island-ctrl island-ctrl-accept" data-alert-action="call" aria-label="Принять">
          ${svgIcon('phone', { size: 14 })}
        </button>
        <button class="island-ctrl island-ctrl-reject" data-alert-action="close" aria-label="Отклонить">
          ${svgIcon('hangup', { size: 14 })}
        </button>
      </div>
    `;
  }

  /* info по умолчанию */
  return `
    <div class="island-alert-icon">${svgIcon(alert.icon || 'bell', { size: 22 })}</div>
    <div class="island-info">
      <div class="island-title">${alert.title || 'Уведомление'}</div>
      <div class="island-artist">${alert.text || ''}</div>
    </div>
    <div class="island-controls">
      <button class="island-ctrl" data-alert-action="close" aria-label="Закрыть">
        ${svgIcon('close', { size: 14 })}
      </button>
    </div>
  `;
}

/* ============================================================
   ПУБЛИЧНЫЙ API
   ============================================================ */
export function initFluidCloud() {
  buildFluidCloud();

  return {
    open: () => setOpen(true),
    close: () => setOpen(false),
    toggle: toggleIsland,
    showAlert: (alert) => {
      SystemState.islandAlert = alert;
      handleAlert(alert);
    },
    hideAlert: closeAlert
  };
}

export default { initFluidCloud };
