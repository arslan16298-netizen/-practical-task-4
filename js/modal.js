// modal.js — открытие и закрытие модальных окон <dialog>.
// Кнопка с data-dialog-open="id" открывает окно, элемент с data-dialog-close закрывает.
// Escape и возврат фокуса на кнопку открытия встроены в <dialog>.

function openDialog(id) {
  const dialog = document.getElementById(id);
  if (dialog && !dialog.open) {
    dialog.showModal();
  }
}

document.querySelectorAll('[data-dialog-open]').forEach((button) => {
  button.addEventListener('click', () => openDialog(button.dataset.dialogOpen));
});

document.querySelectorAll('dialog').forEach((dialog) => {
  dialog.addEventListener('click', (event) => {
    // Клик по кнопке закрытия или по затемнённому фону (сам элемент dialog)
    if (event.target.closest('[data-dialog-close]') || event.target === dialog) {
      dialog.close();
    }
  });
});
