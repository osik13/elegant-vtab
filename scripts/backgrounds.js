const KEY = 'elegantBackground';
const allowed = new Set(['gradient']);
let state = { type: 'gradient', intensity: 50 };

export function getBackgroundSettings() {
  return state;
}

export async function initBackgrounds() {
  const bg = document.getElementById('dynamicBg');
  const select = document.getElementById('backgroundSelect');

  const saved = await chrome.storage.local.get(KEY);
  state = saved[KEY] || state;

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
