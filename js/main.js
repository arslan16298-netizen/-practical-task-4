// main.js — общие функции и инициализация, которые нужны на всех страницах:
// форматирование цены, создание элементов, картинки товара, уведомления (toast),
// работа с localStorage, тёмная тема, мобильное меню и счётчик корзины в шапке.
// Подключается сразу после data.js, поэтому его функции доступны остальным файлам.

// ---------- Вспомогательные функции ----------

// 12990 -> «12 990 ₽»
function formatPrice(value) {
  return `${value.toLocaleString('ru-RU')} ₽`;
}

// Склонение: pluralize(3, 'товар', 'товара', 'товаров') -> «товара»
function pluralize(count, one, few, many) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

// Создаёт элемент с классом и текстом. Текст всегда вставляется через textContent,
// поэтому данные товаров и пользователя не могут превратиться в HTML-разметку.
function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) {
    element.className = className;
  }
  if (text !== undefined && text !== null) {
    element.textContent = text;
  }
  return element;
}

// Адаптивная картинка товара: <picture> с AVIF, WebP и PNG трёх размеров (из КР №3)
function createProductPicture(product, { sizes, className, lazy = true }) {
  const picture = document.createElement('picture');
  const srcset = (ext) => [320, 640, 960]
    .map((width) => `images/products/${product.image}-${width}.${ext} ${width}w`)
    .join(', ');

  ['avif', 'webp'].forEach((ext) => {
    const source = document.createElement('source');
    source.type = `image/${ext}`;
    source.srcset = srcset(ext);
    source.sizes = sizes;
    picture.append(source);
  });

  const img = document.createElement('img');
  img.src = `images/products/${product.image}-640.png`;
  img.srcset = srcset('png');
  img.sizes = sizes;
  img.alt = product.alt;
  img.width = 640;
  img.height = 480;
  if (lazy) {
    img.loading = 'lazy';
  }
  if (className) {
    img.className = className;
  }
  picture.append(img);
  return picture;
}

// Безопасная работа с localStorage: в приватном режиме или при повреждённых данных
// чтение не ломает страницу, а возвращает значение по умолчанию.
const storage = {
  get(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value === null ? fallback : JSON.parse(value);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Хранилище недоступно — состояние просто не сохранится между визитами
    }
  },
};

// ---------- Всплывающие уведомления (вместо alert) ----------

function showToast(message, type = 'success') {
  let container = document.querySelector('.toasts');
  if (!container) {
    container = createElement('div', 'toasts');
    // aria-live: экранный диктор прочитает сообщение, не перемещая фокус
    container.setAttribute('aria-live', 'polite');
    container.setAttribute('role', 'status');
    document.body.append(container);
  }

  const toast = createElement('p', `toast toast--${type}`, message);
  container.append(toast);

  setTimeout(() => {
    toast.classList.add('toast--hide');
    setTimeout(() => toast.remove(), 300);
  }, 2800);
}

// ---------- Тёмная тема ----------

const THEME_KEY = 'razyom-theme';

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
    const isDark = theme === 'dark';
    // Подпись кнопки постоянная («Тёмная тема»), а состояние передаёт aria-pressed
    button.setAttribute('aria-pressed', String(isDark));
  });
}

function initTheme() {
  // Сохранённый выбор, а если его нет — системная настройка
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  applyTheme(storage.get(THEME_KEY, prefersDark ? 'dark' : 'light'));

  document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      storage.set(THEME_KEY, next);
    });
  });
}

// ---------- Мобильное меню (из КР №3) ----------

function initMenu() {
  const navToggle = document.querySelector('.nav-toggle');
  const siteNav = document.getElementById('site-nav');
  if (!navToggle || !siteNav) {
    return;
  }

  const setMenuOpen = (isOpen) => {
    navToggle.setAttribute('aria-expanded', String(isOpen));
    siteNav.classList.toggle('site-nav--open', isOpen);
  };

  navToggle.addEventListener('click', () => {
    setMenuOpen(navToggle.getAttribute('aria-expanded') !== 'true');
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') {
      setMenuOpen(false);
      navToggle.focus();
    }
  });

  siteNav.addEventListener('click', (event) => {
    if (event.target.closest('a')) {
      setMenuOpen(false);
    }
  });

  window.matchMedia('(min-width: 768px)').addEventListener('change', (event) => {
    if (event.matches) {
      setMenuOpen(false);
    }
  });
}

// ---------- Счётчик корзины в шапке ----------

function updateCartCounters() {
  if (typeof cart === 'undefined') {
    return;
  }
  const count = cart.getCount();
  document.querySelectorAll('[data-cart-count]').forEach((counter) => {
    counter.textContent = String(count);
    counter.classList.toggle('cart-link__count--empty', count === 0);
  });
  document.querySelectorAll('.cart-link').forEach((link) => {
    link.setAttribute('aria-label', `Корзина: ${count} ${pluralize(count, 'товар', 'товара', 'товаров')}`);
  });
}

// ---------- Инициализация ----------

initTheme();
initMenu();
document.addEventListener('DOMContentLoaded', updateCartCounters);
