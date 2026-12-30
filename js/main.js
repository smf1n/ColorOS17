/* ============================================================
   ColorOS 17 · Main
   Точка входа. Инициализирует все модули в правильном порядке.
   ============================================================ */

import SystemState from './core/state.js';
import { initStorage } from './core/storage.js';
import { startClock } from './core/clock.js';
import { registerIconRenderer } from './core/renderer.js';
import { icon } from '../assets/icons.js';
import { start as startRAF } from './core/raf.js';

import { initLockScreen } from './shell/lock-screen.js';
import { initHomeScreen } from './shell/home-screen.js';
import { initFluidCloud } from './shell/fluid-cloud.js';
import { initWeatherFX } from './shell/weather-fx.js';

import { initShadeController, openCC, closeCC } from './control-center/shade.js';
import { initTiles } from './control-center/tiles.js';
import { initSliders } from './control-center/sliders.js';
import { initMedia } from './control-center/media.js';
import { initNotifications } from './control-center/notifications.js';
import { initPopups } from './control-center/popups.js';
import { initPowerMenu } from './control-center/power-menu.js';
import { initEditStudio } from './control-center/edit-studio.js';

/* ---------- Apps ---------- */
import './apps/registry.js';
import './apps/settings.js';
import './apps/camera.js';
import './apps/calculator.js';
import './apps/clock.js';
import './apps/phone.js';
import './apps/manager.js';
import './apps/weather.js';
import './apps/generic.js';

/* ============================================================
   ПЕРЕКЛЮЧЕНИЕ ЭКРАНОВ (Lock / Home / Shade)
   ============================================================ */
function setupScreenSwitcher() {
  window.showScreen = function showScreen(name) {
    const lock = document.getElementById('lockScreen');
    const home = document.getElementById('homeScreen');
    const shade = document.getElementById('shadeScreen');

    if (!lock || !home || !shade) return;

    if (name === 'lock') {
      lock.classList.remove('hidden-above', 'hidden-below');
      home.classList.add('hidden-below');
      shade.classList.add('hidden-below');
    } else if (name === 'home') {
      lock.classList.add('hidden-above');
      home.classList.remove('hidden-above', 'hidden-below');
      shade.classList.add('hidden-below');
    } else if (name === 'shade') {
      lock.classList.add('hidden-above');
      home.classList.add('hidden-below');
      shade.classList.remove('hidden-above', 'hidden-below');
    }

    SystemState.set('screen', name);
  };

  window.openCC = openCC;
  window.closeCC = closeCC;
  window.toggleCC = () => {
    if (SystemState.ccOpen) closeCC();
    else openCC('controls');
  };
}

/* ============================================================
   ГЛОБАЛЬНЫЕ ОБРАБОТЧИКИ
   ============================================================ */
function setupGlobalHandlers() {
  /* Клик по статус-бару — открыть шторку */
  document.addEventListener('pointerup', (e) => {
    const statusBar = e.target.closest('.home-status-bar, .lock-top-bar');
    if (!statusBar) return;
    if (SystemState.appOpen) return;
    if (SystemState.ccOpen) return;

    const rect = statusBar.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const isRight = clickX > rect.width / 2;

    if (SystemState.ccLayout === 'split') {
      openCC(isRight ? 'controls' : 'notifs');
    } else {
      openCC('controls');
    }
  });

  /* Escape — универсальное закрытие верхнего уровня */
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;

    const popup = document.getElementById('ccPopup');
    const power = document.getElementById('ccPower');
    const modal = document.getElementById('appModal');
    const folder = document.getElementById('folderModal');

    if (popup && popup.classList.contains('open')) {
      popup.classList.remove('open');
      return;
    }
    if (power && power.classList.contains('open')) {
      power.classList.remove('open');
      return;
    }
    if (folder && folder.classList.contains('open')) {
      folder.classList.remove('open');
      return;
    }
    if (modal && modal.classList.contains('open')) {
      modal.classList.remove('open');
      return;
    }
    if (SystemState.ccOpen) {
      closeCC();
      return;
    }
  });

  /* Alt+C — открыть шторку (отладка на десктопе) */
  document.addEventListener('keydown', (e) => {
    if (e.altKey && e.code === 'KeyC') {
      if (SystemState.ccOpen) closeCC();
      else openCC('controls');
    }
  });
}

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ ВСЕГО
   ============================================================ */
function bootstrap() {
  /* 1. Иконки */
  registerIconRenderer(icon);

  /* 2. Storage — загрузить состояние из localStorage */
  initStorage();

  /* 3. Часы */
  startClock();

  /* 4. rAF-цикл */
  startRAF();

  /* 5. Экраны оболочки */
  initLockScreen();
  initHomeScreen();

  /* 6. Fluid Cloud + погодные эффекты */
  initFluidCloud();
  initWeatherFX();

  /* 7. Шторка — контроллер */
  initShadeController();

  /* 8. Подсистемы шторки */
  initTiles();
  initSliders();
  initMedia();
  initNotifications();
  initPopups();
  initPowerMenu();
  initEditStudio();

  /* 9. Переключатель экранов */
  setupScreenSwitcher();

  /* 10. Глобальные обработчики */
  setupGlobalHandlers();

  /* 11. Стартовый экран */
  window.showScreen('lock');

  /* 12. Экспорт для отладки */
  window.CC = {
    open: openCC,
    close: closeCC,
    toggle: () => (SystemState.ccOpen ? closeCC() : openCC('controls')),
    state: SystemState
  };

  console.log(
    '%c ColorOS 17 · Find X9 Ultra ',
    'background: #1E6BFF; color: #fff; padding: 4px 8px; border-radius: 4px; font-weight: bold;',
    '\nПрототип загружен.'
  );
}

/* ============================================================
   СТАРТ
   ============================================================ */
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
