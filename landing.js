const install = document.querySelector('#install');
const hint = document.querySelector('#hint');
let prompt = null;

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

window.addEventListener('beforeinstallprompt', (event) => {
  prompt = event;
  hint.textContent = 'Нажми «Установить приложение» — браузер предложит установку.';
});

window.addEventListener('appinstalled', () => {
  prompt = null;
  install.textContent = 'Приложение установлено';
  install.disabled = true;
  hint.textContent = 'Готово. Lava появится на главном экране.';
});

install.addEventListener('click', async () => {
  if (!prompt) {
    hint.textContent = 'Chrome: меню ⋮ → «Установить приложение» или «Добавить на главный экран». На iPhone: «Поделиться» → «На экран «Домой»».';
    return;
  }
  try {
    await prompt.prompt();
    const choice = await prompt.userChoice;
    prompt = null;
    hint.textContent = choice?.outcome === 'accepted'
      ? 'Установка началась. Lava появится на главном экране.'
      : 'Установка отменена. Можно нажать ещё раз.';
  } catch {
    hint.textContent = 'Chrome: меню ⋮ → «Установить приложение».';
  }
});
