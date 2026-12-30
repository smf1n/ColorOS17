/* ============================================================
   ColorOS 17 · Apps · Weather
   Экран «Погода»:
     - Живой атмосферный фон: небесно-синий градиент,
       плывущие облака, солнечное свечение, дождь при rain
     - Главный блок: город, сверхкрупная температура,
       подпись «Переменная облачность • Макс. +21°, Мин. +13°»
     - Стеклянные виджеты:
       * Почасовой прогноз (горизонтальный скролл на 12 часов)
       * Прогноз на 7 дней с цветными градиентными полосками
       * Сетка 2×2 мини-виджетов: УФ, Влажность, Ветер, Давление
   ============================================================ */

import SystemState from '../core/state.js';
import { registerApp } from './registry.js';
import { qs, h } from '../core/renderer.js';
import { icon as svgIcon } from '../../assets/icons.js';

/* ============================================================
   СОСТОЯНИЕ
   ============================================================ */
let rootEl = null;

const weather = {
  city: 'Санкт-Петербург',
  temp: 19,
  condition: 'Переменная облачность',
  high: 21,
  low: 13,
  hourly: [],
  daily: [],
  uv: { value: 3, label: 'Средний' },
  humidity: 64,
  wind: { value: 4, direction: 'СЗ' },
  pressure: 762
};

/* ============================================================
   ГЕНЕРАЦИЯ ДАННЫХ
   ============================================================ */
function generateHourly() {
  const now = new Date().getHours();
  const icons = ['sunny', 'cloudy', 'rain', 'sunny', 'cloudy', 'sunny'];
  const temps = [19, 20, 21, 21, 20, 18, 17, 16, 15, 14, 13, 13];
  const arr = [];
  for (let i = 0; i < 12; i++) {
    const h = (now + i) % 24;
    arr.push({
      hour: String(h).padStart(2, '0') + ':00',
      temp: temps[i % temps.length],
      icon: icons[i % icons.length]
    });
  }
  return arr;
}

function generateDaily() {
  const days = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  const today = new Date().getDay();
  const icons = ['sunny', 'cloudy', 'cloudy', 'rain', 'sunny', 'sunny', 'cloudy'];
  const highs = [21, 22, 20, 18, 23, 24, 22];
  const lows  = [13, 14, 15, 12, 15, 16, 14];
  const arr = [];
  for (let i = 0; i < 7; i++) {
    arr.push({
      day: i === 0 ? 'Сегодня' : days[(today + i) % 7],
      icon: icons[i],
      high: highs[i],
      low: lows[i]
    });
  }
  return arr;
}

/* ============================================================
   РЕНДЕР
   ============================================================ */
function render() {
  if (!rootEl) return;

  weather.hourly = generateHourly();
  weather.daily = generateDaily();

  const isRain = SystemState.weather === 'rain';
  weather.temp = isRain ? 14 : 19;
  weather.condition = isRain ? 'Дождь' : 'Переменная облачность';
  weather.high = isRain ? 16 : 21;
  weather.low = isRain ? 11 : 13;

  rootEl.innerHTML = `
    <div class="cos-weather-root ${isRain ? 'rainy' : ''}" id="weatherRoot">
      <div class="cos-weather-sky"></div>
      <div class="cos-weather-sun" id="weatherSun"></div>
      <div class="cos-weather-clouds">
        <div class="cos-weather-cloud cloud-1"></div>
        <div class="cos-weather-cloud cloud-2"></div>
        <div class="cos-weather-cloud cloud-3"></div>
      </div>
      <div class="cos-weather-rain" id="weatherRain"></div>

      <div class="cos-weather-scroll">

        <div class="cos-weather-main">
          <div class="cos-weather-city">${weather.city}</div>
          <div class="cos-weather-temp">+${weather.temp}°</div>
          <div class="cos-weather-cond">${weather.condition} • Макс. +${weather.high}°, Мин. +${weather.low}°</div>
        </div>

        <!-- Почасовой прогноз -->
        <div class="cos-card cos-weather-hourly-card">
          <div class="cos-weather-card-title">Почасовой прогноз</div>
          <div class="cos-weather-hourly" id="weatherHourly">
            ${weather.hourly.map(h => `
              <div class="cos-weather-hour">
                <div class="cos-weather-hour-time">${h.hour}</div>
                <div class="cos-weather-hour-icon">${svgIcon(h.icon, { size: 22 })}</div>
                <div class="cos-weather-hour-temp">+${h.temp}°</div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Прогноз на 7 дней -->
        <div class="cos-card cos-weather-daily-card">
          <div class="cos-weather-card-title">Прогноз на 7 дней</div>
          <div class="cos-weather-daily" id="weatherDaily">
            ${weather.daily.map(d => `
              <div class="cos-weather-day">
                <div class="cos-weather-day-name">${d.day}</div>
                <div class="cos-weather-day-icon">${svgIcon(d.icon, { size: 20 })}</div>
                <div class="cos-weather-day-bar">
                  <div class="cos-weather-day-bar-fill" style="
                    left: ${(d.low - 10) / 16 * 100}%;
                    right: ${(24 - d.high) / 16 * 100}%;
                  "></div>
                </div>
                <div class="cos-weather-day-temps">
                  <span class="cos-weather-day-low">+${d.low}°</span>
                  <span class="cos-weather-day-high">+${d.high}°</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Мини-сетка 2×2 -->
        <div class="cos-weather-mini-grid">
          <div class="cos-card cos-weather-mini">
            <div class="cos-weather-mini-title">УФ-индекс</div>
            <div class="cos-weather-mini-value">${weather.uv.value}</div>
            <div class="cos-weather-mini-sub">${weather.uv.label}</div>
          </div>
          <div class="cos-card cos-weather-mini">
            <div class="cos-weather-mini-title">Влажность</div>
            <div class="cos-weather-mini-value">${weather.humidity}%</div>
            <div class="cos-weather-mini-sub">Точка росы +11°</div>
          </div>
          <div class="cos-card cos-weather-mini">
            <div class="cos-weather-mini-title">Ветер</div>
            <div class="cos-weather-mini-value">${weather.wind.value} <small>м/с</small></div>
            <div class="cos-weather-mini-sub">Направление ${weather.wind.direction}</div>
          </div>
          <div class="cos-card cos-weather-mini">
            <div class="cos-weather-mini-title">Давление</div>
            <div class="cos-weather-mini-value">${weather.pressure}</div>
            <div class="cos-weather-mini-sub">мм рт. ст.</div>
          </div>
        </div>

      </div>
    </div>
  `;

  initRain(isRain);
  initClouds();
}

/* ============================================================
   ДОЖДЬ (если активен)
   ============================================================ */
function initRain(active) {
  const rainEl = qs('#weatherRain', rootEl);
  if (!rainEl || !active) return;

  const dropsCount = 60;
  let html = '';
  for (let i = 0; i < dropsCount; i++) {
    const left = Math.random() * 100;
    const delay = Math.random() * 2;
    const duration = 0.6 + Math.random() * 0.8;
    html += `<span class="cos-weather-drop" style="left:${left}%;animation-delay:${delay}s;animation-duration:${duration}s;"></span>`;
  }
  rainEl.innerHTML = html;
}

/* ============================================================
   ОБЛАКА (лёгкая анимация)
   ============================================================ */
function initClouds() {
  /* Анимация полностью на CSS — ничего не нужно в JS */
}

/* ============================================================
   ПУБЛИЧНЫЙ API
   ============================================================ */
function openWeather(root) {
  rootEl = root;
  render();
}

function closeWeather() {
  rootEl = null;
}

/* ============================================================
   РЕГИСТРАЦИЯ
   ============================================================ */
registerApp({
  id: 'weather',
  label: 'Погода',
  icon: 'sunny',
  themeMode: 'dark',
  bg: 'linear-gradient(135deg,#5ac8fa,#1a5fa8)',
  open: openWeather,
  close: closeWeather
});

export { openWeather, closeWeather };
export default { open: openWeather, close: closeWeather };
