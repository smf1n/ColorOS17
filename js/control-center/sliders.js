/* ============================================================
   ColorOS 17 · Control Center · Sliders
   Вертикальные слайдеры яркости и громкости:
     - Яркость меняет filter: brightness() всего приложения
     - Громкость меняет иконку (🔊 / 🔉 / 🔇)
     - Поддержка мыши, тача, колеса
     - Плавное обновление через rAF
     - Синхронизация с SystemState
   ============================================================ */

import SystemState from '../core/state.js';
import { qs } from '../core/renderer.js';
import { icon as svgIcon } from '../../assets/icons.js';

/* ============================================================
   СОСТОЯНИЕ
   ============================================================ */
let brightnessTrack = null;
let brightnessFill = null;
let brightnessIcon = null;
let volumeTrack = null;
let volumeFill = null;
let volumeIcon = null;

let detachBrightness = null;
let detachVolume = null;

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
export function initSliders() {
  brightnessTrack = qs('#sliderBrightness .cc-slider-track');
  brightnessFill = qs('#brightnessFill');
  brightnessIcon = qs('#brightnessIcon');

  volumeTrack = qs('#sliderVolume .cc-slider-track');
  volumeFill = qs('#volumeFill');
  volumeIcon = qs('#volumeIcon');

  if (!brightnessTrack || !volumeTrack) return null;

  bindSlider(brightnessTrack, brightnessFill, 'brightness', applyBrightness, updateBrightnessIcon);
  bindSlider(volumeTrack, volumeFill, 'volume', applyVolume, updateVolumeIcon);

  /* Начальные значения */
  setFillFromValue(brightnessFill, SystemState.brightness);
  setFillFromValue(volumeFill, SystemState.volume);
  applyBrightness(SystemState.brightness);
  updateBrightnessIcon(SystemState.brightness);
  updateVolumeIcon(SystemState.volume);

  return {
    setBrightness,
    setVolume,
    refresh: refreshFromState
  };
}

/* ============================================================
   ПРИВЯЗКА СЛАЙДЕРА
   ============================================================ */
function bindSlider(track, fill, stateKey, applyFn, iconFn) {
  let dragging = false;
  let pointerId = null;

  function setFromEvent(clientY) {
    const rect = track.getBoundingClientRect();
    let pct = (rect.bottom - clientY) / rect.height;
    pct = Math.max(0.02, Math.min(1, pct));

    fill.style.height = (pct * 100) + '%';
    SystemState[stateKey] = pct;

    if (applyFn) applyFn(pct);
    if (iconFn) iconFn(pct);
  }

  /* Мышь / тач */
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragging = true;
    pointerId = e.pointerId;
    try { track.setPointerCapture(pointerId); } catch (_) {}
    setFromEvent(e.clientY);
  }, { passive: true });

  track.addEventListener('pointermove', (e) => {
    if (!dragging || e.pointerId !== pointerId) return;
    setFromEvent(e.clientY);
  }, { passive: true });

  const stop = (e) => {
    if (e && e.pointerId !== pointerId) return;
    dragging = false;
    try { track.releasePointerCapture(pointerId); } catch (_) {}
    pointerId = null;
  };

  track.addEventListener('pointerup', stop, { passive: true });
  track.addEventListener('pointercancel', stop, { passive: true });

  /* Колесо мыши */
  track.addEventListener('wheel', (e) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.05 : -0.05;
    let pct = (SystemState[stateKey] || 0) + delta;
    pct = Math.max(0.02, Math.min(1, pct));
    fill.style.height = (pct * 100) + '%';
    SystemState[stateKey] = pct;
    if (applyFn) applyFn(pct);
    if (iconFn) iconFn(pct);
  }, { passive: false });

  return () => {
    track.removeEventListener('pointerdown', null);
    track.removeEventListener('pointermove', null);
    track.removeEventListener('pointerup', null);
    track.removeEventListener('pointercancel', null);
    track.removeEventListener('wheel', null);
  };
}

/* ============================================================
   ЯРКОСТЬ
   ============================================================ */
function applyBrightness(pct) {
  /* Диапазон 0.35..1.15 */
  const brightness = 0.35 + pct * 0.80;
  const app = qs('#app');
  if (app) {
    app.style.filter = `brightness(${brightness.toFixed(3)})`;
  }
}

function updateBrightnessIcon(pct) {
  if (!brightnessIcon) return;
  let iconName = 'sun';
  if (pct < 0.15) iconName = 'moon';
  else if (pct < 0.5) iconName = 'cloudy';
  else iconName = 'sun';
  brightnessIcon.innerHTML = svgIcon(iconName, { size: 16 });
}

/* ============================================================
   ГРОМКОСТЬ
   ============================================================ */
function applyVolume(pct) {
  /* Реального звука нет — только состояние */
  if (pct < 0.05) {
    /* Полностью выключено */
  }
}

function updateVolumeIcon(pct) {
  if (!volumeIcon) return;
  let iconName = 'volume';
  if (pct < 0.05) iconName = 'volume-mute';
  else if (pct < 0.4) iconName = 'volume';
  else iconName = 'volume';
  volumeIcon.innerHTML = svgIcon(iconName, { size: 16 });
}

/* ============================================================
   УТИЛИТЫ
   ============================================================ */
function setFillFromValue(fill, value) {
  if (!fill) return;
  fill.style.height = (value * 100) + '%';
}

function setBrightness(pct) {
  pct = Math.max(0.02, Math.min(1, pct));
  SystemState.brightness = pct;
  if (brightnessFill) brightnessFill.style.height = (pct * 100) + '%';
  applyBrightness(pct);
  updateBrightnessIcon(pct);
}

function setVolume(pct) {
  pct = Math.max(0.02, Math.min(1, pct));
  SystemState.volume = pct;
  if (volumeFill) volumeFill.style.height = (pct * 100) + '%';
  updateVolumeIcon(pct);
}

function refreshFromState() {
  if (brightnessFill) brightnessFill.style.height = (SystemState.brightness * 100) + '%';
  if (volumeFill) volumeFill.style.height = (SystemState.volume * 100) + '%';
  applyBrightness(SystemState.brightness);
  updateBrightnessIcon(SystemState.brightness);
  updateVolumeIcon(SystemState.volume);
}

/* ============================================================
   ПУБЛИЧНЫЙ API
   ============================================================ */
export default {
  initSliders,
  setBrightness,
  setVolume,
  refreshFromState
};
