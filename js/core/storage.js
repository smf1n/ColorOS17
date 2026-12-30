/* ============================================================
   ColorOS 17 · Core · Storage
   Персистентность состояния в localStorage.
   Ключи:
     coloros17:state   — основные настройки (тема, акцент, плитки)
     coloros17:cc      — редактор шторки (layout, tiles, tray)
     coloros17:media   — позиция трека
   ============================================================ */

import SystemState from './state.js';

const PREFIX = 'coloros17:';
const KEYS = {
  state: PREFIX + 'state',
  cc:    PREFIX + 'cc',
  media: PREFIX + 'media'
};

/* ---------- Безопасные обёртки ---------- */
function safeGet(key) {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    console.warn('[Storage] get failed:', e);
    return null;
  }
}

function safeSet(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    console.warn('[Storage] set failed:', e);
    return false;
  }
}

function safeRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch (e) {
    console.warn('[Storage] remove failed:', e);
  }
}

function safeJSON(str) {
  if (!str) return null;
  try {
    return JSON.parse(str);
  } catch (e) {
    console.warn('[Storage] JSON parse failed:', e);
    return null;
  }
}

/* ---------- Что сохраняем ---------- */
const PERSIST_KEYS = [
  'theme',
  'accentColor',
  'weather',
  'wallpaperId',
  'wifiOn',
  'activeWifi',
  'mobileOn',
  'carrier',
  'bluetoothOn',
  'flashOn',
  'airplaneOn',
  'rotateOn',
  'ecoOn',
  'dndOn',
  'hotspotOn',
  'nfcOn',
  'geoOn',
  'recordingOn',
  'playing',
  'trackIndex',
  'progress',
  'volume',
  'brightness',
  'ccLayout',
  'ccTileShape',
  'ccTileLabels',
  'ccTilesLayout',
  'ccTrayTiles',
  'battery',
  'score',
  'memoryCleanable'
];

/* ---------- Сохранить состояние ---------- */
export function saveState() {
  const data = {};
  PERSIST_KEYS.forEach(key => {
    if (SystemState[key] !== undefined) {
      data[key] = SystemState[key];
    }
  });
  safeSet(KEYS.state, JSON.stringify(data));
}

/* ---------- Загрузить состояние ---------- */
export function loadState() {
  const raw = safeGet(KEYS.state);
  const data = safeJSON(raw);
  if (!data) return false;

  const allowed = new Set(PERSIST_KEYS);
  for (const key in data) {
    if (allowed.has(key) && data[key] !== undefined) {
      SystemState[key] = data[key];
    }
  }

  /* Применяем побочные эффекты загрузки */
  if (SystemState.theme) {
    SystemState.setTheme(SystemState.theme);
  }
  SystemState._applyAccent();

  return true;
}

/* ---------- Сброс состояния ---------- */
export function clearState() {
  safeRemove(KEYS.state);
  safeRemove(KEYS.cc);
  safeRemove(KEYS.media);
}

/* ---------- Автосохранение ----------
   Сохраняем с задержкой, чтобы не дёргать localStorage
   на каждое изменение (особенно при drag&drop на 120 Гц). */
let saveTimer = null;
export function saveStateDebounced(delay = 250) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveState();
  }, delay);
}

/* ---------- Подписка на изменения ---------- */
export function bindAutoSave() {
  const SAVE_KEYS = new Set(PERSIST_KEYS);
  SystemState.on('*', (key) => {
    if (SAVE_KEYS.has(key)) {
      saveStateDebounced();
    }
  });
}

/* ============================================================
   Редактор шторки — отдельный слот
   ============================================================ */
export function saveCCConfig(config) {
  safeSet(KEYS.cc, JSON.stringify({
    layout: config.layout,
    tileShape: config.tileShape,
    tileLabels: config.tileLabels,
    tilesLayout: config.tilesLayout,
    trayTiles: config.trayTiles,
    accentColor: config.accentColor
  }));
}

export function loadCCConfig() {
  const raw = safeGet(KEYS.cc);
  return safeJSON(raw);
}

export function clearCCConfig() {
  safeRemove(KEYS.cc);
}

/* ============================================================
   Медиа — позиция трека
   ============================================================ */
export function saveMedia() {
  safeSet(KEYS.media, JSON.stringify({
    trackIndex: SystemState.trackIndex,
    progress: SystemState.progress,
    playing: SystemState.playing
  }));
}

export function loadMedia() {
  const raw = safeGet(KEYS.media);
  const data = safeJSON(raw);
  if (!data) return false;
  if (typeof data.trackIndex === 'number') SystemState.trackIndex = data.trackIndex;
  if (typeof data.progress === 'number') SystemState.progress = data.progress;
  if (typeof data.playing === 'boolean') SystemState.playing = data.playing;
  return true;
}

/* ============================================================
   Экспорт / импорт
   ============================================================ */
export function exportAll() {
  const out = {};
  PERSIST_KEYS.forEach(key => {
    if (SystemState[key] !== undefined) out[key] = SystemState[key];
  });
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    state: out,
    cc: loadCCConfig(),
    media: {
      trackIndex: SystemState.trackIndex,
      progress: SystemState.progress,
      playing: SystemState.playing
    }
  };
}

export function importAll(payload) {
  if (!payload || typeof payload !== 'object') return false;
  if (payload.state) {
    const allowed = new Set(PERSIST_KEYS);
    for (const key in payload.state) {
      if (allowed.has(key)) SystemState[key] = payload.state[key];
    }
  }
  if (payload.cc) saveCCConfig(payload.cc);
  if (payload.media) {
    if (typeof payload.media.trackIndex === 'number') SystemState.trackIndex = payload.media.trackIndex;
    if (typeof payload.media.progress === 'number') SystemState.progress = payload.media.progress;
    if (typeof payload.media.playing === 'boolean') SystemState.playing = payload.media.playing;
  }
  if (SystemState.theme) SystemState.setTheme(SystemState.theme);
  SystemState._applyAccent();
  return true;
}

/* ============================================================
   Инициализация
   ============================================================ */
export function initStorage() {
  loadState();
  loadCCConfig && (() => {
    const cfg = loadCCConfig();
    if (cfg) {
      if (cfg.layout) SystemState.ccLayout = cfg.layout;
      if (cfg.tileShape) SystemState.ccTileShape = cfg.tileShape;
      if (typeof cfg.tileLabels === 'boolean') SystemState.ccTileLabels = cfg.tileLabels;
      if (Array.isArray(cfg.tilesLayout)) SystemState.ccTilesLayout = cfg.tilesLayout;
      if (Array.isArray(cfg.trayTiles)) SystemState.ccTrayTiles = cfg.trayTiles;
      if (cfg.accentColor) {
        SystemState.accentColor = cfg.accentColor;
        SystemState._applyAccent();
      }
    }
  })();
  loadMedia();
  bindAutoSave();
}

export default {
  saveState,
  loadState,
  clearState,
  saveStateDebounced,
  bindAutoSave,
  saveCCConfig,
  loadCCConfig,
  clearCCConfig,
  saveMedia,
  loadMedia,
  exportAll,
  importAll,
  initStorage
};
