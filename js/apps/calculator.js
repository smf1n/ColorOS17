/* ============================================================
   ColorOS 17 · Apps · Calculator
   Полностью рабочий калькулятор:
     - Стеклянные круглые кнопки
     - Оранжевая кнопка «=»
     - Базовые операции: +, −, ×, ÷, %, ±, C
     - Десятичная точка, удаление последнего символа
     - История последних вычислений (3 записи)
     - Поддержка клавиатуры: цифры, операторы, Enter, Backspace, Esc
   ============================================================ */

import SystemState from '../core/state.js';
import { registerApp } from './registry.js';
import { qs } from '../core/renderer.js';
import { icon as svgIcon } from '../../assets/icons.js';

/* ============================================================
   СОСТОЯНИЕ
   ============================================================ */
let rootEl = null;

const calc = {
  display: '0',          // текущее число на экране
  expression: '',        // строка выражения
  previous: null,        // предыдущее значение
  operator: null,        // '+', '−', '×', '÷'
  waitingForOperand: false, // ждём ввода второго операнда
  justEvaluated: false,  // только что нажали «=»
  history: []            // последние 3 записи
};

/* ============================================================
   КНОПКИ
   ============================================================ */
const BUTTONS = [
  { label: 'C',  type: 'fn',  action: 'clear' },
  { label: '±',  type: 'fn',  action: 'sign' },
  { label: '%',  type: 'fn',  action: 'percent' },
  { label: '÷',  type: 'op',  action: 'op', value: '÷' },

  { label: '7',  type: 'num', action: 'digit' },
  { label: '8',  type: 'num', action: 'digit' },
  { label: '9',  type: 'num', action: 'digit' },
  { label: '×',  type: 'op',  action: 'op', value: '×' },

  { label: '4',  type: 'num', action: 'digit' },
  { label: '5',  type: 'num', action: 'digit' },
  { label: '6',  type: 'num', action: 'digit' },
  { label: '−',  type: 'op',  action: 'op', value: '−' },

  { label: '1',  type: 'num', action: 'digit' },
  { label: '2',  type: 'num', action: 'digit' },
  { label: '3',  type: 'num', action: 'digit' },
  { label: '+',  type: 'op',  action: 'op', value: '+' },

  { label: '0',  type: 'num', action: 'digit', wide: true },
  { label: ',',  type: 'num', action: 'decimal' },
  { label: '=',  type: 'eq',  action: 'equals' }
];

/* ============================================================
   РЕНДЕР
   ============================================================ */
function render() {
  if (!rootEl) return;

  rootEl.innerHTML = `
    <div class="cos-calc-root">
      <div class="cos-calc-display">
        <div class="cos-calc-expression" id="calcExpression"></div>
        <div class="cos-calc-result" id="calcResult">0</div>
      </div>

      <div class="cos-calc-history" id="calcHistory" aria-hidden="true"></div>

      <div class="cos-calc-pad">
        ${BUTTONS.map(btn => `
          <button class="cos-calc-btn cos-calc-btn-${btn.type}${btn.wide ? ' cos-calc-btn-wide' : ''}"
                  data-action="${btn.action}"
                  ${btn.value ? `data-value="${btn.value}"` : ''}
                  ${btn.label === '÷' || btn.label === '×' || btn.label === '−' || btn.label === '+' || btn.label === '=' ? 'aria-label="' + btn.label + '"' : ''}>
            ${btn.label}
          </button>
        `).join('')}
      </div>
    </div>
  `;

  bindPad();
  bindKeyboard();
  updateDisplay();
  updateHistory();
}

/* ============================================================
   ОБНОВЛЕНИЕ ДИСПЛЕЯ
   ============================================================ */
function updateDisplay() {
  const resultEl = qs('#calcResult', rootEl);
  const exprEl = qs('#calcExpression', rootEl);
  if (!resultEl || !exprEl) return;

  resultEl.textContent = formatNumber(calc.display);
  exprEl.textContent = calc.expression || '';

  /* Авто-масштаб шрифта в зависимости от длины */
  const len = calc.display.length;
  let size = 72;
  if (len > 7) size = 56;
  if (len > 10) size = 44;
  if (len > 13) size = 34;
  resultEl.style.fontSize = size + 'px';
}

function formatNumber(str) {
  /* Преобразуем '.' в ',' для русской локали */
  if (typeof str !== 'string') str = String(str);
  return str.replace('.', ',');
}

/* ============================================================
   ПРИВЯЗКА КНОПОК
   ============================================================ */
function bindPad() {
  const pad = qs('.cos-calc-pad', rootEl);
  if (!pad) return;

  pad.addEventListener('pointerup', (e) => {
    const btn = e.target.closest('.cos-calc-btn');
    if (!btn) return;

    const action = btn.dataset.action;
    const value = btn.dataset.value;
    const label = btn.textContent.trim();

    /* Вибро-отклик (если доступен) */
    if (navigator.vibrate) {
      try { navigator.vibrate(10); } catch (_) {}
    }

    handleAction(action, value, label);
  });
}

/* ============================================================
   ЛОГИКА
   ============================================================ */
function handleAction(action, value, label) {
  switch (action) {
    case 'digit':
      inputDigit(label);
      break;
    case 'decimal':
      inputDecimal();
      break;
    case 'op':
      inputOperator(value);
      break;
    case 'equals':
      evaluate();
      break;
    case 'clear':
      clear();
      break;
    case 'sign':
      toggleSign();
      break;
    case 'percent':
      applyPercent();
      break;
  }
  updateDisplay();
}

function inputDigit(digit) {
  if (calc.waitingForOperand || calc.justEvaluated) {
    calc.display = digit;
    calc.waitingForOperand = false;
    calc.justEvaluated = false;
  } else {
    if (calc.display === '0' && digit !== '0') {
      calc.display = digit;
    } else if (calc.display === '0' && digit === '0') {
      /* остаёмся 0 */
    } else {
      if (calc.display.length >= 15) return;
      calc.display += digit;
    }
  }
}

function inputDecimal() {
  if (calc.waitingForOperand || calc.justEvaluated) {
    calc.display = '0.';
    calc.waitingForOperand = false;
    calc.justEvaluated = false;
    return;
  }
  if (!calc.display.includes('.')) {
    calc.display += '.';
  }
}

function inputOperator(op) {
  const current = parseFloat(calc.display);

  /* Если оператор уже был выбран и мы только что ввели число */
  if (calc.operator && !calc.waitingForOperand && calc.previous !== null) {
    const result = compute(calc.previous, current, calc.operator);
    calc.display = String(result);
    calc.previous = result;
  } else {
    calc.previous = current;
  }

  calc.operator = op;
  calc.waitingForOperand = true;
  calc.justEvaluated = false;
  calc.expression = `${formatNumber(String(calc.previous))} ${op}`;
}

function evaluate() {
  if (calc.operator === null || calc.previous === null) {
    /* Просто фиксируем число как результат */
    calc.justEvaluated = true;
    return;
  }

  const current = parseFloat(calc.display);
  const result = compute(calc.previous, current, calc.operator);

  /* История */
  const expr = `${formatNumber(String(calc.previous))} ${calc.operator} ${formatNumber(String(current))} = ${formatNumber(String(result))}`;
  calc.history.unshift(expr);
  if (calc.history.length > 3) calc.history.length = 3;

  calc.display = String(result);
  calc.expression = '';
  calc.previous = null;
  calc.operator = null;
  calc.waitingForOperand = false;
  calc.justEvaluated = true;

  updateHistory();
}

function clear() {
  calc.display = '0';
  calc.expression = '';
  calc.previous = null;
  calc.operator = null;
  calc.waitingForOperand = false;
  calc.justEvaluated = false;
}

function toggleSign() {
  if (calc.display === '0') return;
  if (calc.display.startsWith('-')) {
    calc.display = calc.display.slice(1);
  } else {
    calc.display = '-' + calc.display;
  }
}

function applyPercent() {
  const current = parseFloat(calc.display);
  if (isNaN(current)) return;
  calc.display = String(current / 100);
}

function compute(a, b, op) {
  let result;
  switch (op) {
    case '+': result = a + b; break;
    case '−': result = a - b; break;
    case '×': result = a * b; break;
    case '÷':
      if (b === 0) return 'Ошибка';
      result = a / b;
      break;
    default: return b;
  }
  /* Округление для избавления от 0.30000000000000004 */
  if (typeof result === 'number') {
    result = parseFloat(result.toPrecision(12));
  }
  return result;
}

/* ============================================================
   ИСТОРИЯ
   ============================================================ */
function updateHistory() {
  const historyEl = qs('#calcHistory', rootEl);
  if (!historyEl) return;

  if (!calc.history.length) {
    historyEl.innerHTML = '';
    return;
  }

  historyEl.innerHTML = calc.history.map(item => `
    <div class="cos-calc-history-item">${item}</div>
  `).join('');
}

/* ============================================================
   КЛАВИАТУРА
   ============================================================ */
let keyHandler = null;

function bindKeyboard() {
  /* Снимаем предыдущий обработчик */
  if (keyHandler) {
    document.removeEventListener('keydown', keyHandler);
  }

  keyHandler = (e) => {
    /* Только когда калькулятор открыт */
    if (!rootEl) return;
    /* Не мешаем другим приложениям */
    if (SystemState.appOpen !== 'calculator') return;

    const key = e.key;

    if (key >= '0' && key <= '9') {
      inputDigit(key);
      updateDisplay();
      e.preventDefault();
      return;
    }

    if (key === '.' || key === ',') {
      inputDecimal();
      updateDisplay();
      e.preventDefault();
      return;
    }

    if (key === '+' || key === '-') {
      inputOperator(key === '-' ? '−' : '+');
      updateDisplay();
      e.preventDefault();
      return;
    }

    if (key === '*' || key === 'x') {
      inputOperator('×');
      updateDisplay();
      e.preventDefault();
      return;
    }

    if (key === '/') {
      inputOperator('÷');
      updateDisplay();
      e.preventDefault();
      return;
    }

    if (key === 'Enter' || key === '=') {
      evaluate();
      updateDisplay();
      e.preventDefault();
      return;
    }

    if (key === 'Escape') {
      clear();
      updateDisplay();
      e.preventDefault();
      return;
    }

    if (key === 'Backspace') {
      /* Удалить последний символ */
      if (calc.display.length > 1 && !calc.justEvaluated) {
        calc.display = calc.display.slice(0, -1);
        if (calc.display === '' || calc.display === '-') calc.display = '0';
      } else {
        calc.display = '0';
      }
      updateDisplay();
      e.preventDefault();
      return;
    }

    if (key === '%') {
      applyPercent();
      updateDisplay();
      e.preventDefault();
      return;
    }
  };

  document.addEventListener('keydown', keyHandler);
}

/* ============================================================
   ПУБЛИЧНЫЙ API
   ============================================================ */
function openCalculator(root) {
  rootEl = root;
  clear();
  render();
}

function closeCalculator() {
  if (keyHandler) {
    document.removeEventListener('keydown', keyHandler);
    keyHandler = null;
  }
  rootEl = null;
}

/* ============================================================
   РЕГИСТРАЦИЯ
   ============================================================ */
registerApp({
  id: 'calculator',
  label: 'Калькулятор',
  icon: 'calculator',
  themeMode: 'auto',
  bg: 'linear-gradient(135deg,#ff9500,#ff6b00)',
  open: openCalculator,
  close: closeCalculator
});

export { openCalculator, closeCalculator };
export default { open: openCalculator, close: closeCalculator };
