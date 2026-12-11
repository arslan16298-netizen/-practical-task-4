// product.js — страница товара product.html?id=N.
// Вместо девяти статей в HTML (как в КР №1–3) страница строится из data.js:
// id берётся из адреса, данные товара выводятся через createElement и textContent.

const productRoot = document.querySelector('#product-root');

function getProductIdFromUrl() {
  const id = Number(new URLSearchParams(location.search).get('id'));
  // Без параметра показываем товар недели — первый в каталоге
  return Number.isInteger(id) && id > 0 ? id : products[0].id;
}

function createBreadcrumbs(product) {
  const nav = createElement('nav', 'breadcrumbs');
  nav.setAttribute('aria-label', 'Хлебные крошки');
  const list = createElement('ol', 'breadcrumbs__list');

  const links = [['index.html', 'Главная'], ['catalog.html', 'Каталог'],
    [`catalog.html?category=${product.category}`, CATEGORIES[product.category]]];
  links.forEach(([href, text]) => {
    const item = createElement('li', 'breadcrumbs__item');
    const link = createElement('a', 'breadcrumbs__link', text);
    link.href = href;
    item.append(link);
    list.append(item);
  });

  const current = createElement('li', 'breadcrumbs__item', product.title);
  current.setAttribute('aria-current', 'page');
  list.append(current);
  nav.append(list);
  return nav;
}

function createSpecTable(product) {
  // Роли сохраняют смысл таблицы, когда на телефоне строки показаны карточками (КР №3)
  const table = createElement('table', 'spec-table spec-table--cards');
  table.setAttribute('role', 'table');
  table.append(createElement('caption', 'spec-table__caption', `Характеристики ${product.title}`));

  const thead = createElement('thead');
  thead.setAttribute('role', 'rowgroup');
  const headRow = createElement('tr');
  headRow.setAttribute('role', 'row');
  ['Параметр', 'Значение'].forEach((text) => {
    const th = createElement('th', '', text);
    th.scope = 'col';
    th.setAttribute('role', 'columnheader');
    headRow.append(th);
  });
  thead.append(headRow);

  const tbody = createElement('tbody');
  tbody.setAttribute('role', 'rowgroup');
  product.specs.forEach(([name, value]) => {
    const row = createElement('tr');
    row.setAttribute('role', 'row');
    const th = createElement('th', '', name);
    th.scope = 'row';
    th.setAttribute('role', 'rowheader');
    const td = createElement('td', '', value);
    td.setAttribute('role', 'cell');
    row.append(th, td);
    tbody.append(row);
  });

  table.append(thead, tbody);
  return table;
}

function createBuyBlock(product) {
  const form = createElement('form', 'buy-box');
  form.setAttribute('aria-label', 'Добавить в корзину');

  if (!product.isAvailable) {
    const note = createElement('p', 'buy-box__note', 'Товара сейчас нет на складе. Оставьте заявку — сообщим о поступлении.');
    const link = createElement('a', 'button', 'Узнать о поступлении');
    link.href = 'order.html';
    form.append(note, link);
    return form;
  }

  const field = createElement('div', 'buy-box__field');
  const label = createElement('label', 'order-form__label', 'Количество');
  label.htmlFor = 'buy-quantity';
  const input = createElement('input', 'order-form__input buy-box__input');
  input.type = 'number';
  input.id = 'buy-quantity';
  input.name = 'quantity';
  input.min = '1';
  input.max = String(MAX_QUANTITY);
  input.value = '1';
  field.append(label, input);

  const submit = createElement('button', 'button', 'В корзину');
  submit.type = 'submit';
  const toCart = createElement('a', 'button button--secondary', 'Перейти в корзину');
  toCart.href = 'cart.html';

  const actions = createElement('div', 'button-group');
  actions.append(submit, toCart);
  form.append(field, actions);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const quantity = Math.round(Number(input.value));
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      input.setAttribute('aria-invalid', 'true');
      showToast(`Количество — от 1 до ${MAX_QUANTITY}`, 'error');
      input.focus();
      return;
    }
    input.removeAttribute('aria-invalid');
    addToCart(product.id, quantity);
  });
  return form;
}

function renderProduct(product) {
  document.title = `${product.title} — Разъём`;

  const article = createElement('article', 'product-detail');
  article.setAttribute('aria-labelledby', 'product-title');

  const top = createElement('div', 'product-detail__top');

  const gallery = createElement('div', 'product-detail__gallery');
  const badgeText = product.isAvailable ? product.badge : 'Нет в наличии';
  if (badgeText) {
    const modifier = product.isAvailable ? BADGE_MODIFIERS[badgeText] : 'out';
    gallery.append(createElement('span', `product-card__badge product-card__badge--${modifier}`, badgeText));
  }
  gallery.append(createProductPicture(product, {
    sizes: '(max-width: 1023px) calc(100vw - 32px), 600px',
    className: 'product-detail__image',
    lazy: false,
  }));

  const summary = createElement('div', 'product-detail__summary');
  const title = createElement('h1', '', product.title);
  title.id = 'product-title';

  const price = createElement('p', 'product-detail__price');
  if (product.isAvailable) {
    price.textContent = formatPrice(product.price);
    if (product.oldPrice) {
      price.classList.add('product-detail__price--sale');
      const old = createElement('s', 'product-detail__old-price');
      old.append(createElement('span', 'visually-hidden', 'Старая цена: '), formatPrice(product.oldPrice));
      price.append(' ', old);
    }
  } else {
    price.textContent = formatPrice(product.price);
    price.classList.add('product-detail__price--muted');
  }

  const stock = createElement('p', 'product-detail__stock',
    product.isAvailable ? 'В наличии, доставка завтра' : 'Нет в наличии');
  if (!product.isAvailable) stock.classList.add('product-detail__stock--out');

  const rating = createElement('p', 'product-detail__rating',
    `★ ${product.rating.toFixed(1)} · ${product.reviews} ${pluralize(product.reviews, 'отзыв', 'отзыва', 'отзывов')}`);

  const features = createElement('ul', 'product-detail__features');
  product.features.forEach((text) => features.append(createElement('li', 'product-detail__feature', text)));

  summary.append(
    createElement('p', 'product-detail__category', CATEGORIES[product.category]),
    title, rating, price, stock,
    createElement('p', 'product-detail__lead', product.lead),
    features,
    createBuyBlock(product),
  );
  top.append(gallery, summary);

  const info = createElement('div', 'product-detail__info');
  const description = createElement('section', 'product-detail__description');
  description.setAttribute('aria-labelledby', 'product-about');
  const aboutTitle = createElement('h2', '', 'Описание');
  aboutTitle.id = 'product-about';
  description.append(aboutTitle);
  product.description.forEach((text) => description.append(createElement('p', '', text)));
  info.append(description, createSpecTable(product));

  article.append(createBreadcrumbs(product), top, info);
  productRoot.replaceChildren(article);

  // Похожие товары — та же категория, без текущего
  const related = products.filter((item) => item.category === product.category && item.id !== product.id);
  const relatedSection = document.querySelector('#related');
  if (related.length && relatedSection) {
    renderProductCards(relatedSection.querySelector('.product-grid'), related.slice(0, 3));
    relatedSection.hidden = false;
  }
}

function renderNotFound() {
  document.title = 'Товар не найден — Разъём';
  const box = createElement('div', 'catalog-empty');
  const link = createElement('a', 'button', 'Перейти в каталог');
  link.href = 'catalog.html';
  box.append(
    createElement('h1', 'catalog-empty__title', 'Товар не найден'),
    createElement('p', 'catalog-empty__text', 'Возможно, ссылка устарела или товар убрали из каталога.'),
    link,
  );
  productRoot.replaceChildren(box);
}

if (productRoot) {
  const product = findProduct(getProductIdFromUrl());
  if (product) {
    renderProduct(product);
  } else {
    renderNotFound();
  }

  document.querySelector('#related .product-grid')?.addEventListener('click', handleCardActions);
}
