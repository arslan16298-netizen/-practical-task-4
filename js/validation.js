// validation.js — проверка форм (заказ, обратный звонок, «Написать нам»).
// Ошибки выводятся под полями и в блоке над формой — без alert().
// Работает для каждой формы с атрибутом data-validate.

// Правило проверки для каждого поля по его name. Функция возвращает текст ошибки или ''.
const VALIDATORS = {
  name(value) {
    const text = value.trim();
    if (!text) return 'Введите имя.';
    if (text.length < 2) return 'Имя должно быть не короче 2 символов.';
    if (!/^[A-Za-zА-Яа-яЁё\s-]+$/.test(text)) return 'Имя может содержать только буквы, пробел и дефис.';
    return '';
  },
  email(value) {
    const text = value.trim();
    if (!text) return 'Введите электронную почту.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text)) return 'Проверьте адрес: он должен выглядеть как name@mail.ru.';
    return '';
  },
  phone(value) {
    const digits = value.replace(/\D/g, '');
    if (!digits) return 'Введите номер телефона.';
    const isValid = digits.length === 10 || (digits.length === 11 && /^[78]/.test(digits));
    return isValid ? '' : 'Номер должен содержать 10 цифр после +7, например +7 900 000-00-00.';
  },
  product(value) {
    return value ? '' : 'Выберите товар или тему обращения.';
  },
  quantity(value) {
    const number = Number(value);
    return Number.isInteger(number) && number >= 1 && number <= 10 ? '' : 'Количество — целое число от 1 до 10.';
  },
  comment(value) {
    return value.length <= 500 ? '' : 'Комментарий — не длиннее 500 символов.';
  },
  message(value) {
    const length = value.trim().length;
    if (!length) return 'Напишите сообщение.';
    return length < 10 ? `Сообщение слишком короткое: ещё ${10 - length} симв.` : '';
  },
  agreement(value, field) {
    return field.checked ? '' : 'Нужно согласие на обработку данных, иначе мы не сможем связаться с вами.';
  },
};

// Блок для текста ошибки под полем: создаётся один раз и связывается с полем через aria-describedby
function getErrorElement(field) {
  const errorId = `${field.id}-error`;
  let error = document.getElementById(errorId);
  if (!error) {
    error = createElement('p', 'field-error');
    error.id = errorId;
    const wrapper = field.closest('.order-form__field') ?? field.parentElement;
    wrapper.append(error);
    const describedBy = field.getAttribute('aria-describedby');
    field.setAttribute('aria-describedby', describedBy ? `${describedBy} ${errorId}` : errorId);
  }
  return error;
}

function validateField(field) {
  const validator = VALIDATORS[field.name];
  if (!validator) return true;

  const message = validator(field.value, field);
  const error = getErrorElement(field);
  error.textContent = message;
  error.hidden = !message;

  field.classList.toggle('is-invalid', Boolean(message));
  field.classList.toggle('is-valid', !message && field.type !== 'checkbox' && field.value !== '');
  if (message) {
    field.setAttribute('aria-invalid', 'true');
  } else {
    field.removeAttribute('aria-invalid');
  }
  return !message;
}

function getFormMessage(form) {
  let box = form.querySelector('.form-message');
  if (!box) {
    box = createElement('div', 'form-message');
    box.hidden = true;
    box.tabIndex = -1;
    form.prepend(box);
  }
  return box;
}

function showFormMessage(form, text, type) {
  const box = getFormMessage(form);
  box.textContent = text;
  box.className = `form-message form-message--${type}`;
  box.setAttribute('role', type === 'error' ? 'alert' : 'status');
  box.hidden = false;
}

function clearFormState(form) {
  form.querySelectorAll('.field-error').forEach((error) => {
    error.textContent = '';
    error.hidden = true;
  });
  form.querySelectorAll('.is-invalid, .is-valid').forEach((field) => field.classList.remove('is-invalid', 'is-valid'));
  form.querySelectorAll('[aria-invalid]').forEach((field) => field.removeAttribute('aria-invalid'));
  const box = form.querySelector('.form-message');
  if (box) box.hidden = true;
  delete form.dataset.submitted;
}

// Имитация отправки: сервера нет, поэтому ждём 0,8 с и показываем результат
function fakeSend(form) {
  const button = form.querySelector('[type="submit"]');
  const buttonText = button.textContent;
  button.disabled = true;
  button.textContent = 'Отправляем…';
  form.setAttribute('aria-busy', 'true');

  return new Promise((resolve) => {
    setTimeout(() => {
      button.disabled = false;
      button.textContent = buttonText;
      form.removeAttribute('aria-busy');
      resolve();
    }, 800);
  });
}

function handleSuccess(form) {
  const name = form.elements.name?.value.trim() ?? '';
  const successTarget = form.dataset.success ? document.getElementById(form.dataset.success) : null;
  const fromCart = form.elements.product?.value === 'cart';

  form.reset();
  clearFormState(form);

  // Формы в модальных окнах: закрываем окно с формой и показываем окно с подтверждением
  if (successTarget?.tagName === 'DIALOG') {
    form.closest('dialog')?.close();
    successTarget.showModal();
    return;
  }

  // Форма заказа: сообщение прямо на странице
  const orderNumber = Math.floor(1000 + Math.random() * 9000);
  showFormMessage(form,
    `Спасибо, ${name}! Заявка № ${orderNumber} подготовлена. Это учебный проект: данные никуда не отправлены, `
    + 'в настоящем магазине менеджер перезвонил бы в течение 30 минут.', 'success');
  getFormMessage(form).focus();

  if (fromCart && typeof cart !== 'undefined') {
    cart.clear();
    renderOrderSummary();
  }
}

document.querySelectorAll('form[data-validate]').forEach((form) => {
  // Отключаем встроенные подсказки браузера: ошибки показывает наш код.
  // Без JavaScript атрибут не ставится, и работает обычная HTML-валидация.
  form.noValidate = true;
  const fields = [...form.elements].filter((field) => VALIDATORS[field.name]);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    form.dataset.submitted = 'true';

    const invalidFields = fields.filter((field) => !validateField(field));
    if (invalidFields.length) {
      const count = invalidFields.length;
      showFormMessage(form, `Форма не отправлена: ${count} ${pluralize(count, 'поле заполнено', 'поля заполнены', 'полей заполнено')} с ошибкой. Исправьте выделенные поля.`, 'error');
      invalidFields[0].focus();
      return;
    }

    getFormMessage(form).hidden = true;
    await fakeSend(form);
    handleSuccess(form);
  });

  // До первой попытки отправки проверяем поле, когда пользователь из него ушёл (и что-то ввёл),
  // после попытки — сразу при вводе, чтобы ошибка исчезала, как только поле исправлено.
  form.addEventListener('focusout', (event) => {
    const field = event.target;
    if (VALIDATORS[field.name] && (field.value || form.dataset.submitted)) {
      validateField(field);
    }
  });

  form.addEventListener('input', (event) => {
    if (form.dataset.submitted || event.target.classList.contains('is-invalid')) {
      validateField(event.target);
    }
  });

  form.addEventListener('change', (event) => {
    if (event.target.type === 'checkbox' || event.target.tagName === 'SELECT') {
      if (form.dataset.submitted) validateField(event.target);
    }
  });

  form.addEventListener('reset', () => {
    clearFormState(form);
    // После очистки формы возвращаем выбор «Товары из корзины», если корзина не пуста
    setTimeout(() => {
      if (typeof renderOrderSummary === 'function') renderOrderSummary();
      updateCommentCounter();
    });
  });
});

// Счётчик символов комментария
const commentField = document.querySelector('#order-comment');
const commentHint = document.querySelector('#order-comment-hint');

function updateCommentCounter() {
  if (!commentField || !commentHint) return;
  const left = 500 - commentField.value.length;
  commentHint.textContent = `Осталось ${left} ${pluralize(left, 'символ', 'символа', 'символов')} из 500.`;
}

if (commentField) {
  commentField.addEventListener('input', updateCommentCounter);
  updateCommentCounter();
}
