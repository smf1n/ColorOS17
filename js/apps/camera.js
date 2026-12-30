/* ============================================================
   ColorOS 17 · Apps · Camera
   Экран «Камера» (themeMode: 'dark'):
     - Видоискатель 75% экрана со скруглёнными углами
     - CSS-сцена (закат над горами) + параллакс по курсору
     - Сетка композиции 3×3
     - Жёлтый квадрат автофокуса, перемещается в точку клика
     - Верхняя панель: Вспышка (Авто/Вкл/Выкл), HDR, Таймер, Формат
     - Капсулы зума: 0.6x / 1x / 2x / 5x — scale-трансформация сцены
     - Горизонтальный скролл режимов: Ночь / Видео / Фото / Портрет / Профи
     - Блок спуска: миниатюра последнего фото, большая кнопка затвора
       с двойным контуром, переключатель камеры (вращение)
     - При клике на затвор — вспышка экрана 150мс + сохранение кадра
   ============================================================ */

import SystemState from '../core/state.js';
import { registerApp, closeApp } from './registry.js';
import { qs, h, clear } from '../core/renderer.js';
import { icon as svgIcon } from '../../assets/icons.js';
import { attachDrag } from '../core/gestures.js';

/* ============================================================
   СОСТОЯНИЕ
   ============================================================ */
let rootEl = null;

const camState = {
  flash: 'auto',        // 'auto' | 'on' | 'off'
  hdr: false,
  timer: 0,             // 0 | 3 | 10
  format: '4:3',        // '4:3' | '16:9' | 'full'
  zoom: 1,              // 0.6 | 1 | 2 | 5
  mode: 'photo',        // 'night' | 'video' | 'photo' | 'portrait' | 'pro'
  facing: 'back',       // 'back' | 'front'
  lastPhoto: null,      // dataURL последнего снимка (или null)
  focus: { x: 50, y: 50 } // % от видоискателя
};

/* ============================================================
   РЕЖИМЫ
   ============================================================ */
const MODES = [
  { id: 'night',    label: 'Ночь' },
  { id: 'video',    label: 'Видео' },
  { id: 'photo',    label: 'Фото' },
  { id: 'portrait', label: 'Портрет' },
  { id: 'pro',      label: 'Профи' }
];

const ZOOMS = [0.6, 1, 2, 5];

/* ============================================================
   РЕНДЕР
   ============================================================ */
function render() {
  if (!rootEl) return;

  rootEl.innerHTML = `
    <div class="cos-camera-root">
      <div class="cos-cam-viewfinder" id="camViewfinder" data-format="${camState.format}">
        <div class="cos-cam-scene" id="camScene">
          <div class="cos-cam-sky"></div>
          <div class="cos-cam-sun"></div>
          <div class="cos-cam-mountains cos-cam-mountains-back"></div>
          <div class="cos-cam-mountains cos-cam-mountains-front"></div>
        </div>
        <div class="cos-cam-grid" aria-hidden="true">
          <div class="cos-cam-grid-line cos-cam-grid-v1"></div>
          <div class="cos-cam-grid-line cos-cam-grid-v2"></div>
          <div class="cos-cam-grid-line cos-cam-grid-h1"></div>
          <div class="cos-cam-grid-line cos-cam-grid-h2"></div>
        </div>
        <div class="cos-cam-focus" id="camFocus" style="left:${camState.focus.x}%;top:${camState.focus.y}%"></div>
      </div>

      <div class="cos-cam-topbar" id="camTopbar">
        <button class="cos-cam-tool" id="camFlashBtn" data-active="${camState.flash !== 'off'}">
          ${svgIcon('flash', { size: 18 })}
          <span class="cos-cam-tool-label" id="camFlashLabel">${flashLabel()}</span>
        </button>
        <button class="cos-cam-tool" id="camHdrBtn" data-active="${camState.hdr}">
          <span class="cos-cam-tool-text">HDR</span>
        </button>
        <button class="cos-cam-tool" id="camTimerBtn">
          ${svgIcon('timer', { size: 18 })}
          <span class="cos-cam-tool-label" id="camTimerLabel">${timerLabel()}</span>
        </button>
        <button class="cos-cam-tool" id="camFormatBtn">
          <span class="cos-cam-tool-text" id="camFormatLabel">${camState.format.toUpperCase()}</span>
        </button>
      </div>

      <div class="cos-cam-zooms" id="camZooms">
        ${ZOOMS.map(z => `
          <button class="cos-cam-zoom ${z === camState.zoom ? 'active' : ''}" data-zoom="${z}">${z}x</button>
        `).join('')}
      </div>

      <div class="cos-cam-modes" id="camModes">
        ${MODES.map(m => `
          <button class="cos-cam-mode ${m.id === camState.mode ? 'active' : ''}" data-mode="${m.id}">${m.label}</button>
        `).join('')}
      </div>

      <div class="cos-cam-bottom">
        <button class="cos-cam-thumb" id="camThumb" aria-label="Последнее фото">
          ${camState.lastPhoto ? `<img src="${camState.lastPhoto}" alt="">` : ''}
        </button>
        <button class="cos-cam-shutter" id="camShutter" aria-label="Спуск затвора">
          <span class="cos-cam-shutter-inner"></span>
        </button>
        <button class="cos-cam-switch" id="camSwitch" aria-label="Переключить камеру">
          ${svgIcon('rotate', { size: 22 })}
        </button>
      </div>
    </div>
  `;

  bindViewfinder();
  bindTopbar();
  bindZooms();
  bindModes();
  bindBottom();
  applyZoom();
  applyFormat();
  bindParallax();
}

/* ============================================================
   ХЕЛПЕРЫ ПОДПИСЕЙ
   ============================================================ */
function flashLabel() {
  if (camState.flash === 'on') return 'Вкл';
  if (camState.flash === 'off') return 'Выкл';
  return 'Авто';
}

function timerLabel() {
  if (camState.timer === 3) return '3с';
  if (camState.timer === 10) return '10с';
  return 'Выкл';
}

/* ============================================================
   ВИДОИСКАТЕЛЬ
   ============================================================ */
function bindViewfinder() {
  const vf = qs('#camViewfinder', rootEl);
  if (!vf) return;

  /* Клик — перемещение фокуса */
  vf.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.cos-cam-focus')) return;
    const rect = vf.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    camState.focus = { x, y };
    const focusEl = qs('#camFocus', rootEl);
    if (focusEl) {
      focusEl.style.left = x + '%';
      focusEl.style.top = y + '%';
      focusEl.classList.remove('pulse');
      void focusEl.offsetWidth; /* reflow, чтобы перезапустить анимацию */
      focusEl.classList.add('pulse');
    }
  });

  /* Двойной тап — быстрый зум 2x ↔ 1x */
  let lastTap = 0;
  vf.addEventListener('pointerup', (e) => {
    const now = performance.now();
    if (now - lastTap < 300) {
      camState.zoom = camState.zoom === 1 ? 2 : 1;
      applyZoom();
      renderZooms();
    }
    lastTap = now;
  });
}

/* ============================================================
   ПАРАЛЛАКС СЦЕНЫ ПО КУРСОРУ
   ============================================================ */
function bindParallax() {
  const scene = qs('#camScene', rootEl);
  if (!scene) return;

  const onMove = (e) => {
    const rect = rootEl.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    scene.style.transform = `translate3d(${nx * -10}px, ${ny * -6}px, 0) scale(${camState.zoom + 0.02})`;
  };

  rootEl.addEventListener('pointermove', onMove, { passive: true });
}

/* ============================================================
   ВЕРХНЯЯ ПАНЕЛЬ
   ============================================================ */
function bindTopbar() {
  const flashBtn = qs('#camFlashBtn', rootEl);
  const hdrBtn = qs('#camHdrBtn', rootEl);
  const timerBtn = qs('#camTimerBtn', rootEl);
  const formatBtn = qs('#camFormatBtn', rootEl);

  if (flashBtn) {
    flashBtn.addEventListener('pointerup', () => {
      const order = ['auto', 'on', 'off'];
      const idx = order.indexOf(camState.flash);
      camState.flash = order[(idx + 1) % order.length];
      qs('#camFlashLabel', rootEl).textContent = flashLabel();
      flashBtn.dataset.active = camState.flash !== 'off';
    });
  }

  if (hdrBtn) {
    hdrBtn.addEventListener('pointerup', () => {
      camState.hdr = !camState.hdr;
      hdrBtn.dataset.active = camState.hdr;
    });
  }

  if (timerBtn) {
    timerBtn.addEventListener('pointerup', () => {
      const order = [0, 3, 10];
      const idx = order.indexOf(camState.timer);
      camState.timer = order[(idx + 1) % order.length];
      qs('#camTimerLabel', rootEl).textContent = timerLabel();
    });
  }

  if (formatBtn) {
    formatBtn.addEventListener('pointerup', () => {
      const order = ['4:3', '16:9', 'full'];
      const idx = order.indexOf(camState.format);
      camState.format = order[(idx + 1) % order.length];
      qs('#camFormatLabel', rootEl).textContent = camState.format.toUpperCase();
      applyFormat();
    });
  }
}

/* ============================================================
   ФОРМАТ ВИДОИСКАТЕЛЯ
   ============================================================ */
function applyFormat() {
  const vf = qs('#camViewfinder', rootEl);
  if (!vf) return;
  vf.dataset.format = camState.format;
}

/* ============================================================
   ЗУМ
   ============================================================ */
function bindZooms() {
  const zooms = qs('#camZooms', rootEl);
  if (!zooms) return;

  zooms.addEventListener('pointerup', (e) => {
    const btn = e.target.closest('.cos-cam-zoom');
    if (!btn) return;
    camState.zoom = parseFloat(btn.dataset.zoom);
    applyZoom();
    renderZooms();
  });
}

function applyZoom() {
  const scene = qs('#camScene', rootEl);
  if (!scene) return;
  scene.style.transform = `scale(${camState.zoom})`;
}

function renderZooms() {
  const zooms = qs('#camZooms', rootEl);
  if (!zooms) return;
  zooms.querySelectorAll('.cos-cam-zoom').forEach(btn => {
    btn.classList.toggle('active', parseFloat(btn.dataset.zoom) === camState.zoom);
  });
}

/* ============================================================
   РЕЖИМЫ
   ============================================================ */
function bindModes() {
  const modes = qs('#camModes', rootEl);
  if (!modes) return;

  modes.addEventListener('pointerup', (e) => {
    const btn = e.target.closest('.cos-cam-mode');
    if (!btn) return;
    camState.mode = btn.dataset.mode;
    modes.querySelectorAll('.cos-cam-mode').forEach(b => {
      b.classList.toggle('active', b.dataset.mode === camState.mode);
    });
  });
}

/* ============================================================
   НИЖНИЙ БЛОК
   ============================================================ */
function bindBottom() {
  const shutter = qs('#camShutter', rootEl);
  const switchBtn = qs('#camSwitch', rootEl);

  if (shutter) {
    shutter.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      shutter.classList.add('pressed');
    });
    shutter.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      shutter.classList.remove('pressed');
      takePhoto();
    });
  }

  if (switchBtn) {
    switchBtn.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      switchBtn.classList.add('spinning');
      setTimeout(() => switchBtn.classList.remove('spinning'), 500);
      camState.facing = camState.facing === 'back' ? 'front' : 'back';
      flipScene();
    });
  }
}

/* ============================================================
   ПЕРЕКЛЮЧЕНИЕ КАМЕРЫ
   ============================================================ */
function flipScene() {
  const scene = qs('#camScene', rootEl);
  if (!scene) return;
  scene.style.transition = 'filter 300ms';
  scene.style.filter = camState.facing === 'front' ? 'hue-rotate(180deg)' : '';
  setTimeout(() => {
    scene.style.transition = '';
  }, 300);
}

/* ============================================================
   СПУСК ЗАТВОРА
   ============================================================ */
function takePhoto() {
  /* Если таймер — запускаем отсчёт */
  if (camState.timer > 0) {
    startTimer(camState.timer);
  } else {
    captureNow();
  }
}

function startTimer(seconds) {
  const vf = qs('#camViewfinder', rootEl);
  if (!vf) return;

  const counter = document.createElement('div');
  counter.className = 'cos-cam-countdown';
  counter.textContent = seconds;
  vf.appendChild(counter);

  let remaining = seconds;
  const tick = () => {
    remaining--;
    if (remaining <= 0) {
      counter.remove();
      captureNow();
      return;
    }
    counter.textContent = remaining;
    counter.style.animation = 'none';
    void counter.offsetWidth;
    counter.style.animation = '';
    setTimeout(tick, 1000);
  };
  setTimeout(tick, 1000);
}

function captureNow() {
  /* 1. Вспышка экрана */
  flashScreen();

  /* 2. Сохраняем «кадр» как dataURL градиента (имитация) */
  const canvas = document.createElement('canvas');
  canvas.width = 200;
  canvas.height = 200;
  const ctx = canvas.getContext('2d');

  /* Рисуем градиентное небо и горы */
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, '#1e3a5f');
  sky.addColorStop(0.5, '#6b8bb5');
  sky.addColorStop(1, '#e8b89a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#2a4a6a';
  ctx.beginPath();
  ctx.moveTo(0, canvas.height);
  ctx.lineTo(50, 120);
  ctx.lineTo(100, 160);
  ctx.lineTo(150, 110);
  ctx.lineTo(200, 140);
  ctx.lineTo(200, canvas.height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0a1825';
  ctx.beginPath();
  ctx.moveTo(0, canvas.height);
  ctx.lineTo(60, 170);
  ctx.lineTo(120, 190);
  ctx.lineTo(170, 150);
  ctx.lineTo(200, 175);
  ctx.lineTo(200, canvas.height);
  ctx.closePath();
  ctx.fill();

  camState.lastPhoto = canvas.toDataURL('image/png');

  /* 3. Обновляем миниатюру */
  updateThumb();

  /* 4. Если включён фонарик — короткая вспышка луча */
  if (camState.flash !== 'off') {
    const vf = qs('#camViewfinder', rootEl);
    if (vf) {
      vf.classList.add('flash');
      setTimeout(() => vf.classList.remove('flash'), 120);
    }
  }
}

function flashScreen() {
  const flashEl = qs('#screenFlash');
  if (!flashEl) return;
  flashEl.classList.add('on');
  setTimeout(() => flashEl.classList.remove('on'), 150);
}

function updateThumb() {
  const thumb = qs('#camThumb', rootEl);
  if (!thumb) return;
  if (camState.lastPhoto) {
    thumb.innerHTML = `<img src="${camState.lastPhoto}" alt="">`;
    thumb.classList.add('has-photo');
  }
}

/* ============================================================
   ПУБЛИЧНЫЙ API
   ============================================================ */
function openCamera(root) {
  rootEl = root;
  render();
}

function closeCamera() {
  /* Останавливаем возможные таймеры/анимации */
  rootEl = null;
}

/* ============================================================
   РЕГИСТРАЦИЯ
   ============================================================ */
registerApp({
  id: 'camera',
  label: 'Камера',
  icon: 'camera',
  themeMode: 'dark',
  bg: 'linear-gradient(135deg,#2a2d33,#1a1d22)',
  open: openCamera,
  close: closeCamera
});

export { openCamera, closeCamera };
export default { open: openCamera, close: closeCamera };
