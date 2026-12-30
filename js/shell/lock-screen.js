/* ============================================================
   ColorOS 17 · Shell · Lock Screen
   Локскрин: часы, погода, шорткаты, свайп вверх для разблокировки.
   ============================================================ */

import SystemState from '../core/state.js';
import { attachSwipe, attachLongPress } from '../core/gestures.js';
import { qs, qsa, h, setIcon, addClass, removeClass } from '../core/renderer.js';
import { icon } from '../../assets/icons.js';

/* ============================================================
   DOM-билд
   ============================================================ */
function buildLockScreen() {
  const root = qs('#lockScreen');
  if (!root) return;

  root.innerHTML = `
    <div class="lock-top-bar">
      <span class="status-left" data-clock="hm">09:41</span>
      <div class="status-right">
        ${icon('signal', { size: 16 })}
        ${icon('wifi', { size: 16 })}
        ${icon('battery', { size: 18 })}
      </div>
    </div>

    <div class="lock-clock">
      <div class="lock-clock-time" data-clock="hm">09:41</div>
      <div class="lock-clock-date" data-date="full">Понедельник, 30 декабря</div>
    </div>

    <div class="lock-weather-widget" id="lockWeatherWidget">
      <div class="w-icon" id="lockWeatherIcon">${icon('sunny', { size: 26 })}</div>
      <div class="w-info">
        <div class="w-temp" id="lockWeatherTemp">+18°</div>
        <div class="w-desc" id="lockWeatherDesc">Ясно · Санкт-Петербург</div>
      </div>
    </div>

    <div class="lock-bottom">
      <button class="lock-shortcut" id="lockFlash" aria-label="Фонарик">
        ${icon('flash', { size: 24 })}
      </button>
      <div class="lock-hint">Свайп вверх</div>
      <button class="lock-shortcut" id="lockCamera" aria-label="Камера">
        ${icon('camera', { size: 24 })}
      </button>
    </div>

    <div class="lock-swipe-zone" id="lockSwipeZone"></div>
  `;

  bindShortcuts();
  bindSwipe();
  updateWeather();
  updateFlashlight();
}

/* ============================================================
   Погода
   ============================================================ */
function updateWeather() {
  const isRain = SystemState.weather === 'rain';
  const iconEl = qs('#lockWeatherIcon');
  const tempEl = qs('#lockWeatherTemp');
  const descEl = qs('#lockWeatherDesc');

  if (iconEl) {
    iconEl.innerHTML = icon(isRain ? 'rain' : 'sunny', { size: 26 });
  }
  if (tempEl) tempEl.textContent = isRain ? '+14°' : '+18°';
  if (descEl) {
    descEl.textContent = isRain
      ? 'Дождь · Санкт-Петербург'
      : 'Ясно · Санкт-Петербург';
  }
}

/* ============================================================
   Фонарик
   ============================================================ */
function updateFlashlight() {
  const flashBtn = qs('#lockFlash');
  if (!flashBtn) return;
  flashBtn.classList.toggle('active', !!SystemState.flashOn);

  /* Луч сверху */
  const beam = qs('#flashlightBeam');
  if (beam) {
    beam.classList.toggle('on', !!SystemState.flashOn);
  }
}

/* ============================================================
   Шорткаты
   ============================================================ */
function bindShortcuts() {
  const flashBtn = qs('#lockFlash');
  const cameraBtn = qs('#lockCamera');

  if (flashBtn) {
    /* Тап — переключить фонарик */
    flashBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    flashBtn.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      SystemState.toggle('flashOn');
      updateFlashlight();
    });
    /* Long press — быстрый доступ, но в демке не требуется */
    attachLongPress(flashBtn, {
      duration: 500,
      onLongPress: () => {
        SystemState.set('flashOn', true);
        updateFlashlight();
      }
    });
  }

  if (cameraBtn) {
    cameraBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    cameraBtn.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      /* Открыть приложение Камера */
      if (window.AppRegistry && AppRegistry.camera && AppRegistry.camera.open) {
        AppRegistry.camera.open();
      } else {
        openCameraFallback();
      }
    });
  }
}

function openCameraFallback() {
  /* Простая вспышка, если AppRegistry не готов */
  const flash = qs('#screenFlash');
  if (flash) {
    flash.classList.add('on');
    setTimeout(() => flash.classList.remove('on'), 150);
  }
}

/* ============================================================
   Свайп вверх — разблокировка
   ============================================================ */
function bindSwipe() {
  const root = qs('#lockScreen');
  if (!root) return;

  let dragOffset = 0;
  const clockEl = qs('.lock-clock');
  const topBar = qs('.lock-top-bar');

  const detach = attachSwipe(root, {
    axis: 'y',
    threshold: 60,
    onStart(x, y) {
      dragOffset = 0;
    },
    onMove(x, y, dx, dy) {
      /* Свайп вверх — dy < 0 */
      if (dy < 0) {
        dragOffset = dy;
        const scale = Math.max(0.82, 1 + dy / 900);
        const opacity = Math.max(0.3, 1 + dy / 500);

        if (clockEl) {
          clockEl.style.transform = `translate3d(0, ${dy * 0.6}px, 0) scale(${scale})`;
          clockEl.style.opacity = opacity;
        }
        if (topBar) {
          topBar.style.opacity = Math.max(0, 1 + dy / 300);
        }
      }
    },
    onEnd(dx, dy, velocity) {
      /* Успешная разблокировка */
      const swipeUp = dy < -60 || velocity.y < -400;
      if (swipeUp) {
        unlockScreen();
      } else {
        resetLockVisuals();
      }
      dragOffset = 0;
    },
    onCancel() {
      resetLockVisuals();
    }
  });

  /* Клик по зоне свайпа — тоже разблокировка */
  const swipeZone = qs('#lockSwipeZone');
  if (swipeZone) {
    swipeZone.addEventListener('click', (e) => {
      e.stopPropagation();
      unlockScreen();
    });
  }

  /* Возврат к исходным стилям */
  function resetLockVisuals() {
    if (clockEl) {
      clockEl.style.transition = 'transform 320ms cubic-bezier(.22,1,.36,1), opacity 320ms';
      clockEl.style.transform = '';
      clockEl.style.opacity = '';
      setTimeout(() => {
        clockEl.style.transition = '';
      }, 340);
    }
    if (topBar) {
      topBar.style.transition = 'opacity 320ms';
      topBar.style.opacity = '';
      setTimeout(() => {
        topBar.style.transition = '';
      }, 340);
    }
  }

  /* Разблокировка */
  function unlockScreen() {
    SystemState.set('lockUnlocked', true);

    if (clockEl) {
      clockEl.style.transition = 'transform 420ms cubic-bezier(.22,1,.36,1), opacity 420ms';
      clockEl.style.transform = 'translate3d(0, -180px, 0) scale(0.78)';
      clockEl.style.opacity = '0';
    }
    if (topBar) {
      topBar.style.transition = 'opacity 300ms';
      topBar.style.opacity = '0';
    }

    /* Смена экрана через основной переход */
    if (typeof window.showScreen === 'function') {
      window.showScreen('home');
    } else {
      /* Fallback: ручной переключатель */
      const lock = qs('#lockScreen');
      const home = qs('#homeScreen');
      if (lock) lock.classList.add('hidden-above');
      if (home) home.classList.remove('hidden-below');
    }
  }

  return detach;
}

/* ============================================================
   Публичный API
   ============================================================ */
export function initLockScreen() {
  buildLockScreen();

  /* Обновление погоды при её смене */
  SystemState.on('weather', () => {
    updateWeather();
  });

  /* Обновление фонарика при смене состояния */
  SystemState.on('flashOn', () => {
    updateFlashlight();
  });

  /* При блокировке — сбросить визуал */
  SystemState.on('screen', (value) => {
    if (value === 'lock') {
      const root = qs('#lockScreen');
      if (root) {
        const clockEl = qs('.lock-clock');
        const topBar = qs('.lock-top-bar');
        if (clockEl) {
          clockEl.style.transition = '';
          clockEl.style.transform = '';
          clockEl.style.opacity = '';
        }
        if (topBar) {
          topBar.style.transition = '';
          topBar.style.opacity = '';
        }
      }
    }
  });

  return {
    build: buildLockScreen,
    updateWeather,
    updateFlashlight
  };
}

export default { initLockScreen };/* ============================================================
   ColorOS 17 · Shell · Lock Screen
   Локскрин: часы, погода, шорткаты, свайп вверх для разблокировки.
   ============================================================ */

import SystemState from '../core/state.js';
import { attachSwipe, attachLongPress } from '../core/gestures.js';
import { qs, qsa, h, setIcon, addClass, removeClass } from '../core/renderer.js';
import { icon } from '../../assets/icons.js';

/* ============================================================
   DOM-билд
   ============================================================ */
function buildLockScreen() {
  const root = qs('#lockScreen');
  if (!root) return;

  root.innerHTML = `
    <div class="lock-top-bar">
      <span class="status-left" data-clock="hm">09:41</span>
      <div class="status-right">
        ${icon('signal', { size: 16 })}
        ${icon('wifi', { size: 16 })}
        ${icon('battery', { size: 18 })}
      </div>
    </div>

    <div class="lock-clock">
      <div class="lock-clock-time" data-clock="hm">09:41</div>
      <div class="lock-clock-date" data-date="full">Понедельник, 30 декабря</div>
    </div>

    <div class="lock-weather-widget" id="lockWeatherWidget">
      <div class="w-icon" id="lockWeatherIcon">${icon('sunny', { size: 26 })}</div>
      <div class="w-info">
        <div class="w-temp" id="lockWeatherTemp">+18°</div>
        <div class="w-desc" id="lockWeatherDesc">Ясно · Санкт-Петербург</div>
      </div>
    </div>

    <div class="lock-bottom">
      <button class="lock-shortcut" id="lockFlash" aria-label="Фонарик">
        ${icon('flash', { size: 24 })}
      </button>
      <div class="lock-hint">Свайп вверх</div>
      <button class="lock-shortcut" id="lockCamera" aria-label="Камера">
        ${icon('camera', { size: 24 })}
      </button>
    </div>

    <div class="lock-swipe-zone" id="lockSwipeZone"></div>
  `;

  bindShortcuts();
  bindSwipe();
  updateWeather();
  updateFlashlight();
}

/* ============================================================
   Погода
   ============================================================ */
function updateWeather() {
  const isRain = SystemState.weather === 'rain';
  const iconEl = qs('#lockWeatherIcon');
  const tempEl = qs('#lockWeatherTemp');
  const descEl = qs('#lockWeatherDesc');

  if (iconEl) {
    iconEl.innerHTML = icon(isRain ? 'rain' : 'sunny', { size: 26 });
  }
  if (tempEl) tempEl.textContent = isRain ? '+14°' : '+18°';
  if (descEl) {
    descEl.textContent = isRain
      ? 'Дождь · Санкт-Петербург'
      : 'Ясно · Санкт-Петербург';
  }
}

/* ============================================================
   Фонарик
   ============================================================ */
function updateFlashlight() {
  const flashBtn = qs('#lockFlash');
  if (!flashBtn) return;
  flashBtn.classList.toggle('active', !!SystemState.flashOn);

  /* Луч сверху */
  const beam = qs('#flashlightBeam');
  if (beam) {
    beam.classList.toggle('on', !!SystemState.flashOn);
  }
}

/* ============================================================
   Шорткаты
   ============================================================ */
function bindShortcuts() {
  const flashBtn = qs('#lockFlash');
  const cameraBtn = qs('#lockCamera');

  if (flashBtn) {
    /* Тап — переключить фонарик */
    flashBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    flashBtn.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      SystemState.toggle('flashOn');
      updateFlashlight();
    });
    /* Long press — быстрый доступ, но в демке не требуется */
    attachLongPress(flashBtn, {
      duration: 500,
      onLongPress: () => {
        SystemState.set('flashOn', true);
        updateFlashlight();
      }
    });
  }

  if (cameraBtn) {
    cameraBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    cameraBtn.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      /* Открыть приложение Камера */
      if (window.AppRegistry && AppRegistry.camera && AppRegistry.camera.open) {
        AppRegistry.camera.open();
      } else {
        openCameraFallback();
      }
    });
  }
}

function openCameraFallback() {
  /* Простая вспышка, если AppRegistry не готов */
  const flash = qs('#screenFlash');
  if (flash) {
    flash.classList.add('on');
    setTimeout(() => flash.classList.remove('on'), 150);
  }
}

/* ============================================================
   Свайп вверх — разблокировка
   ============================================================ */
function bindSwipe() {
  const root = qs('#lockScreen');
  if (!root) return;

  let dragOffset = 0;
  const clockEl = qs('.lock-clock');
  const topBar = qs('.lock-top-bar');

  const detach = attachSwipe(root, {
    axis: 'y',
    threshold: 60,
    onStart(x, y) {
      dragOffset = 0;
    },
    onMove(x, y, dx, dy) {
      /* Свайп вверх — dy < 0 */
      if (dy < 0) {
        dragOffset = dy;
        const scale = Math.max(0.82, 1 + dy / 900);
        const opacity = Math.max(0.3, 1 + dy / 500);

        if (clockEl) {
          clockEl.style.transform = `translate3d(0, ${dy * 0.6}px, 0) scale(${scale})`;
          clockEl.style.opacity = opacity;
        }
        if (topBar) {
          topBar.style.opacity = Math.max(0, 1 + dy / 300);
        }
      }
    },
    onEnd(dx, dy, velocity) {
      /* Успешная разблокировка */
      const swipeUp = dy < -60 || velocity.y < -400;
      if (swipeUp) {
        unlockScreen();
      } else {
        resetLockVisuals();
      }
      dragOffset = 0;
    },
    onCancel() {
      resetLockVisuals();
    }
  });

  /* Клик по зоне свайпа — тоже разблокировка */
  const swipeZone = qs('#lockSwipeZone');
  if (swipeZone) {
    swipeZone.addEventListener('click', (e) => {
      e.stopPropagation();
      unlockScreen();
    });
  }

  /* Возврат к исходным стилям */
  function resetLockVisuals() {
    if (clockEl) {
      clockEl.style.transition = 'transform 320ms cubic-bezier(.22,1,.36,1), opacity 320ms';
      clockEl.style.transform = '';
      clockEl.style.opacity = '';
      setTimeout(() => {
        clockEl.style.transition = '';
      }, 340);
    }
    if (topBar) {
      topBar.style.transition = 'opacity 320ms';
      topBar.style.opacity = '';
      setTimeout(() => {
        topBar.style.transition = '';
      }, 340);
    }
  }

  /* Разблокировка */
  function unlockScreen() {
    SystemState.set('lockUnlocked', true);

    if (clockEl) {
      clockEl.style.transition = 'transform 420ms cubic-bezier(.22,1,.36,1), opacity 420ms';
      clockEl.style.transform = 'translate3d(0, -180px, 0) scale(0.78)';
      clockEl.style.opacity = '0';
    }
    if (topBar) {
      topBar.style.transition = 'opacity 300ms';
      topBar.style.opacity = '0';
    }

    /* Смена экрана через основной переход */
    if (typeof window.showScreen === 'function') {
      window.showScreen('home');
    } else {
      /* Fallback: ручной переключатель */
      const lock = qs('#lockScreen');
      const home = qs('#homeScreen');
      if (lock) lock.classList.add('hidden-above');
      if (home) home.classList.remove('hidden-below');
    }
  }

  return detach;
}

/* ============================================================
   Публичный API
   ============================================================ */
export function initLockScreen() {
  buildLockScreen();

  /* Обновление погоды при её смене */
  SystemState.on('weather', () => {
    updateWeather();
  });

  /* Обновление фонарика при смене состояния */
  SystemState.on('flashOn', () => {
    updateFlashlight();
  });

  /* При блокировке — сбросить визуал */
  SystemState.on('screen', (value) => {
    if (value === 'lock') {
      const root = qs('#lockScreen');
      if (root) {
        const clockEl = qs('.lock-clock');
        const topBar = qs('.lock-top-bar');
        if (clockEl) {
          clockEl.style.transition = '';
          clockEl.style.transform = '';
          clockEl.style.opacity = '';
        }
        if (topBar) {
          topBar.style.transition = '';
          topBar.style.opacity = '';
        }
      }
    }
  });

  return {
    build: buildLockScreen,
    updateWeather,
    updateFlashlight
  };
}

export default { initLockScreen };
