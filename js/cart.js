// cart.js — корзина и избранное: хранение в localStorage, расчёт суммы через reduce,
// промокоды, доставка, страница cart.html и блок «Ваш заказ» на order.html.

const CART_KEY = 'razyom-cart';
const PROMO_KEY = 'razyom-promo';
const FAVORITES_KEY = 'razyom-favorites';
const MAX_QUANTITY = 10;
const DELIVERY_PRICE = 290;
const FREE_DELIVERY_FROM = 5000;

// Учебные промокоды
const PROMO_CODES = {
  RAZYOM10: { type: 'percent', value: 10, label: 'скидка 10%' },
  STUDENT500: { type: 'fixed', value: 500, minTotal: 3000, label: '500 ₽ на заказ от 3 000 ₽' },
};

const findProduct = (id) => products.find((product) => product.id === id);

// ---------- Модель корзины ----------

const cart = {
  // В хранилище лежат только id и количество: цены всегда берутся из data.js.
  // Неизвестные id и товары не в наличии отбрасываются.
  items: storage.get(CART_KEY, []).filter((item) => findProduct(item.id)?.isAvailable),
  promoCode: storage.get(PROMO_KEY, null),

  save() {
    storage.set(CART_KEY, this.items);
    storage.set(PROMO_KEY, this.promoCode);
    updateCartCounters();
  },

  add(id, quantity = 1) {
    const product = findProduct(id);
    if (!product || !product.isAvailable) {
      return false;
    }
    const item = this.items.find((entry) => entry.id === id);
    if (item) {
      item.quantity = Math.min(item.quantity + quantity, MAX_QUANTITY);
    } else {
      this.items.push({ id, quantity: Math.min(quantity, MAX_QUANTITY) });
    }
    this.save();
    return true;
  },

  setQuantity(id, quantity) {
    const item = this.items.find((entry) => entry.id === id);
    if (!item) {
      return;
    }
    if (quantity < 1) {
      this.remove(id);
      return;
    }
    item.quantity = Math.min(quantity, MAX_QUANTITY);
    this.save();
  },

  remove(id) {
    this.items = this.items.filter((entry) => entry.id !== id);
    this.save();
  },

  clear() {
    this.items = [];
    this.promoCode = null;
    this.save();
  },

  // Строки корзины вместе с данными товара
  getLines() {
    return this.items.map((item) => {
      const product = findProduct(item.id);
      return { product, quantity: item.quantity, sum: product.price * item.quantity };
    });
  },

  getCount() {
    return this.items.reduce((total, item) => total + item.quantity, 0);
  },

  getSubtotal() {
    return this.getLines().reduce((total, line) => total + line.sum, 0);
  },

  getDiscount(subtotal) {
    const promo = PROMO_CODES[this.promoCode];
    if (!promo) return 0;
    if (promo.minTotal && subtotal < promo.minTotal) return 0;
    if (promo.type === 'percent') return Math.round((subtotal * promo.value) / 100);
    return Math.min(promo.value, subtotal);
  },

  getDelivery(sumAfterDiscount) {
    if (sumAfterDiscount === 0) return 0;
    return sumAfterDiscount >= FREE_DELIVERY_FROM ? 0 : DELIVERY_PRICE;
  },

  getTotals() {
    const subtotal = this.getSubtotal();
    const discount = this.getDiscount(subtotal);
    const delivery = this.getDelivery(subtotal - discount);
    return { subtotal, discount, delivery, total: subtotal - discount + delivery };
  },
};

// ---------- Избранное ----------

const favorites = {
  ids: storage.get(FAVORITES_KEY, []).filter((id) => findProduct(id)),

  has(id) {
    return this.ids.includes(id);
  },

  toggle(id) {
    this.ids = this.has(id) ? this.ids.filter((item) => item !== id) : [...this.ids, id];
    storage.set(FAVORITES_KEY, this.ids);
    return this.has(id);
  },
};

// Добавление в корзину с уведомлением — используется в каталоге и на странице товара
function addToCart(id, quantity = 1) {
  const product = findProduct(id);
  if (cart.add(id, quantity)) {
    showToast(`«${product.title}» в корзине`);
  } else {
    showToast('Этого товара сейчас нет в наличии', 'error');
  }
}

// ---------- Страница cart.html ----------

const cartList = document.querySelector('#cart-list');

function createQuantityControl(line) {
  const { product, quantity } = line;
  const wrapper = createElement('div', 'quantity');

  const minus = createElement('button', 'quantity__button', '−');
  minus.type = 'button';
  minus.dataset.action = 'decrease';
  minus.setAttribute('aria-label', `Уменьшить количество: ${product.title}`);

  const input = createElement('input', 'quantity__input');
  input.type = 'number';
  input.min = '1';
  input.max = String(MAX_QUANTITY);
  input.value = String(quantity);
  input.dataset.action = 'quantity';
  input.setAttribute('aria-label', `Количество: ${product.title}`);

  const plus = createElement('button', 'quantity__button', '+');
  plus.type = 'button';
  plus.dataset.action = 'increase';
  plus.disabled = quantity >= MAX_QUANTITY;
  plus.setAttribute('aria-label', `Увеличить количество: ${product.title}`);

  wrapper.append(minus, input, plus);
  return wrapper;
}

function createCartItem(line) {
  const { product, quantity, sum } = line;
  const item = createElement('li', 'cart-item');
  item.dataset.id = String(product.id);

  const image = createElement('div', 'cart-item__image');
  image.append(createProductPicture(product, { sizes: '96px' }));

  const info = createElement('div', 'cart-item__info');
  const category = createElement('p', 'cart-item__category', CATEGORIES[product.category]);
  const title = createElement('a', 'cart-item__title', product.title);
  title.href = `product.html?id=${product.id}`;
  const price = createElement('p', 'cart-item__price', `${formatPrice(product.price)} за шт.`);
  info.append(category, title, price);

  const total = createElement('p', 'cart-item__sum', formatPrice(sum));
  total.setAttribute('aria-label', `Сумма: ${formatPrice(sum)}`);

  const remove = createElement('button', 'cart-item__remove', '×');
  remove.type = 'button';
  remove.dataset.action = 'remove';
  remove.setAttribute('aria-label', `Удалить из корзины: ${product.title}`);

  item.append(image, info, createQuantityControl({ product, quantity }), total, remove);
  return item;
}

function setRow(id, value) {
  const row = document.getElementById(id);
  if (row) row.textContent = value;
}

function renderCartPage() {
  if (!cartList) return;

  const lines = cart.getLines();
  const isEmpty = lines.length === 0;

  cartList.replaceChildren(...lines.map(createCartItem));
  document.querySelector('#cart-empty').hidden = !isEmpty;
  document.querySelector('#cart-content').hidden = isEmpty;
  if (isEmpty) return;

  const count = cart.getCount();
  const { subtotal, discount, delivery, total } = cart.getTotals();
  setRow('cart-count-label', `Товары (${count} ${pluralize(count, 'товар', 'товара', 'товаров')})`);
  setRow('cart-subtotal', formatPrice(subtotal));
  setRow('cart-discount', discount ? `−${formatPrice(discount)}` : '0 ₽');
  setRow('cart-delivery', delivery ? formatPrice(delivery) : 'Бесплатно');
  setRow('cart-total', formatPrice(total));

  // Подсказка о бесплатной доставке
  const hint = document.querySelector('#cart-delivery-hint');
  const left = FREE_DELIVERY_FROM - (subtotal - discount);
  hint.textContent = left > 0
    ? `Добавьте товаров ещё на ${formatPrice(left)} — и доставка курьером будет бесплатной.`
    : 'Доставка курьером по Москве — бесплатно.';
  hint.classList.toggle('cart-summary__hint--done', left <= 0);

  document.querySelector('#promo-input').value = cart.promoCode ?? '';
}

function showPromoMessage(text, isError) {
  const message = document.querySelector('#promo-message');
  message.textContent = text;
  message.classList.toggle('form-message--error', isError);
  message.classList.toggle('form-message--success', !isError);
}

if (cartList) {
  renderCartPage();

  // Делегирование событий: один обработчик на весь список вместо обработчика на каждой кнопке
  cartList.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const id = Number(button.closest('.cart-item').dataset.id);
    const item = cart.items.find((entry) => entry.id === id);

    if (button.dataset.action === 'increase') cart.setQuantity(id, item.quantity + 1);
    if (button.dataset.action === 'decrease') cart.setQuantity(id, item.quantity - 1);
    if (button.dataset.action === 'remove') {
      cart.remove(id);
      showToast(`«${findProduct(id).title}» удалён из корзины`);
    }
    renderCartPage();

    // После перерисовки возвращаем фокус на ту же кнопку в той же строке
    const sameButton = cartList.querySelector(`.cart-item[data-id="${id}"] [data-action="${button.dataset.action}"]`);
    (sameButton && !sameButton.disabled ? sameButton : document.querySelector('#cart-title'))?.focus();
  });

  cartList.addEventListener('change', (event) => {
    if (event.target.dataset.action !== 'quantity') return;
    const id = Number(event.target.closest('.cart-item').dataset.id);
    const quantity = Math.round(Number(event.target.value));
    cart.setQuantity(id, Number.isFinite(quantity) ? quantity : 1);
    renderCartPage();
  });

  document.querySelector('#promo-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const code = document.querySelector('#promo-input').value.trim().toUpperCase();
    const promo = PROMO_CODES[code];

    if (!code) {
      cart.promoCode = null;
      showPromoMessage('Промокод удалён.', false);
    } else if (!promo) {
      showPromoMessage('Такого промокода нет. Попробуйте RAZYOM10.', true);
      return;
    } else if (promo.minTotal && cart.getSubtotal() < promo.minTotal) {
      showPromoMessage(`Промокод действует для заказа от ${formatPrice(promo.minTotal)}.`, true);
      return;
    } else {
      cart.promoCode = code;
      showPromoMessage(`Промокод ${code} применён: ${promo.label}.`, false);
    }
    cart.save();
    renderCartPage();
  });

  document.querySelector('#cart-clear').addEventListener('click', () => {
    cart.clear();
    renderCartPage();
    showToast('Корзина очищена');
    document.querySelector('#cart-title').focus();
  });
}

// ---------- Блок «Ваш заказ» на order.html ----------

function renderOrderSummary() {
  const box = document.querySelector('#order-cart');
  const select = document.querySelector('#order-product');
  if (!box || !select) return;

  const lines = cart.getLines();
  select.querySelector('option[value="cart"]')?.remove();

  if (lines.length === 0) {
    box.hidden = true;
    return;
  }

  const list = box.querySelector('.order-cart__list');
  list.replaceChildren(...lines.map(({ product, quantity, sum }) => {
    const li = createElement('li', 'order-cart__item');
    li.append(
      createElement('span', '', `${product.title} × ${quantity}`),
      createElement('span', 'order-cart__sum', formatPrice(sum)),
    );
    return li;
  }));

  const { discount, delivery, total } = cart.getTotals();
  const extra = [];
  if (discount) extra.push(`скидка ${formatPrice(discount)}`);
  extra.push(delivery ? `доставка ${formatPrice(delivery)}` : 'доставка бесплатно');
  box.querySelector('.order-cart__total').textContent = `Итого ${formatPrice(total)} (${extra.join(', ')})`;
  box.hidden = false;

  // В списке «Товар» появляется вариант «Товары из корзины», и он выбран
  const count = cart.getCount();
  const option = createElement('option', '', `Товары из корзины (${count} ${pluralize(count, 'товар', 'товара', 'товаров')})`);
  option.value = 'cart';
  select.prepend(option);
  select.value = 'cart';
}

renderOrderSummary();
