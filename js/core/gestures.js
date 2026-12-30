/* ============================================================
   ColorOS 17 · Core · Gestures
   Свайпы, drag, long-press, tap.
   Оптимизировано для 120 Гц: pointer events + getCoalescedEvents().
   Никаких чтений layout внутри pointermove — только transform.
   ============================================================ */

/* ---------- Утилита: coalesced events ----------
   На 120 Гц браузер может прислать одно событие с массивом
   промежуточных точек. Возвращаем их все, если поддерживается. */
function getCoalesced(e) {
  if (typeof e.getCoalescedEvents === 'function') {
    const list = e.getCoalescedEvents();
    if (list && list.length) return list;
  }
  return [e];
}

/* ---------- Определение типа указателя ---------- */
function isPrimaryPointer(e) {
  if (e.pointerType === 'mouse' && e.button !== 0) return false;
  return true;
}

/* ============================================================
   attachSwipe(el, options)
   -------------------------
   options:
     onStart(x, y, e)           — касание началось
     onMove(x, y, dx, dy, e)    — движение (вызывается для каждой coalesced точки)
     onEnd(dx, dy, velocity, e) — отпускание
     onCancel()                 — отмена
     threshold: 50              — минимальный |dx| или |dy| для onEnd-срабатывания
     axis: 'both'|'x'|'y'       — ограничение направления
     preventDefault: false      — вызывать ли preventDefault на move
   ============================================================ */
export function attachSwipe(el, opts = {}) {
  if (!el) return () => {};

  const {
    onStart, onMove, onEnd, onCancel,
    threshold = 50,
    axis = 'both',
    preventDefault = false
  } = opts;

  let active = false;
  let pointerId = null;
  let startX = 0, startY = 0;
  let lastX = 0, lastY = 0;
  let startTime = 0;
  let lastMoveTime = 0;

  function onPointerDown(e) {
    if (!isPrimaryPointer(e)) return;
    active = true;
    pointerId = e.pointerId;
    startX = lastX = e.clientX;
    startY = lastY = e.clientY;
    startTime = performance.now();
    lastMoveTime = startTime;
    try { el.setPointerCapture(pointerId); } catch (_) {}
    if (onStart) onStart(e.clientX, e.clientY, e);
  }

  function onPointerMove(e) {
    if (!active || e.pointerId !== pointerId) return;

    if (axis === 'x') {
      if (Math.abs(e.clientY - startY) > Math.abs(e.clientX - startX)) return;
    } else if (axis === 'y') {
      if (Math.abs(e.clientX - startX) > Math.abs(e.clientY - startY)) return;
    }

    if (preventDefault && e.cancelable) e.preventDefault();

    const events = getCoalesced(e);
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      lastX = ev.clientX;
      lastY = ev.clientY;
      lastMoveTime = performance.now();
      if (onMove) onMove(ev.clientX, ev.clientY, dx, dy, ev);
    }
  }

  function finish(e, cancelled) {
    if (!active || (e && e.pointerId !== pointerId)) return;
    active = false;
    const now = performance.now();
    const totalDx = lastX - startX;
    const totalDy = lastY - startY;
    const elapsed = Math.max(1, now - startTime);
    const velocity = {
      x: totalDx / elapsed * 1000,
      y: totalDy / elapsed * 1000
    };
    try { el.releasePointerCapture(pointerId); } catch (_) {}
    pointerId = null;

    if (cancelled) {
      if (onCancel) onCancel();
      return;
    }

    let passed = false;
    if (axis === 'x') passed = Math.abs(totalDx) >= threshold;
    else if (axis === 'y') passed = Math.abs(totalDy) >= threshold;
    else passed = Math.abs(totalDx) >= threshold || Math.abs(totalDy) >= threshold;

    if (passed) {
      if (onEnd) onEnd(totalDx, totalDy, velocity, e);
    } else {
      if (onCancel) onCancel();
    }
  }

  const onPointerUp = (e) => finish(e, false);
  const onPointerCancel = (e) => finish(e, true);

  el.addEventListener('pointerdown', onPointerDown, { passive: true });
  el.addEventListener('pointermove', onPointerMove, { passive: !preventDefault });
  el.addEventListener('pointerup', onPointerUp, { passive: true });
  el.addEventListener('pointercancel', onPointerCancel, { passive: true });

  /* Возвращаем функцию отписки */
  return function detach() {
    el.removeEventListener('pointerdown', onPointerDown);
    el.removeEventListener('pointermove', onPointerMove);
    el.removeEventListener('pointerup', onPointerUp);
    el.removeEventListener('pointercancel', onPointerCancel);
    if (active) {
      try { el.releasePointerCapture(pointerId); } catch (_) {}
      active = false;
    }
  };
}

/* ============================================================
   attachDrag(el, options)
   -------------------------
   Похоже на attachSwipe, но не требует threshold и всегда
   вызывает onMove. Удобно для ползунков и перетаскивания плиток.

   options:
     onStart(x, y, rect)
     onMove(x, y, dx, dy)
     onEnd(dx, dy, velocity)
     onCancel()
     clampTo: HTMLElement | null — ограничивать координаты
   ============================================================ */
export function attachDrag(el, opts = {}) {
  if (!el) return () => {};

  const { onStart, onMove, onEnd, onCancel, clampTo } = opts;
  let active = false;
  let pointerId = null;
  let startX = 0, startY = 0;
  let lastX = 0, lastY = 0;
  let startTime = 0;

  function down(e) {
    if (!isPrimaryPointer(e)) return;
    active = true;
    pointerId = e.pointerId;
    startX = lastX = e.clientX;
    startY = lastY = e.clientY;
    startTime = performance.now();
    try { el.setPointerCapture(pointerId); } catch (_) {}
    if (onStart) {
      const rect = el.getBoundingClientRect();
      onStart(e.clientX, e.clientY, rect);
    }
  }

  function move(e) {
    if (!active || e.pointerId !== pointerId) return;

    const events = getCoalesced(e);
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      let x = ev.clientX;
      let y = ev.clientY;
      if (clampTo) {
        const r = clampTo.getBoundingClientRect();
        if (x < r.left) x = r.left;
        if (x > r.right) x = r.right;
        if (y < r.top) y = r.top;
        if (y > r.bottom) y = r.bottom;
      }
      lastX = x;
      lastY = y;
      if (onMove) onMove(x, y, x - startX, y - startY);
    }
  }

  function up(e) {
    if (!active || (e && e.pointerId !== pointerId)) return;
    active = false;
    const now = performance.now();
    const elapsed = Math.max(1, now - startTime);
    const velocity = {
      x: (lastX - startX) / elapsed * 1000,
      y: (lastY - startY) / elapsed * 1000
    };
    try { el.releasePointerCapture(pointerId); } catch (_) {}
    pointerId = null;
    if (onEnd) onEnd(lastX - startX, lastY - startY, velocity);
  }

  function cancel() {
    if (!active) return;
    active = false;
    try { el.releasePointerCapture(pointerId); } catch (_) {}
    pointerId = null;
    if (onCancel) onCancel();
  }

  el.addEventListener('pointerdown', down, { passive: true });
  el.addEventListener('pointermove', move, { passive: true });
  el.addEventListener('pointerup', up, { passive: true });
  el.addEventListener('pointercancel', cancel, { passive: true });

  return function detach() {
    el.removeEventListener('pointerdown', down);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', cancel);
    active = false;
  };
}

/* ============================================================
   attachLongPress(el, { duration, onLongPress, onPress })
   ============================================================ */
export function attachLongPress(el, opts = {}) {
  if (!el) return () => {};

  const {
    duration = 500,
    onLongPress,
    onPress,
    moveTolerance = 10
  } = opts;

  let timer = null;
  let startX = 0, startY = 0;
  let fired = false;
  let pointerId = null;

  function start(e) {
    if (!isPrimaryPointer(e)) return;
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    fired = false;
    timer = setTimeout(() => {
      fired = true;
      if (onLongPress) onLongPress(e.clientX, e.clientY, e);
    }, duration);
  }

  function move(e) {
    if (!timer || e.pointerId !== pointerId) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) > moveTolerance || Math.abs(dy) > moveTolerance) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function end(e) {
    if (e && e.pointerId !== pointerId) return;
    if (timer) {
      clearTimeout(timer);
      timer = null;
      if (!fired && onPress) onPress(e ? e.clientX : startX, e ? e.clientY : startY, e);
    }
    pointerId = null;
  }

  function cancel() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    pointerId = null;
  }

  el.addEventListener('pointerdown', start, { passive: true });
  el.addEventListener('pointermove', move, { passive: true });
  el.addEventListener('pointerup', end, { passive: true });
  el.addEventListener('pointercancel', cancel, { passive: true });

  return function detach() {
    el.removeEventListener('pointerdown', start);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', end);
    el.removeEventListener('pointercancel', cancel);
    cancel();
  };
}

/* ============================================================
   detectEdgeSwipe(el, { edge, size, onStart, onMove, onEnd })
   -------------------------
   Свайп от левого/правого/верхнего/нижнего края элемента.
   ============================================================ */
export function detectEdgeSwipe(el, opts = {}) {
  if (!el) return () => {};

  const {
    edge = 'top',
    size = 40,
    onStart, onMove, onEnd
  } = opts;

  let active = false;
  let pointerId = null;
  let startX = 0, startY = 0;

  function down(e) {
    if (!isPrimaryPointer(e)) return;
    const rect = el.getBoundingClientRect();
    let inZone = false;
    if (edge === 'top')    inZone = e.clientY <= rect.top + size;
    if (edge === 'bottom') inZone = e.clientY >= rect.bottom - size;
    if (edge === 'left')   inZone = e.clientX <= rect.left + size;
    if (edge === 'right')  inZone = e.clientX >= rect.right - size;
    if (!inZone) return;

    active = true;
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    try { el.setPointerCapture(pointerId); } catch (_) {}
    if (onStart) onStart(e.clientX, e.clientY, e);
  }

  function move(e) {
    if (!active || e.pointerId !== pointerId) return;
    const events = getCoalesced(e);
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (onMove) onMove(ev.clientX, ev.clientY, dx, dy, ev);
    }
  }

  function up(e) {
    if (!active || (e && e.pointerId !== pointerId)) return;
    active = false;
    try { el.releasePointerCapture(pointerId); } catch (_) {}
    pointerId = null;
    if (onEnd) onEnd(e.clientX - startX, e.clientY - startY, e);
  }

  function cancel() {
    if (!active) return;
    active = false;
    try { el.releasePointerCapture(pointerId); } catch (_) {}
    pointerId = null;
  }

  el.addEventListener('pointerdown', down, { passive: true });
  el.addEventListener('pointermove', move, { passive: true });
  el.addEventListener('pointerup', up, { passive: true });
  el.addEventListener('pointercancel', cancel, { passive: true });

  return function detach() {
    el.removeEventListener('pointerdown', down);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', cancel);
  };
}

/* ============================================================
   attachTap(el, { onTap, onDoubleTap, doubleDelay })
   ============================================================ */
export function attachTap(el, opts = {}) {
  if (!el) return () => {};

  const { onTap, onDoubleTap, doubleDelay = 280 } = opts;
  let tapTimer = null;
  let lastTapTime = 0;
  let startX = 0, startY = 0, pointerId = null;
  const TAP_MOVE_TOLERANCE = 12;

  function down(e) {
    if (!isPrimaryPointer(e)) return;
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
  }

  function up(e) {
    if (e.pointerId !== pointerId) return;
    const dx = Math.abs(e.clientX - startX);
    const dy = Math.abs(e.clientY - startY);
    pointerId = null;
    if (dx > TAP_MOVE_TOLERANCE || dy > TAP_MOVE_TOLERANCE) return;

    const now = performance.now();
    if (onDoubleTap && now - lastTapTime < doubleDelay) {
      if (tapTimer) { clearTimeout(tapTimer); tapTimer = null; }
      lastTapTime = 0;
      onDoubleTap(e);
      return;
    }
    lastTapTime = now;

    if (onDoubleTap) {
      tapTimer = setTimeout(() => {
        tapTimer = null;
        if (onTap) onTap(e);
      }, doubleDelay);
    } else {
      if (onTap) onTap(e);
    }
  }

  el.addEventListener('pointerdown', down, { passive: true });
  el.addEventListener('pointerup', up, { passive: true });

  return function detach() {
    el.removeEventListener('pointerdown', down);
    el.removeEventListener('pointerup', up);
    if (tapTimer) clearTimeout(tapTimer);
  };
}

export default {
  attachSwipe,
  attachDrag,
  attachLongPress,
  detectEdgeSwipe,
  attachTap
};
