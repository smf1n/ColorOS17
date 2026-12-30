/* ============================================================
   ColorOS 17 · Core · SystemState
   Единое глобальное состояние системы.
   Все иконки — идентификаторы из assets/icons.js
   ============================================================ */

const DEFAULT_STATE = {
  /* ---------- Theme ---------- */
  theme: 'dark',
  darkMode: true,

  /* ---------- Accent ---------- */
  accentColor: '#1E6BFF',
  accentPresets: [
    '#1E6BFF',
    '#00B87C',
    '#FF6B00',
    '#8A4FFF',
    '#FF2E63'
  ],

  /* ---------- Screen ---------- */
  screen: 'lock',

  /* ---------- Wallpaper / Weather ---------- */
  weather: 'sunny',
  wallpaperId: 'mountains',

  /* ---------- Connectivity ---------- */
  wifiOn: true,
  activeWifi: 'Home_5G_Ultra',
  wifiNetworks: [
    { ssid: 'Home_5G_Ultra',  status: 'Подключено',    icon: 'wifi',      secured: true  },
    { ssid: 'OPPO_Guest',     status: 'Защищено',      icon: 'lock',      secured: true  },
    { ssid: 'Cafe_Free_WiFi', status: 'Открытая сеть', icon: 'wifi',      secured: false }
  ],

  mobileOn: true,
  carrier: 'MegaFon 5G',
  carriers: [
    { name: 'MegaFon 5G', status: 'Активно',   icon: 'signal' },
    { name: 'МТС 4G',     status: 'Доступно',  icon: 'signal' },
    { name: 'Beeline 4G', status: 'Доступно',  icon: 'signal' }
  ],

  bluetoothOn: false,
  bluetoothDevices: [
    { name: 'OPPO Enco X3', status: '90%',       connected: true,  icon: 'headphones' },
    { name: 'OPPO Watch X', status: 'Отключено', connected: false, icon: 'watch'      },
    { name: 'Car Audio',    status: 'Отключено', connected: false, icon: 'car'        }
  ],

  /* ---------- Quick toggles ---------- */
  flashOn: false,
  airplaneOn: false,
  rotateOn: true,
  ecoOn: false,
  dndOn: false,
  hotspotOn: false,
  nfcOn: false,
  geoOn: false,
  recordingOn: false,

  /* ---------- Media / Fluid Cloud ---------- */
  playing: true,
  trackIndex: 0,
  progress: 42,
  volume: 0.48,
  brightness: 0.72,
  tracks: [
    { title: 'Midnight City',   artist: 'M83',       icon: 'music', bg: 'linear-gradient(135deg,#ff6b6b,#8a4fff,#4ecdc4)' },
    { title: 'Blinding Lights', artist: 'The Weeknd', icon: 'music', bg: 'linear-gradient(135deg,#ff2e63,#8a4fff,#1E6BFF)' },
    { title: 'Levitating',      artist: 'Dua Lipa',   icon: 'music', bg: 'linear-gradient(135deg,#ff9500,#ff2e63,#8a4fff)' },
    { title: 'Starboy',         artist: 'The Weeknd', icon: 'music', bg: 'linear-gradient(135deg,#1E6BFF,#8a4fff,#ff2e63)' }
  ],

  /* ---------- Fluid Cloud ---------- */
  islandOpen: false,
  islandAlert: null,

  /* ---------- Control Center ---------- */
  ccOpen: false,
  ccMode: 'controls',
  ccLayout: 'split',
  ccTileShape: 'circle',
  ccTileLabels: true,
  ccPageIndex: 0,
  ccEditMode: false,
  ccTilesLayout: null,
  ccTrayTiles: null,

  /* ---------- Lock Screen ---------- */
  lockClockScale: 1,
  lockUnlocked: false,

  /* ---------- Apps ---------- */
  appOpen: null,
  appRegistry: null,

  /* ---------- Notifications ---------- */
  notifications: [],

  /* ---------- System ---------- */
  battery: 86,
  batteryCharging: false,
  deviceName: 'OPPO Find X9 Ultra',
  systemVersion: 'ColorOS 17',
  androidVersion: 'Android 17',
  cpu: 'Snapdragon 8 Elite Gen 2',
  ram: '16 + 12 ГБ',
  storage: '512 ГБ',
  score: 94,
  memoryCleanable: '2.4 ГБ',

  /* ---------- Debug ---------- */
  debug: false
};

/* ============================================================
   Deep clone
   ============================================================ */
function deepClone(obj) {
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(deepClone);
  const out = {};
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      out[key] = deepClone(obj[key]);
    }
  }
  return out;
}

/* ============================================================
   SystemState — singleton
   ============================================================ */
class SystemStateClass {
  constructor() {
    Object.assign(this, deepClone(DEFAULT_STATE));
    this._listeners = new Map();
  }

  on(key, fn) {
    if (!this._listeners.has(key)) this._listeners.set(key, new Set());
    this._listeners.get(key).add(fn);
    return () => {
      const set = this._listeners.get(key);
      if (set) set.delete(fn);
    };
  }

  _emit(key, value) {
    const set = this._listeners.get(key);
    if (set) set.forEach(fn => {
      try { fn(value, key); } catch (e) { console.error('[SystemState]', e); }
    });
    const all = this._listeners.get('*');
    if (all) all.forEach(fn => {
      try { fn(key, value); } catch (e) { console.error('[SystemState]', e); }
    });
  }

  set(key, value) {
    if (this[key] === value) return value;
    this[key] = value;
    this._emit(key, value);
    return value;
  }

  patch(obj) {
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        this.set(key, obj[key]);
      }
    }
  }

  toggle(key) {
    return this.set(key, !this[key]);
  }

  setAccent(color) {
    this.set('accentColor', color);
    this._applyAccent();
  }

  _applyAccent() {
    if (typeof document === 'undefined') return;
    const hex = this.accentColor;
    const rgb = hexToRgb(hex);
    document.documentElement.style.setProperty('--accent', hex);
    document.documentElement.style.setProperty('--cc-accent', hex);
    if (rgb) {
      document.documentElement.style.setProperty('--accent-rgb', `${rgb.r}, ${rgb.g}, ${rgb.b}`);
      document.documentElement.style.setProperty('--accent-glow', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.35)`);
    }
  }

  setTheme(theme) {
    this.theme = theme;
    this.darkMode = theme === 'dark';
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('dark', this.darkMode);
      document.body.classList.toggle('light', !this.darkMode);
    }
    this._emit('theme', theme);
  }

  toggleTheme() {
    this.setTheme(this.theme === 'dark' ? 'light' : 'dark');
  }

  currentTrack() {
    return this.tracks[this.trackIndex] || this.tracks[0];
  }

  nextTrack() {
    this.set('trackIndex', (this.trackIndex + 1) % this.tracks.length);
    this.set('progress', 0);
    return this.currentTrack();
  }

  prevTrack() {
    this.set('trackIndex', (this.trackIndex - 1 + this.tracks.length) % this.tracks.length);
    this.set('progress', 0);
    return this.currentTrack();
  }

  addNotification(notif) {
    const id = notif.id || 'n' + Date.now() + Math.random().toString(36).slice(2, 6);
    const entry = { id, timestamp: Date.now(), ...notif };
    this.set('notifications', [entry, ...this.notifications]);
    return entry;
  }

  removeNotification(id) {
    this.set('notifications', this.notifications.filter(n => n.id !== id));
  }

  clearNotifications() {
    this.set('notifications', []);
  }

  reset() {
    const defaults = deepClone(DEFAULT_STATE);
    for (const key in defaults) {
      this.set(key, defaults[key]);
    }
    this._applyAccent();
    this.setTheme(defaults.theme);
  }

  export() {
    const out = {};
    for (const key in this) {
      if (key.startsWith('_')) continue;
      if (typeof this[key] === 'function') continue;
      out[key] = this[key];
    }
    return out;
  }

  import(obj) {
    if (!obj || typeof obj !== 'object') return;
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(this, key) && !key.startsWith('_')) {
        this[key] = obj[key];
      }
    }
    this._emit('*', obj);
  }
}

/* ============================================================
   Helper: hex → rgb
   ============================================================ */
function hexToRgb(hex) {
  if (typeof hex !== 'string') return null;
  let h = hex.replace('#', '').trim();
  if (h.length === 3) {
    h = h.split('').map(c => c + c).join('');
  }
  if (h.length !== 6) return null;
  const n = parseInt(h, 16);
  if (isNaN(n)) return null;
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255
  };
}

/* ============================================================
   Singleton
   ============================================================ */
export const SystemState = new SystemStateClass();

if (typeof document !== 'undefined') {
  SystemState.setTheme(SystemState.theme);
  SystemState._applyAccent();
}

if (typeof window !== 'undefined') {
  window.SystemState = SystemState;
}

export default SystemState;
