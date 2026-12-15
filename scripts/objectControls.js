export function createObjectDragHandle(type, title) {
  const handle = document.createElement('span');
  handle.className = `object-drag-handle ${type}-drag-handle`;
  handle.title = title;
  handle.setAttribute('aria-hidden', 'true');
  return handle;
}

export function createObjectDeleteButton(className, title, remove) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `object-delete ${className}`;
  button.textContent = '✖';
  button.title = title;
  button.setAttribute('aria-label', title);
  button.addEventListener('click', event => {
    event.stopPropagation();
    remove();
  });
  return button;
}
