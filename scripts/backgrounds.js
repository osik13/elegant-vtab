import { STORAGE_KEYS } from './constants.js';
const allowed = new Set(['gradient']);
let state = { type: 'gradient', intensity: 50 };

export function getBackgroundSettings() {
  return state;
}

export async function initBackgrounds() {
  const bg = document.getElementById('dynamicBg');
  const select = document.getElementById('backgroundSelect');

  const saved = await chrome.storage.local.get(STORAGE_KEYS.BACKGROUND);
  state = saved[STORAGE_KEYS.BACKGROUND] || state;

  // Старый эффект дождя удалён; при обновлении заменяем его спокойным градиентом.
  if (!allowed.has(state.type)) {
    state.type = 'gradient';
    await chrome.storage.local.set({ [STORAGE_KEYS.BACKGROUND]: state });
  }

  function apply() {
    bg.className = 'dynamic-bg';
    bg.dataset.effect = state.type;
    bg.replaceChildren();

    if (select) select.value = 'gradient';
  }

  apply();

  select?.addEventListener('change', () => {
    state.type = allowed.has(select.value) ? select.value : 'gradient';
    delete state.data;
    apply();
    chrome.storage.local.set({ [STORAGE_KEYS.BACKGROUND]: state });
  });

}
