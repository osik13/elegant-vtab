const KEY = 'elegantBackground';
const allowed = new Set(['gradient']);

export async function initBackgrounds() {
  const bg = document.getElementById('dynamicBg');
  const select = document.getElementById('backgroundSelect');

  const saved = await chrome.storage.local.get(KEY);
  const state = saved[KEY] || { type: 'gradient', intensity: 50 };

  // Старый эффект дождя удалён; при обновлении заменяем его спокойным градиентом.
  if (!allowed.has(state.type)) state.type = 'gradient';

  function apply() {
    bg.className = 'dynamic-bg';
    bg.dataset.effect = state.type;
    bg.replaceChildren();

    if (select) select.value = 'gradient';
  }

  apply();
  // Сохраняем миграцию старой настройки дождя, чтобы она не возвращалась.
  await chrome.storage.local.set({ [KEY]: state });

  select?.addEventListener('change', () => {
    state.type = allowed.has(select.value) ? select.value : 'gradient';
    delete state.data;
    apply();
    chrome.storage.local.set({ [KEY]: state });
  });

}
