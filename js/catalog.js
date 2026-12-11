// catalog.js — карточки товаров: генерация через DOM, поиск, фильтрация, сортировка,
// пустое состояние, избранное и кнопки «В корзину».
// Работает на catalog.html (весь каталог) и index.html (популярные товары).

const CARD_SIZES = '(max-width: 599px) calc(100vw - 32px), (max-width: 1023px) calc(50vw - 36px), 300px';
const BADGE_MODIFIERS = { 'Хит': 'hit', 'Новинка': 'new', 'Скидка': 'sale' };

// ---------- Карточка товара ----------

function createProductCard(product) {
  const card = createElement('article', 'product-card');
  card.dataset.id = String(product.id);
  if (product.oldPrice) card.classList.add('product-card--sale');
  if (product.badge === 'Хит') card.classList.add('product-card--hit');
  if (!product.isAvailable) card.classList.add('product-card--out-of-stock');

  // Метка: «Нет в наличии» важнее остальных
  const badgeText = product.isAvailable ? product.badge : 'Нет в наличии';
  if (badgeText) {
    const modifier = product.isAvailable ? BADGE_MODIFIERS[badgeText] : 'out';
    card.append(createElement('span', `product-card__badge product-card__badge--${modifier}`, badgeText));
  }

  // Кнопка «Избранное»: aria-pressed сообщает состояние экранному диктору
  const isFavorite = favorites.has(product.id);
  const favButton = createElement('button', 'product-card__fav', isFavorite ? '♥' : '♡');
  favButton.type = 'button';
  favButton.dataset.action = 'favorite';
  favButton.setAttribute('aria-pressed', String(isFavorite));
  favButton.setAttribute('aria-label', `В избранное: ${product.title}`);
  card.append(favButton);

  card.append(createProductPicture(product, { sizes: CARD_SIZES, className: 'product-card__image' }));

  const body = createElement('div', 'product-card__body');
  const category = createElement('p', 'product-card__category', CATEGORIES[product.category]);
  const title = createElement('h3', 'product-card__title');
  const link = createElement('a', 'product-card__link', product.title);
  link.href = `product.html?id=${product.id}`;
  title.append(link);

  const rating = createElement('p', 'product-card__rating');
  rating.append(
    createElement('span', 'product-card__stars', `★ ${product.rating.toFixed(1)}`),
    createElement('span', 'product-card__reviews', `${product.reviews} ${pluralize(product.reviews, 'отзыв', 'отзыва', 'отзывов')}`),
  );

  const description = createElement('p', 'product-card__description', product.short);

  const footer = createElement('div', 'product-card__footer');
  const price = createElement('p', 'product-card__price');
  if (product.isAvailable) {
    price.textContent = formatPrice(product.price);
    if (product.oldPrice) {
      const old = createElement('s', 'product-card__old-price');
      old.append(createElement('span', 'visually-hidden', 'Старая цена: '), formatPrice(product.oldPrice));
      price.append(' ', old);
    }
  } else {
    price.textContent = 'Нет в наличии';
  }

  const buyButton = createElement('button', 'button button--small product-card__button');
  buyButton.type = 'button';
  buyButton.dataset.action = 'add-to-cart';
  if (product.isAvailable) {
    buyButton.textContent = 'В корзину';
    buyButton.setAttribute('aria-label', `В корзину: ${product.title}`);
  } else {
    buyButton.textContent = 'Нет в наличии';
    buyButton.disabled = true;
  }

  footer.append(price, buyButton);
  body.append(category, title, rating, description, footer);
  card.append(body);
  return card;
}

function renderProductCards(container, list) {
  // replaceChildren очищает контейнер и вставляет новые карточки за одну операцию
  container.replaceChildren(...list.map(createProductCard));
}

// Один обработчик на контейнер карточек (делегирование событий):
// работает и для карточек, созданных позже при фильтрации.
function handleCardActions(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const id = Number(button.closest('.product-card').dataset.id);

  if (button.dataset.action === 'add-to-cart') {
    addToCart(id);
  }

  if (button.dataset.action === 'favorite') {
    const isFavorite = favorites.toggle(id);
    button.textContent = isFavorite ? '♥' : '♡';
    button.setAttribute('aria-pressed', String(isFavorite));
    showToast(isFavorite ? 'Добавлено в избранное' : 'Убрано из избранного');
    // Если включён фильтр «Только избранное», карточка должна исчезнуть
    if (catalogState.onlyFavorites) renderCatalog();
  }
}

// ---------- Каталог ----------

const catalogGrid = document.querySelector('#catalog-grid');
const filtersForm = document.querySelector('#filters-form');

const catalogState = {
  search: '',
  category: 'all',
  sort: 'default',
  onlySale: false,
  onlyStock: false,
  onlyFavorites: false,
};

const SORTERS = {
  default: (a, b) => a.id - b.id,
  'price-asc': (a, b) => a.price - b.price,
  'price-desc': (a, b) => b.price - a.price,
  title: (a, b) => a.title.localeCompare(b.title, 'ru'),
  rating: (a, b) => b.rating - a.rating,
};

function getVisibleProducts() {
  const query = catalogState.search.trim().toLowerCase();

  const filtered = products.filter((product) => {
    if (query && !product.title.toLowerCase().includes(query)) return false;
    if (catalogState.category !== 'all' && product.category !== catalogState.category) return false;
    if (catalogState.onlySale && !product.oldPrice) return false;
    if (catalogState.onlyStock && !product.isAvailable) return false;
    if (catalogState.onlyFavorites && !favorites.has(product.id)) return false;
    return true;
  });

  // sort() меняет массив, поэтому сортируем копию: исходный порядок products не нарушается
  return [...filtered].sort(SORTERS[catalogState.sort]);
}

// Расширенное пустое состояние: объяснение, какие условия мешают, и быстрые действия
function createEmptyState() {
  const box = createElement('div', 'catalog-empty');
  box.append(
    createElement('p', 'catalog-empty__icon', '⌕'),
    createElement('h3', 'catalog-empty__title', 'Ничего не нашлось'),
  );

  const reasons = [];
  if (catalogState.search.trim()) reasons.push(`название содержит «${catalogState.search.trim()}»`);
  if (catalogState.category !== 'all') reasons.push(`категория «${CATEGORIES[catalogState.category]}»`);
  if (catalogState.onlySale) reasons.push('только со скидкой');
  if (catalogState.onlyStock) reasons.push('только в наличии');
  if (catalogState.onlyFavorites) reasons.push('только избранное');
  box.append(createElement('p', 'catalog-empty__text', `Нет товаров, для которых одновременно: ${reasons.join(', ')}.`));

  const actions = createElement('div', 'button-group');
  const reset = createElement('button', 'button button--small', 'Сбросить фильтры');
  reset.type = 'button';
  reset.addEventListener('click', resetFilters);
  actions.append(reset);

  if (catalogState.search.trim()) {
    const clearSearch = createElement('button', 'button button--small button--secondary', 'Очистить поиск');
    clearSearch.type = 'button';
    clearSearch.addEventListener('click', () => {
      document.querySelector('#search').value = '';
      catalogState.search = '';
      renderCatalog();
      document.querySelector('#search').focus();
    });
    actions.append(clearSearch);
  }

  const contacts = createElement('a', 'button button--small button--secondary', 'Спросить консультанта');
  contacts.href = 'contacts.html';
  actions.append(contacts);

  box.append(actions);
  return box;
}

function renderCatalog() {
  const list = getVisibleProducts();
  renderProductCards(catalogGrid, list);

  const empty = document.querySelector('#catalog-empty');
  empty.replaceChildren();
  if (list.length === 0) {
    empty.append(createEmptyState());
  }

  document.querySelector('#catalog-count').textContent = String(list.length);
  updateCategoryCounts();
  saveStateToUrl();
}

// Количество товаров в каждой категории с учётом остальных фильтров
function updateCategoryCounts() {
  document.querySelectorAll('[data-category-count]').forEach((counter) => {
    const category = counter.dataset.categoryCount;
    const query = catalogState.search.trim().toLowerCase();
    const count = products.filter((product) =>
      (category === 'all' || product.category === category)
      && (!query || product.title.toLowerCase().includes(query))
      && (!catalogState.onlySale || product.oldPrice)
      && (!catalogState.onlyStock || product.isAvailable)
      && (!catalogState.onlyFavorites || favorites.has(product.id))).length;
    counter.textContent = String(count);
  });
}

// Состояние фильтров в адресе: ссылкой catalog.html?category=audio можно поделиться,
// а плитки разделов на главной ведут сразу в нужную категорию.
function saveStateToUrl() {
  const params = new URLSearchParams();
  if (catalogState.search.trim()) params.set('q', catalogState.search.trim());
  if (catalogState.category !== 'all') params.set('category', catalogState.category);
  if (catalogState.sort !== 'default') params.set('sort', catalogState.sort);
  const query = params.toString();
  history.replaceState(null, '', query ? `?${query}` : location.pathname);
}

function readStateFromUrl() {
  const params = new URLSearchParams(location.search);
  const category = params.get('category');
  const sort = params.get('sort');
  if (category && CATEGORIES[category]) catalogState.category = category;
  if (sort && SORTERS[sort]) catalogState.sort = sort;
  catalogState.search = params.get('q') ?? '';
}

function syncControls() {
  document.querySelector('#search').value = catalogState.search;
  document.querySelector('#sort').value = catalogState.sort;
  const radio = filtersForm.querySelector(`input[name="category"][value="${catalogState.category}"]`);
  if (radio) radio.checked = true;
  document.querySelector('#filter-sale').checked = catalogState.onlySale;
  document.querySelector('#filter-stock').checked = catalogState.onlyStock;
  document.querySelector('#filter-favorites').checked = catalogState.onlyFavorites;
}

function resetFilters() {
  Object.assign(catalogState, {
    search: '', category: 'all', sort: 'default', onlySale: false, onlyStock: false, onlyFavorites: false,
  });
  syncControls();
  renderCatalog();
  document.querySelector('#search').focus();
}

if (catalogGrid && filtersForm) {
  readStateFromUrl();
  syncControls();
  renderCatalog();

  // Поиск — событие input: список обновляется при каждом вводе символа
  document.querySelector('#search').addEventListener('input', (event) => {
    catalogState.search = event.target.value;
    renderCatalog();
  });

  // Enter в поле поиска не перезагружает страницу
  document.querySelector('#search-form').addEventListener('submit', (event) => event.preventDefault());

  document.querySelector('#sort').addEventListener('change', (event) => {
    catalogState.sort = event.target.value;
    renderCatalog();
  });

  // Категории и флажки — событие change на форме фильтров (всплывает от любого поля)
  filtersForm.addEventListener('change', (event) => {
    const field = event.target;
    if (field.name === 'category') catalogState.category = field.value;
    if (field.id === 'filter-sale') catalogState.onlySale = field.checked;
    if (field.id === 'filter-stock') catalogState.onlyStock = field.checked;
    if (field.id === 'filter-favorites') catalogState.onlyFavorites = field.checked;
    renderCatalog();
  });

  filtersForm.addEventListener('reset', (event) => {
    event.preventDefault();
    resetFilters();
  });

  catalogGrid.addEventListener('click', handleCardActions);
}

// ---------- Популярные товары на главной и похожие на странице товара ----------

document.querySelectorAll('[data-products]').forEach((container) => {
  let list = [];
  if (container.dataset.products === 'popular') {
    // Хиты и товары с высоким рейтингом, сначала лучшие
    list = [...products]
      .filter((product) => product.isAvailable && (product.badge === 'Хит' || product.rating >= 4.8))
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 4);
  }
  renderProductCards(container, list);
  container.addEventListener('click', handleCardActions);
});
