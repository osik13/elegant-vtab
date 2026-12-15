let fitFrame;

export function scheduleContentFit() {
  if (fitFrame !== undefined) return;
  fitFrame = requestAnimationFrame(() => {
    fitFrame = undefined;
    fitContent();
  });
}

function fitContent() {
  const workspace = document.getElementById('workspace');
  const blocks = [...workspace.querySelectorAll(':scope > :is(.group, .note, .widget, .search-bar-widget)')];
  const visible = blocks.filter(block => block.offsetWidth > 0);
  const candidates = visible.filter(block => block.matches('.group:not(.todo-group), .note:not(.note-manual-height)')
    && !block.matches('.dragging, .content-resizing'));
  for (const block of candidates) block.style.removeProperty('--fitted-height');

  const objects = [...visible, ...document.querySelectorAll('.add-group-btn, .add-note-btn, .add-widget-btn')];
  const bounds = new Map(objects.map(block => [block, {
    left: block.offsetLeft,
    right: block.offsetLeft + block.offsetWidth,
    top: block.offsetTop,
    bottom: block.offsetTop + block.offsetHeight
  }]));

  for (const block of candidates) {
    const content = block.querySelector('.bookmarks-list, .note-textarea');
    const overflow = content.scrollHeight - content.clientHeight;
    if (overflow <= 0) continue;
    const position = bounds.get(block);
    const desiredBottom = position.bottom + overflow;
    if (desiredBottom > workspace.clientHeight) continue;
    const overlaps = [...bounds].some(([other, otherBounds]) => other !== block
      && otherBounds.right > position.left && otherBounds.left < position.right
      && otherBounds.top < desiredBottom && otherBounds.bottom > position.bottom);
    if (overlaps) continue;

    block.style.setProperty('--fitted-height', `${desiredBottom - position.top}px`);
    position.bottom = desiredBottom;
  }
}
