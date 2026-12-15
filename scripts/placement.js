// Находит ближайшую свободную область рабочего пространства для нового объекта.
export function findFreePosition(width, height, preferredLeft = 80, preferredTop = 90) {
  const workspace = document.getElementById('workspace');
  const occupied = [...(workspace?.querySelectorAll('.group:not([hidden]), .note:not([hidden]), .widget:not([hidden]), .search-bar-widget:not([hidden])') || [])]
    .map(el => ({ left: el.offsetLeft, top: el.offsetTop, right: el.offsetLeft + el.offsetWidth, bottom: el.offsetTop + el.offsetHeight }));
  const maxX = Math.max(0, window.innerWidth - width - 12);
  const maxY = Math.max(0, window.innerHeight - height - 12);
  const step = 28;
  const startX = Math.max(12, Math.min(preferredLeft, maxX));
  const startY = Math.max(12, Math.min(preferredTop, maxY));
  const candidates = [];
  for (let y = 12; y <= maxY; y += step) for (let x = 12; x <= maxX; x += step) {
    candidates.push({ left: x, top: y, distance: Math.hypot(x-startX, y-startY) });
  }
  candidates.sort((a,b) => a.distance-b.distance);
  for (const p of candidates) {
    const overlaps = occupied.some(o => p.left < o.right + 12 && p.left + width + 12 > o.left && p.top < o.bottom + 12 && p.top + height + 12 > o.top);
    if (!overlaps) return { left: p.left, top: p.top };
  }
  return { left: startX, top: startY };
}
