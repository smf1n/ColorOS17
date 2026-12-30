/* ============================================================
   ColorOS 17 · Core · RAF
   Единый requestAnimationFrame-цикл для всей системы.
   Все анимации, таймеры прогресса, параллакс и drag-инерция
   подписываются сюда — вместо собственных rAF/setInterval.

   На 120 Гц это критично:
   - один цикл вместо десятков;
   - общие вычисления now/time можно кэшировать;
   - легко остановить всё разом (например, при сворачивании).
   ============================================================ */

/* ---------- Слушатели ---------- */
const listeners = new Set();

/* ---------- Состояние цикла ---------- */
let running = false;
let rafId = null;
let lastTime = 0;
let startTime = 0;

/* ---------- Метрики (для отладки) ---------- */
const metrics = {
  fps: 0,
  frameCount: 0,
  lastFpsUpdate: 0,
  avgDelta: 16.67
};

/* ---------- Основной тик ---------- */
function tick(now) {
  if (!running) return;

  const delta = lastTime ? now - lastTime : 16.67;
  lastTime = now;
  if (!startTime) startTime = now;

  /* Обновляем метрики */
  metrics.frameCount++;
  if (now - metrics.lastFpsUpdate >= 1000) {
    metrics.fps = Math.round(
      metrics.frameCount * 1000 / (now - metrics.lastFpsUpdate)
    );
    metrics.frameCount = 0;
    metrics.lastFpsUpdate = now;
  }
  metrics.avgDelta = metrics.avgDelta * 0.9 + delta * 0.1;

  /* Копируем сет, чтобы можно было отписываться во время итерации */
  const snapshot = Array.from(listeners);
  for (let i = 0; i < snapshot.length; i++) {
    const fn = snapshot[i];
    if (!listeners.has(fn)) continue;
    try {
      fn(now, delta, now - startTime);
    } catch (e) {
      console.error('[RAF listener]', e);
    }
  }

  rafId = requestAnimationFrame(tick);
}

/* ============================================================
   onFrame(fn)
   -------------------------
   Подписка на каждый кадр.
   fn(now, delta, elapsed)
     now     — performance.now() текущего кадра
     delta   — мс с прошлого кадра (обычно 8.33 при 120 Гц)
     elapsed — мс с момента старта цикла
   Возвращает функцию отписки.
   ============================================================ */
export function onFrame(fn) {
  listeners.add(fn);
  if (!running) start();
  return () => listeners.delete(fn);
}

/* ============================================================
   onceFrame(fn)
   -------------------------
   Выполняется один раз в следующем кадре и отписывается.
   ============================================================ */
export function onceFrame(fn) {
  let active = true;
  const off = onFrame((now, delta, elapsed) => {
    if (!active) return;
    active = false;
    off();
    try { fn(now, delta, elapsed); } catch (e) { console.error(e); }
  });
  return off;
}

/* ============================================================
   start / stop / pause / resume
   ============================================================ */
export function start() {
  if (running) return;
  running = true;
  lastTime = 0;
  startTime = 0;
  rafId = requestAnimationFrame(tick);
}

export function stop() {
  running = false;
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  lastTime = 0;
  startTime = 0;
}

/* ============================================================
   Пауза при потере фокуса / скрытой вкладке
   ============================================================ */
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      /* Не останавливаем совсем — просто сбрасываем lastTime,
         чтобы дельта не была гигантской при возврате. */
      lastTime = 0;
    } else {
      lastTime = 0;
    }
  });
}

/* ============================================================
   getMetrics()
   ============================================================ */
export function getMetrics() {
  return {
    fps: metrics.fps,
    avgDelta: metrics.avgDelta,
    listeners: listeners.size,
    running
  };
}

/* ============================================================
   Таймеры на базе rAF (замена setInterval с плавным шагом)
   ============================================================ */
const timers = new Map();
let timerIdSeq = 1;

export function rafInterval(callback, intervalMs) {
  const id = timerIdSeq++;
  let accum = 0;
  const off = onFrame((now, delta) => {
    accum += delta;
    while (accum >= intervalMs) {
      accum -= intervalMs;
      try { callback(now); } catch (e) { console.error(e); }
    }
  });
  timers.set(id, off);
  return id;
}

export function clearRafInterval(id) {
  const off = timers.get(id);
  if (off) {
    off();
    timers.delete(id);
  }
}

/* ============================================================
   Плавная интерполяция (для анимаций вручную)
   ============================================================ */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

export function easeInOutCubic(t) {
  return t < 0.5
    ? 4 * t * t * t
    : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/* ============================================================
   animateNumber — плавный счётчик
   Используется в Диспетчере телефона (94 → 100), часах и т.д.
   ============================================================ */
export function animateNumber(opts) {
  const {
    from = 0,
    to = 100,
    duration = 800,
    ease = easeOutCubic,
    onUpdate,
    onComplete
  } = opts;

  const startTs = performance.now();
  let off;

  off = onFrame(() => {
    const now = performance.now();
    const t = Math.min(1, (now - startTs) / duration);
    const eased = ease(t);
    const value = from + (to - from) * eased;
    if (onUpdate) onUpdate(value, t);
    if (t >= 1) {
      off();
      if (onComplete) onComplete();
    }
  });

  return off;
}

/* ---------- Экспорт в window для отладки ---------- */
if (typeof window !== 'undefined') {
  window.__raf = { onFrame, getMetrics };
}

export default {
  onFrame,
  onceFrame,
  start,
  stop,
  getMetrics,
  rafInterval,
  clearRafInterval,
  lerp,
  easeOutCubic,
  easeInOutCubic,
  animateNumber
};
