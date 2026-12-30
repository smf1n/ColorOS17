/* ============================================================
   ColorOS 17 · Shell · Weather FX
   Дождь на Canvas, лёгкий параллакс обоев, плавные облака.
   Всё через единый rAF-цикл (js/core/raf.js), чтобы не плодить
   собственные таймеры на 120 Гц.
   ============================================================ */

import SystemState from '../core/state.js';
import { qs } from '../core/renderer.js';
import { onFrame } from '../core/raf.js';

/* ============================================================
   СОСТОЯНИЕ
   ============================================================ */
let canvas = null;
let ctx = null;
let drops = [];
let running = false;
let rafOff = null;
let resizeHandler = null;

let dpr = 1;
let width = 0;
let height = 0;

/* ============================================================
   КОНФИГ
   ============================================================ */
const DROP_COUNT = 140;
const DROP_MIN_LEN = 8;
const DROP_MAX_LEN = 22;
const DROP_MIN_SPEED = 6;    // px за кадр (при 60 fps)
const DROP_MAX_SPEED = 16;
const DROP_OPACITY_MIN = 0.20;
const DROP_OPACITY_MAX = 0.65;

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
function getCanvas() {
  if (canvas) return canvas;
  canvas = qs('#rainCanvas');
  if (!canvas) {
    /* Если canvas не в DOM — создаём внутри wallpaper */
    const wallpaper = qs('#wallpaper') || qs('.wallpaper');
    if (!wallpaper) return null;
    canvas = document.createElement('canvas');
    canvas.id = 'rainCanvas';
    canvas.className = 'wallpaper-rain';
    wallpaper.appendChild(canvas);
  }
  ctx = canvas.getContext('2d', { alpha: true });
  return canvas;
}

function resizeCanvas() {
  if (!canvas) return;
  const rect = canvas.parentElement
    ? canvas.parentElement.getBoundingClientRect()
    : { width: window.innerWidth, height: window.innerHeight };

  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = rect.width;
  height = rect.height;

  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = width + 'px';
  canvas.style.height = height + 'px';

  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /* Пересоздаём капли под новый размер */
  initDrops();
}

/* ============================================================
   КАПЛИ
   ============================================================ */
function initDrops() {
  drops = [];
  if (!width || !height) return;

  for (let i = 0; i < DROP_COUNT; i++) {
    drops.push(makeDrop(true));
  }
}

function makeDrop(spread = false) {
  const len = DROP_MIN_LEN + Math.random() * (DROP_MAX_LEN - DROP_MIN_LEN);
  const speed = DROP_MIN_SPEED + Math.random() * (DROP_MAX_SPEED - DROP_MIN_SPEED);
  const opacity = DROP_OPACITY_MIN + Math.random() * (DROP_OPACITY_MAX - DROP_OPACITY_MIN);

  return {
    x: Math.random() * width,
    y: spread ? Math.random() * height : -len - Math.random() * 40,
    len,
    speed,
    opacity,
    drift: -0.4 - Math.random() * 0.8, /* лёгкий наклон влево */
    thickness: 1 + Math.random() * 0.6
  };
}

/* ============================================================
   РИСОВАНИЕ
   ============================================================ */
function drawFrame(now, delta) {
  if (!ctx) return;

  /* Нормализуем скорость к 60 fps — на 120 Гц delta = ~8.33 мс */
  const step = delta / 16.67;

  ctx.clearRect(0, 0, width, height);

  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(200, 220, 255, 0.85)';

  for (let i = 0; i < drops.length; i++) {
    const d = drops[i];

    /* Движение */
    d.y += d.speed * step;
    d.x += d.drift * step;

    /* Сброс наверх */
    if (d.y > height + d.len) {
      d.y = -d.len;
      d.x = Math.random() * width;
    }
    if (d.x < -20) d.x = width + 20;
    if (d.x > width + 20) d.x = -20;

    /* Рисуем */
    ctx.globalAlpha = d.opacity;
    ctx.lineWidth = d.thickness;
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x + d.drift * 0.5, d.y + d.len);
    ctx.stroke();
  }

  ctx.globalAlpha = 1;
}

/* ============================================================
   ЗАПУСК / ОСТАНОВКА
   ============================================================ */
function start() {
  if (running) return;
  if (!getCanvas()) return;
  resizeCanvas();
  running = true;
  rafOff = onFrame(drawFrame);
}

function stop() {
  if (!running) return;
  running = false;
  if (rafOff) {
    rafOff();
    rafOff = null;
  }
  if (ctx) {
    ctx.clearRect(0, 0, width, height);
  }
}

/* ============================================================
   ПАРАЛЛАКС ОБОЕВ (по наклону устройства / движению мыши)
   ============================================================ */
let parallaxTarget = { x: 0, y: 0 };
let parallaxCurrent = { x: 0, y: 0 };
let parallaxOff = null;

function initParallax() {
  const mountains = qs('#foregroundMountains');
  const wallpaperMountains = qs('.wallpaper-mountains');
  if (!mountains && !wallpaperMountains) return;

  /* Мышь */
  window.addEventListener('pointermove', (e) => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    parallaxTarget.x = ((e.clientX / w) - 0.5) * 2;  /* -1..1 */
    parallaxTarget.y = ((e.clientY / h) - 0.5) * 2;
  }, { passive: true });

  /* Наклон устройства (если доступен) */
  window.addEventListener('deviceorientation', (e) => {
    if (e.gamma === null || e.beta === null) return;
    parallaxTarget.x = Math.max(-1, Math.min(1, e.gamma / 30));
    parallaxTarget.y = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
  }, { passive: true });

  /* Плавная интерполяция через rAF */
  parallaxOff = onFrame(() => {
    parallaxCurrent.x += (parallaxTarget.x - parallaxCurrent.x) * 0.08;
    parallaxCurrent.y += (parallaxTarget.y - parallaxCurrent.y) * 0.08;

    const dx = parallaxCurrent.x * -8;
    const dy = parallaxCurrent.y * -4;

    if (mountains) {
      mountains.style.transform = `translate3d(${dx * 0.6}px, ${dy * 0.4}px, 0)`;
    }
    if (wallpaperMountains) {
      wallpaperMountains.style.transform = `translate3d(${dx * 0.3}px, ${dy * 0.2}px, 0)`;
    }
  });
}

/* ============================================================
   ПУБЛИЧНЫЙ API
   ============================================================ */
export function initWeatherFX() {
  getCanvas();

  /* Ресайз */
  resizeHandler = () => {
    if (running) resizeCanvas();
  };
  window.addEventListener('resize', resizeHandler, { passive: true });

  /* Реагируем на смену погоды */
  const applyWeather = (weather) => {
    const isRain = weather === 'rain';
    const wallpaper = qs('#wallpaper') || qs('.wallpaper');
    if (wallpaper) {
      wallpaper.classList.toggle('rain', isRain);
    }
    if (isRain) {
      start();
    } else {
      stop();
    }
  };

  applyWeather(SystemState.weather);

  SystemState.on('weather', (w) => applyWeather(w));

  /* Параллакс */
  initParallax();

  return {
    start,
    stop,
    resize: resizeCanvas,
    applyWeather,
    destroy() {
      stop();
      if (parallaxOff) parallaxOff();
      if (resizeHandler) window.removeEventListener('resize', resizeHandler);
    }
  };
}

export default { initWeatherFX };
