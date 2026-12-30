/* ============================================================
   ColorOS 17 · Apps · Phone Manager
   Экран «Диспетчер телефона»:
     - Многослойное стеклянное кольцо с SVG-прогрессом
     - Крупная цифра «94» и подпись «Требуется оптимизация»
     - Кнопка «Оптимизировать» с 2-секундной анимацией сканирования
     - После сканирования: 100, изумрудное кольцо, «Оптимизировано ✓»
     - Сетка 2×2 инструментов:
       * Очистка памяти (2.4 ГБ → 0 Б)
       * Проверка безопасности (Угроз не найдено)
       * Управление приложениями (42 приложения)
       * Защита платежей (Активно)
   ============================================================ */

import SystemState from '../core/state.js';
import { registerApp } from './registry.js';
import { qs, h } from '../core/renderer.js';
import { icon as svgIcon } from '../../assets/icons.js';
import { onFrame, animateNumber } from '../core/raf.js';

/* ============================================================
   СОСТОЯНИЕ
   ============================================================ */
let rootEl = null;
let optimizing = false;
let scanTickerOff = null;
let scoreAnimOff = null;

const state = {
  score: 94,
  targetScore: 100,
  optimized: false,
  memoryCleanable: '2.4 ГБ',
  securityStatus: 'Угроз не найдено',
  appsCount: 42,
  paymentProtected: true,
  scanning: false,
  scanPhase: 0
};

/* ============================================================
   РЕНДЕР
   ============================================================ */
function render() {
  if (!rootEl) return;

  rootEl.innerHTML = `
    <div class="cos-manager-root">
      <div class="cos-manager-scroll" id="managerScroll">

        <h1 class="cos-header">Диспетчер</h1>

        <!-- Кольцо оценки -->
        <div class="cos-mgr-ring-wrap">
          <div class="cos-mgr-ring" id="mgrRing">
            <svg class="cos-mgr-ring-svg" viewBox="0 0 220 220" aria-hidden="true">
              <defs>
                <linearGradient id="ringGradDefault" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#3d8bff"/>
                  <stop offset="100%" stop-color="#8a4fff"/>
                </linearGradient>
                <linearGradient id="ringGradDone" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#00B87C"/>
                  <stop offset="100%" stop-color="#34c759"/>
                </linearGradient>
                <linearGradient id="ringGradScan" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#78b4ff"/>
                  <stop offset="100%" stop-color="#3d8bff"/>
                </linearGradient>
              </defs>

              <!-- Фоновая дорожка -->
              <circle
                class="cos-mgr-ring-track"
                cx="110" cy="110" r="92"
                fill="none"
                stroke="rgba(255,255,255,0.10)"
                stroke-width="12"
              />

              <!-- Прогресс -->
              <circle
                class="cos-mgr-ring-progress"
                id="mgrRingProgress"
                cx="110" cy="110" r="92"
                fill="none"
                stroke="url(#ringGradDefault)"
                stroke-width="12"
                stroke-linecap="round"
                stroke-dasharray="578"
                stroke-dashoffset="578"
                transform="rotate(-90 110 110)"
              />

              <!-- Внешнее свечение -->
              <circle
                class="cos-mgr-ring-glow"
                id="mgrRingGlow"
                cx="110" cy="110" r="92"
                fill="none"
                stroke="url(#ringGradDefault)"
                stroke-width="16"
                stroke-linecap="round"
                stroke-dasharray="578"
                stroke-dashoffset="578"
                opacity="0.35"
                transform="rotate(-90 110 110)"
                filter="blur(6px)"
              />

              <!-- Световая волна сканирования -->
              <circle
                class="cos-mgr-ring-wave"
                id="mgrRingWave"
                cx="110" cy="110" r="92"
                fill="none"
                stroke="rgba(255,255,255,0.9)"
                stroke-width="6"
                stroke-linecap="round"
                stroke-dasharray="80 500"
                opacity="0"
                transform="rotate(-90 110 110)"
              />
            </svg>

            <div class="cos-mgr-ring-content">
              <div class="cos-mgr-score" id="mgrScore">94</div>
              <div class="cos-mgr-label" id="mgrLabel">Требуется оптимизация</div>
            </div>
          </div>

          <button class="cos-mgr-optimize-btn" id="mgrOptimizeBtn">
            <span id="mgrOptimizeText">Оптимизировать</span>
          </button>
        </div>

        <!-- Сетка инструментов 2×2 -->
        <div class="cos-mgr-tools" id="mgrTools">
          ${renderToolCard({
            id: 'memory',
            title: 'Очистка памяти',
            icon: 'broom',
            color: '#ff9500',
            sub: () => state.memoryCleanable
          })}
          ${renderToolCard({
            id: 'security',
            title: 'Проверка безопасности',
            icon: 'shield',
            color: '#007aff',
            sub: () => state.securityStatus
          })}
          ${renderToolCard({
            id: 'apps',
            title: 'Управление приложениями',
            icon: 'apps',
            color: '#34c759',
            sub: () => `${state.appsCount} приложения`
          })}
          ${renderToolCard({
            id: 'payment',
            title: 'Защита платежей',
            icon: 'payment',
            color: '#30b0c7',
            sub: () => state.paymentProtected ? 'Активно' : 'Отключено'
          })}
        </div>

      </div>
    </div>
  `;

  bindOptimizeBtn();
  bindTools();
  setRingProgress(state.score / 100);
  updateScoreDisplay();
}

/* ============================================================
   КАРТОЧКА ИНСТРУМЕНТА
   ============================================================ */
function renderToolCard(tool) {
  return `
    <div class="cos-card cos-mgr-tool" data-tool="${tool.id}">
      <div class="cos-mgr-tool-icon" style="background:${tool.color}">
        ${svgIcon(tool.icon, { size: 22 })}
      </div>
      <div class="cos-mgr-tool-info">
        <div class="cos-mgr-tool-title">${tool.title}</div>
        <div class="cos-mgr-tool-sub" data-tool-sub="${tool.id}">${tool.sub()}</div>
      </div>
    </div>
  `;
}

/* ============================================================
   КОЛЬЦО — УСТАНОВКА ПРОГРЕССА
   ============================================================ */
function setRingProgress(pct) {
  if (!rootEl) return;
  const len = 578; /* 2 * PI * 92 ≈ 578 */
  const dashoffset = len * (1 - pct);

  const progress = qs('#mgrRingProgress', rootEl);
  const glow = qs('#mgrRingGlow', rootEl);

  if (progress) progress.setAttribute('stroke-dashoffset', dashoffset);
  if (glow) glow.setAttribute('stroke-dashoffset', dashoffset);
}

/* ============================================================
   ДИСПЛЕЙ ОЦЕНКИ
   ============================================================ */
function updateScoreDisplay() {
  if (!rootEl) return;
  const scoreEl = qs('#mgrScore', rootEl);
  const labelEl = qs('#mgrLabel', rootEl);
  const ringEl = qs('#mgrRing', rootEl);

  if (scoreEl) scoreEl.textContent = Math.round(state.score);

  if (labelEl) {
    if (optimizing) {
      labelEl.textContent = phaseLabel();
    } else if (state.optimized || state.score >= 100) {
      labelEl.textContent = 'Оптимизировано';
    } else {
      labelEl.textContent = 'Требуется оптимизация';
    }
  }

  if (ringEl) {
    ringEl.classList.toggle('optimized', state.optimized || state.score >= 100);
    ringEl.classList.toggle('scanning', optimizing);
  }

  /* Меняем градиент на изумрудный после оптимизации */
  const progress = qs('#mgrRingProgress', rootEl);
  const glow = qs('#mgrRingGlow', rootEl);
  if (progress && glow) {
    if (state.optimized) {
      progress.setAttribute('stroke', 'url(#ringGradDone)');
      glow.setAttribute('stroke', 'url(#ringGradDone)');
    } else if (optimizing) {
      progress.setAttribute('stroke', 'url(#ringGradScan)');
      glow.setAttribute('stroke', 'url(#ringGradScan)');
    } else {
      progress.setAttribute('stroke', 'url(#ringGradDefault)');
      glow.setAttribute('stroke', 'url(#ringGradDefault)');
    }
  }
}

function phaseLabel() {
  switch (state.scanPhase) {
    case 1: return 'Очистка кэша...';
    case 2: return 'Проверка защиты...';
    default: return 'Сканирование...';
  }
}

/* ============================================================
   КНОПКА «ОПТИМИЗИРОВАТЬ»
   ============================================================ */
function bindOptimizeBtn() {
  const btn = qs('#mgrOptimizeBtn', rootEl);
  if (!btn) return;

  btn.addEventListener('pointerup', () => {
    if (optimizing) return;
    if (state.optimized || state.score >= 100) {
      /* Сброс в исходное состояние для повторного сканирования */
      resetOptimization();
    } else {
      startOptimization();
    }
  });
}

function startOptimization() {
  if (optimizing) return;
  optimizing = true;
  state.scanning = true;
  state.scanPhase = 1;
  state.targetScore = 100;

  const btn = qs('#mgrOptimizeBtn', rootEl);
  const btnText = qs('#mgrOptimizeText', rootEl);
  if (btn) btn.classList.add('scanning');
  if (btnText) btnText.textContent = 'Оптимизация...';

  /* Запускаем волну по кольцу */
  startScanWave();

  /* Через 1 сек — переход к следующей фазе */
  setTimeout(() => {
    if (!optimizing) return;
    state.scanPhase = 2;
    updateScoreDisplay();
  }, 1000);

  /* Через 2 сек — завершение */
  setTimeout(() => {
    if (!optimizing) return;
    finishOptimization();
  }, 2000);
}

function finishOptimization() {
  optimizing = false;
  state.scanning = false;
  state.scanPhase = 0;
  state.optimized = true;
  state.memoryCleanable = '0 Б';
  state.securityStatus = 'Угроз не найдено';
  state.score = 100;

  stopScanWave();

  const btn = qs('#mgrOptimizeBtn', rootEl);
  const btnText = qs('#mgrOptimizeText', rootEl);
  if (btn) btn.classList.remove('scanning');
  if (btnText) btnText.textContent = 'Оптимизировано ✓';
  if (btn) btn.classList.add('done');

  /* Обновляем счётчик */
  updateScoreDisplay();
  setRingProgress(1);

  /* Обновляем подписи инструментов */
  updateToolSubs();
}

function resetOptimization() {
  state.optimized = false;
  state.score = 94;
  state.memoryCleanable = '2.4 ГБ';
  state.securityStatus = 'Угроз не найдено';

  const btn = qs('#mgrOptimizeBtn', rootEl);
  const btnText = qs('#mgrOptimizeText', rootEl);
  if (btn) btn.classList.remove('done', 'scanning');
  if (btnText) btnText.textContent = 'Оптимизировать';

  updateScoreDisplay();
  setRingProgress(state.score / 100);
  updateToolSubs();
}

/* ============================================================
   СВЕТОВАЯ ВОЛНА СКАНИРОВАНИЯ
   ============================================================ */
let waveAngle = 0;

function startScanWave() {
  stopScanWave();

  const wave = qs('#mgrRingWave', rootEl);
  if (!wave) return;

  wave.setAttribute('opacity', '0.9');

  const circumference = 578;
  const arcLength = 80;

  waveAngle = 0;

  scanTickerOff = onFrame((now, delta) => {
    if (!optimizing) return;
    /* Скорость: полный оборот за ~1.4 секунды */
    waveAngle = (waveAngle + (delta / 1400) * 360) % 360;
    wave.setAttribute('transform', `rotate(${waveAngle - 90} 110 110)`);
  });
}

function stopScanWave() {
  if (scanTickerOff) {
    scanTickerOff();
    scanTickerOff = null;
  }
  const wave = qs('#mgrRingWave', rootEl);
  if (wave) wave.setAttribute('opacity', '0');
}

/* ============================================================
   ИНСТРУМЕНТЫ
   ============================================================ */
function bindTools() {
  const toolsEl = qs('#mgrTools', rootEl);
  if (!toolsEl) return;

  toolsEl.addEventListener('pointerup', (e) => {
    const tool = e.target.closest('.cos-mgr-tool');
    if (!tool) return;
    const id = tool.dataset.tool;
    handleToolClick(id);
  });
}

function handleToolClick(id) {
  switch (id) {
    case 'memory':
      if (state.memoryCleanable === '0 Б') return;
      state.memoryCleanable = '0 Б';
      updateToolSubs();
      break;
    case 'security':
      state.securityStatus = 'Проверено · 0 угроз';
      updateToolSubs();
      break;
    case 'apps':
      state.appsCount = state.appsCount;
      break;
    case 'payment':
      state.paymentProtected = !state.paymentProtected;
      updateToolSubs();
      break;
  }
}

function updateToolSubs() {
  if (!rootEl) return;
  const map = {
    memory: state.memoryCleanable,
    security: state.securityStatus,
    apps: `${state.appsCount} приложения`,
    payment: state.paymentProtected ? 'Активно' : 'Отключено'
  };
  Object.keys(map).forEach(id => {
    const el = qs(`[data-tool-sub="${id}"]`, rootEl);
    if (el) el.textContent = map[id];
  });
}

/* ============================================================
   ПУБЛИЧНЫЙ API
   ============================================================ */
function openManager(root) {
  rootEl = root;
  optimizing = false;
  state.scanPhase = 0;
  state.scanning = false;
  render();
}

function closeManager() {
  stopScanWave();
  if (scoreAnimOff) scoreAnimOff();
  rootEl = null;
  optimizing = false;
}

/* ============================================================
   РЕГИСТРАЦИЯ
   ============================================================ */
registerApp({
  id: 'manager',
  label: 'Диспетчер',
  icon: 'shield',
  themeMode: 'auto',
  bg: 'linear-gradient(135deg,#30b0c7,#0088aa)',
  open: openManager,
  close: closeManager
});

export { openManager, closeManager };
export default { open: openManager, close: closeManager };
