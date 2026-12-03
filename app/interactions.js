const WHEEL_ROW = 42;

export function mountWheels(root, onChange = () => {}) {
  const wheelElements = root.querySelectorAll('.wheel');
  for (const wheel of wheelElements) {
    if (wheel.dataset.mounted) continue;
    wheel.dataset.mounted = 'true';
    let scrollVersion = 0;
    let value = Number(wheel.dataset.value);
    let lastTouchedY;
    const select = (n, scroll = false) => {
      const next = Math.min(Number(wheel.getAttribute('aria-valuemax')), Math.max(0, n));
      wheel.children[value]?.classList.remove('picked');
      wheel.children[next]?.classList.add('picked');
      wheel.dataset.value = next;
      wheel.setAttribute('aria-valuenow', next);
      if (scroll) wheel.scrollTop = next * WHEEL_ROW;
      if (value !== next) {
        value = next;
        onChange(wheel.closest('[data-duration]').dataset.duration);
      }
    };
    const position = () => Math.round(wheel.scrollTop / WHEEL_ROW);
    const align = () => {
      if (wheel.clientHeight) select(value, true);
    };
    align();
    // Wheels inside a collapsed advanced section need their initial position when expanded.
    wheel.closest('details')?.addEventListener('toggle', align);
    wheel.addEventListener('wheel-align', align);
    wheel.addEventListener('scroll', () => {
      if (!wheel.clientHeight) return;
      select(position());
      const version = ++scrollVersion;
      setTimeout(() => { if (version === scrollVersion && wheel.isConnected) select(position(), true); }, 110);
    }, { passive: true });
    wheel.addEventListener('click', (event) => {
      const option = event.target.closest('[data-option]');
      if (option) select(Number(option.dataset.option), true);
    });
    wheel.addEventListener('keydown', (event) => {
      const keys = { ArrowUp: value + 1, ArrowDown: value - 1, PageUp: value + 5, PageDown: value - 5,
        Home: 0, End: Number(wheel.getAttribute('aria-valuemax')) };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      select(keys[event.key], true);
    });
    wheel.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      lastTouchedY = event.clientY;
    });
    wheel.addEventListener('pointermove', (event) => {
      if (lastTouchedY === undefined || event.buttons !== 1) return;
      const distance = lastTouchedY - event.clientY;
      if (Math.abs(distance) < WHEEL_ROW / 2) return;
      select(value + Math.round(distance / (WHEEL_ROW / 2)), true);
      lastTouchedY = event.clientY;
    });
    wheel.addEventListener('pointerup', () => { lastTouchedY = undefined; });
  }
}

export function captureForm(form) {
  const data = new FormData(form);
  return {
    value: (key) => String(data.get(key) ?? ''),
    checked: (key) => data.has(key),
    number: (key) => Number(data.get(key)),
    list: (key) => data.getAll(key).map(Number),
  };
}

export function move(items, index, target) {
  if (index < 0 || target < 0 || index >= items.length || target >= items.length || index === target) return;
  items.splice(target, 0, items.splice(index, 1)[0]);
}

export function enableReordering(root, onMove) {
  let drag;
  const children = (list) => [...list.children].filter((node) => node.hasAttribute('data-reorder-item'));
  const apply = (list, item, target) => onMove(list.dataset.reorder, list.dataset.parent, item.dataset.id, target);

  root.addEventListener('pointerdown', (event) => {
    const handle = event.target.closest('[data-drag]');
    if (!handle || event.button !== 0 || drag) return;
    const item = handle.closest('[data-reorder-item]');
    const list = item.parentElement;
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    drag = { item, list, handle, pointerId: event.pointerId, y: event.clientY, lastY: event.clientY, initial: children(list).indexOf(item) };
    item.classList.add('dragging');
  });
  window.addEventListener('pointermove', (event) => {
    if (!drag || drag.pointerId !== event.pointerId || Math.abs(drag.y - event.clientY) < 5) return;
    const direction = Math.sign(event.clientY - drag.lastY);
    drag.lastY = event.clientY;
    const { item, list } = drag;
    const rows = children(list);
    const bounds = (node) => node.getBoundingClientRect();
    const target = rows.find((row) => row !== item && event.clientY >= bounds(row).top && event.clientY <= bounds(row).bottom);
    if (target) {
      const targetIndex = rows.indexOf(target);
      const movingDown = rows.indexOf(item) < targetIndex;
      const rect = bounds(target);
      if (movingDown ? event.clientY > rect.top + rect.height / 2 : event.clientY < rect.top + rect.height / 2) {
        const positions = new Map(rows.map((row) => [row, bounds(row).top]));
        if (movingDown) target.after(item);
        else target.before(item);
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
          for (const row of rows.filter((row) => row !== item)) {
            const offset = positions.get(row) - bounds(row).top;
            if (offset) row.animate([{ transform: `translateY(${offset}px)` }, { transform: 'translateY(0)' }], { duration: 170, easing: 'ease-out' });
          }
        }
      }
    }
    // Keep long lists usable when a touch drag reaches the edge of the viewport or sheet.
    const scrollArea = list.closest('.sheet-content');
    const area = scrollArea?.getBoundingClientRect() ?? { top: 0, bottom: innerHeight };
    const nearEdge = direction < 0 ? event.clientY < area.top + 70 : event.clientY > area.bottom - 75;
    const amount = nearEdge ? direction * 18 : 0;
    if (amount) (scrollArea ?? window).scrollBy(0, amount);
  });
  function finish(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const { item, list, handle, initial } = drag;
    drag = null;
    item.classList.remove('dragging');
    if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
    if (children(list).indexOf(item) !== initial) apply(list, item, children(list).indexOf(item));
  }
  window.addEventListener('pointerup', finish);
  window.addEventListener('pointercancel', finish);
  root.addEventListener('keydown', (event) => {
    const handle = event.target.closest('[data-drag]');
    if (!handle || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    const item = handle.closest('[data-reorder-item]');
    const list = item.parentElement;
    const index = children(list).indexOf(item);
    const target = index + (event.key === 'ArrowDown' ? 1 : -1);
    event.preventDefault();
    if (target < 0 || target >= children(list).length) return;
    apply(list, item, target);
    [...root.querySelectorAll('[data-reorder-item]')].find((node) => node.dataset.id === item.dataset.id)
      ?.querySelector('[data-drag]')?.focus();
  });
}
