/* ============================================================
   ColorOS 17 · Control Center · Media Player
   Медиаплеер в шторке, синхронизированный с Fluid Cloud:
     - Обложка-градиент трека
     - Название и исполнитель
     - Прогресс-бар (Luminous), обновляется через rAF
     - Кнопки ⏮ ⏯ ⏭
     - Синхронизация с SystemState (playing, trackIndex, progress)
     - Обратная синхронизация при изменении из Fluid Cloud
   ============================================================ */

import SystemState from '../core/state.js';
import { qs, clear } from '../core/renderer.js';
import { icon as svgIcon } from '../../assets/icons.js';
import { onFrame } from '../core/raf.js';

/* ============================================================
   ЭЛЕМЕНТЫ
   ============================================================ */
let mediaEl = null;
let bgEl = null;
let titleEl = null;
let artistEl = null;
let progressEl = null;
let playBtn = null;
let prevBtn = null;
let nextBtn = null;

let tickerOff = null;
let lastProgress = -1;

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
export function initMedia() {
  mediaEl = qs('#ccMedia');
  bgEl = qs('#ccMediaBg');
  titleEl = qs('#ccMediaTitle');
  artistEl = qs('#ccMediaArtist');
  progressEl = qs('#ccMediaProgress');
  playBtn = qs('#ccPlayBtn');
  prevBtn = qs('#ccPrevBtn');
  nextBtn = qs('#ccNextBtn');

  if (!mediaEl) return null;

  bindControls();
  syncFromState();

  /* Реакция на смену трека / playing */
  SystemState.on('trackIndex', () => syncFromState());
  SystemState.on('playing', () => syncFromState());

  /* Запуск rAF-тикера прогресса */
  startProgressTicker();

  return {
    sync: syncFromState,
    play: () => SystemState.set('playing', true),
    pause: () => SystemState.set('playing', false),
    next: () => SystemState.nextTrack(),
    prev: () => SystemState.prevTrack()
  };
}

/* ============================================================
   ПРИВЯЗКА КНОПОК
   ============================================================ */
function bindControls() {
  if (playBtn) {
    playBtn.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      SystemState.toggle('playing');
    });
  }

  if (prevBtn) {
    prevBtn.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      SystemState.prevTrack();
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      SystemState.nextTrack();
    });
  }

  /* Клик по всей карточке — открыть Fluid Cloud */
  if (mediaEl) {
    mediaEl.addEventListener('pointerup', (e) => {
      if (e.target.closest('.cc-media-btn')) return;
      if (window.FluidCloud && typeof FluidCloud.open === 'function') {
        FluidCloud.open();
      } else {
        SystemState.set('islandOpen', true);
      }
    });
  }
}

/* ============================================================
   СИНХРОНИЗАЦИЯ С STATE
   ============================================================ */
function syncFromState() {
  const track = SystemState.currentTrack();
  if (!track) return;

  if (titleEl) titleEl.textContent = track.title;
  if (artistEl) artistEl.textContent = track.artist;

  if (bgEl) {
    bgEl.style.background = track.bg || 'linear-gradient(135deg,#ff6b6b,#8a4fff,#4ecdc4)';
  }

  if (playBtn) {
    playBtn.innerHTML = svgIcon(SystemState.playing ? 'pause' : 'play', { size: 20 });
  }

  if (progressEl) {
    progressEl.style.width = (SystemState.progress || 0) + '%';
  }

  lastProgress = SystemState.progress;
}

/* ============================================================
   ПРОГРЕСС-ТИКЕР
   ============================================================ */
function startProgressTicker() {
  if (tickerOff) return;

  let accum = 0;
  const step = 0.4;      /* % за шаг */
  const stepMs = 500;    /* шаг каждые 500 мс */

  tickerOff = onFrame((now, delta) => {
    if (!SystemState.playing) return;

    accum += delta;
    while (accum >= stepMs) {
      accum -= stepMs;
      const next = (SystemState.progress + step) % 100;
      SystemState.progress = next;

      if (progressEl && Math.abs(next - lastProgress) >= 0.3) {
        progressEl.style.width = next + '%';
        lastProgress = next;
      }
    }
  });
}

/* ============================================================
   ПУБЛИЧНЫЙ API
   ============================================================ */
export default {
  initMedia,
  syncFromState
};
