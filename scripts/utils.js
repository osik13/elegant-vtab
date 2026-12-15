// Получение favicon
export function getFaviconUrl(url) {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(url)}&sz=16`;
}

// Парсинг строки закладки
export function parseBookmarkLine(line) {
  line = line.trim();
  if (line === "") return null;
  let name = "", url = "";
  let separator = line.includes('|') ? '|' : (line.includes(',') ? ',' : null);
  if (separator) {
    const parts = line.split(separator);
    name = parts[0].trim();
    url = parts.slice(1).join(separator).trim();
  } else {
    url = line;
  }
  if (!url) return null;
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = 'https://' + url;
  }
  if (name === "") {
    try {
      const domain = new URL(url).hostname.replace(/^www\./, '');
      name = domain;
    } catch(e) { name = url; }
  }
  return { name, url };
}

// Генерация уникального ID (просто для удобства)
export function generateId(prefix = '') {
  return Date.now() + '-' + Math.random().toString(36).substr(2, 6);
}