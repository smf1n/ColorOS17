/* ============================================================
   ColorOS 17 · Core · Renderer
   Утилиты для работы с DOM без фреймворков.
   Создание элементов, вставка SVG-иконок, классы, события,
   троттлинг, debounce, измерение и кэширование layout-чтений.

   Всё сделано так, чтобы не вызывать лишние reflow на 120 Гц.
   ============================================================ */

/* ============================================================
   Создание элементов
   ============================================================ */

/* h('div.class#id', { attrs }, ...children)
   Быстрое создание элемента с классами, id, атрибутами и детьми. */
export function h(tag, attrs, ...children) {
  let el;
  let className = '';
  let id = '';

  /* Разбираем селектор: div.foo#bar → tag=div, classes=foo, id=bar */
  const match = tag.match(/^([a-z0-9]+)?((?:[.#][^.#]+)*)$/i);
  if (match) {
    el = document.createElement(match[1] || 'div');
    const rest = match[2] || '';
    rest.replace(/([.#])([^.#]+)/g, (_, type, name) => {
      if (type === '.') className += (className ? ' ' : '') + name;
      else id = name;
    });
  } else {
    el = document.createElement(tag || 'div');
  }
  if (className) el.className = className;
  if (id) el.id = id;

  if (attrs && typeof attrs === 'object' && !(attrs instanceof Node) && !Array.isArray(attrs)) {
    for (const key in attrs) {
      const val = attrs[key];
      if (val === null || val === undefined || val === false) continue;
      if (key === 'class' || key === 'className') {
        el.className = (el.className ? el.className + ' ' : '') + val;
      } else if (key === 'style' && typeof val === 'object') {
        for (const s in val) {
          if (s.startsWith('--')) el.style.setProperty(s, val[s]);
          else el.style[s] = val[s];
        }
      } else if (key === 'dataset' && typeof val === 'object') {
        for (const d in val) el.dataset[d] = val[d];
      } else if (key.startsWith('on') && typeof val === 'function') {
        el.addEventListener(key.slice(2).toLowerCase(), val);
      } else if (key === 'html') {
        el.innerHTML = val;
      } else if (key === 'text') {
        el.textContent = val;
      } else if (key in el && key !== 'list') {
        try { el[key] = val; } catch (_) { el.setAttribute(key, val); }
      } else {
        el.setAttribute(key, val);
      }
    }
  }

  function appendChild(child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) {
      child.forEach(appendChild);
    } else if (child instanceof Node) {
      el.appendChild(child);
    } else {
      el.appendChild(document.createTextNode(String(child)));
    }
  }

  appendChild(children);
  for (let i = 0; i < arguments.length; i++) {
    if (i < 2) continue;
    appendChild(arguments[i]);
  }
  return el;
}

/* el(tag, ...) — короткий псевдоним h() */
export const el = h;

/* ============================================================
   Выбор элементов
   ============================================================ */
export function qs(selector, root = document) {
  return root.querySelector(selector);
}

export function qsa(selector, root = document) {
  return Array.from(root.querySelectorAll(selector));
}

/* ============================================================
   Классы
   ============================================================ */
export function addClass(el, ...names) {
  if (!el) return;
  names.forEach(n => n && el.classList.add(n));
}

export function removeClass(el, ...names) {
  if (!el) return;
  names.forEach(n => n && el.classList.remove(n));
}

export function toggleClass(el, name, force) {
  if (!el) return;
  return el.classList.toggle(name, force);
}

export function hasClass(el, name) {
  return el && el.classList.contains(name);
}

export function setClass(el, condition, name) {
  if (!el) return;
  el.classList.toggle(name, !!condition);
}

/* ============================================================
   Стили
   ============================================================ */
export function setStyle(el, styles) {
  if (!el) return;
  for (const key in styles) {
    const val = styles[key];
    if (key.startsWith('--')) el.style.setProperty(key, val);
    else el.style[key] = val;
  }
}

export function setCSSVar(name, value, root = document.documentElement) {
  if (!root) return;
  if (name.startsWith('--')) root.style.setProperty(name, value);
  else root.style.setProperty('--' + name, value);
}

/* ============================================================
   Очистка и замена
   ============================================================ */
export function clear(el) {
  if (!el) return;
  while (el.firstChild) el.removeChild(el.firstChild);
}

export function replaceContent(el, ...children) {
  if (!el) return;
  clear(el);
  children.forEach(child => {
    if (child === null || child === undefined) return;
    if (Array.isArray(child)) {
      child.forEach(c => {
        el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
      });
    } else {
      el.appendChild(child instanceof Node ? child : document.createTextNode(String(child)));
    }
  });
}

/* ============================================================
   Иконки (с интеграцией с assets/icons.js)
   ============================================================ */
let iconFn = null;

export function registerIconRenderer(fn) {
  iconFn = fn;
}

export function icon(name, opts = {}) {
  if (iconFn) return iconFn(name, opts);
  /* Fallback — вернуть span с именем, если спрайт не загружен */
  const size = opts.size || 24;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${name}"/></svg>`;
}

export function setIcon(el, name, opts = {}) {
  if (!el) return;
  el.innerHTML = icon(name, opts);
}

/* ============================================================
   События
   ============================================================ */
export function on(el, event, handler, opts) {
  if (!el) return () => {};
  el.addEventListener(event, handler, opts);
  return () => el.removeEventListener(event, handler, opts);
}

export function once(el, event, handler, opts) {
  if (!el) return;
  el.addEventListener(event, handler, { ...(opts || {}), once: true });
}

/* Делегирование */
export function delegate(root, selector, event, handler, opts) {
  if (!root) return () => {};
  const listener = (e) => {
    const target = e.target.closest(selector);
    if (target && root.contains(target)) {
      handler.call(target, e, target);
    }
  };
  root.addEventListener(event, listener, opts);
  return () => root.removeEventListener(event, listener, opts);
}

/* ============================================================
   Троттлинг / debounce
   ============================================================ */
export function debounce(fn, delay = 200) {
  let timer = null;
  return function (...args) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn.apply(this, args);
    }, delay);
  };
}

export function throttle(fn, limit = 100) {
  let inThrottle = false;
  let lastArgs = null;
  let lastThis = null;
  return function (...args) {
    if (!inThrottle) {
      fn.apply(this, args);
      inThrottle = true;
      setTimeout(() => {
        inThrottle = false;
        if (lastArgs) {
          fn.apply(lastThis, lastArgs);
          lastArgs = null;
          lastThis = null;
        }
      }, limit);
    } else {
      lastArgs = args;
      lastThis = this;
    }
  };
}

/* ============================================================
   Кэширование layout-чтений
   На 120 Гц часто читают getBoundingClientRect() в pointermove —
   это вызывает reflow. Кэшируем и обновляем по требованию.
   ============================================================ */
const rectCache = new WeakMap();

export function getRect(el, force = false) {
  if (!el) return null;
  if (!force) {
    const cached = rectCache.get(el);
    if (cached) return cached;
  }
  const rect = el.getBoundingClientRect();
  const snap = {
    top: rect.top, left: rect.left,
    right: rect.right, bottom: rect.bottom,
    width: rect.width, height: rect.height,
    x: rect.x, y: rect.y
  };
  rectCache.set(el, snap);
  return snap;
}

export function invalidateRect(el) {
  if (el) rectCache.delete(el);
  else rectCache = new WeakMap(); /* fallback — если WeakMap пересоздаётся */
}

export function invalidateAllRects() {
  /* WeakMap нельзя очистить — создаём новый через замыкание */
  /* Простое решение: сбрасываем ссылку (см. ниже) */
  try {
    if (typeof WeakMap === 'function') {
      rectCache = new WeakMap();
    }
  } catch (_) {}
}

/* ============================================================
   Измерения viewport
   ============================================================ */
export function viewportSize() {
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: window.devicePixelRatio || 1
  };
}

/* ============================================================
   Анимации (класс-хелперы для CSS-transition)
   ============================================================ */
export function nextFrame() {
  return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

/* Простой transition: задаём target-style, ждём завершения */
export function transitionTo(el, styles, duration = 320, easing = 'cubic-bezier(.22,1,.36,1)') {
  if (!el) return Promise.resolve();
  return new Promise(resolve => {
    el.style.transition = `all ${duration}ms ${easing}`;
    for (const key in styles) {
      if (key.startsWith('--')) el.style.setProperty(key, styles[key]);
      else el.style[key] = styles[key];
    }
    const done = () => {
      el.style.transition = '';
      el.removeEventListener('transitionend', done);
      resolve();
    };
    setTimeout(done, duration + 30);
  });
}

/* ============================================================
   HTML-экранирование
   ============================================================ */
export function escapeHTML(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ============================================================
   Числовые утилиты
   ============================================================ */
export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function mapRange(v, inMin, inMax, outMin, outMax) {
  return outMin + ((v - inMin) / (inMax - inMin)) * (outMax - outMin);
}

export function roundTo(v, step = 1) {
  return Math.round(v / step) * step;
}

/* ============================================================
   Платформенные проверки
   ============================================================ */
export const isTouch = (typeof window !== 'undefined') &&
  ('ontouchstart' in window || navigator.maxTouchPoints > 0);

export const prefersReducedMotion = (typeof window !== 'undefined') &&
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ============================================================
   Экспорт по умолчанию
   ============================================================ */
export default {
  h,
  el,
  qs,
  qsa,
  addClass,
  removeClass,
  toggleClass,
  hasClass,
  setClass,
  setStyle,
  setCSSVar,
  clear,
  replaceContent,
  registerIconRenderer,
  icon,
  setIcon,
  on,
  once,
  delegate,
  debounce,
  throttle,
  getRect,
  invalidateRect,
  viewportSize,
  nextFrame,
  transitionTo,
  escapeHTML,
  clamp,
  lerp,
  mapRange,
  roundTo,
  isTouch,
  prefersReducedMotion
};
