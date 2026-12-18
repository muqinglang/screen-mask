'use strict';

const { action, onChange } = window.mask;
const $ = selector => document.querySelector(selector);
const body = document.body;
const color = $('#color');
const alpha = $('#alpha');
window.mask.onPick(() => color.click());
let locked = false;
let dragging = false;
let intro;
let inside = false;

function updateTools() {
  body.classList.toggle('editing', !locked && (inside || !!intro || !!document.querySelector('#tools :focus-visible')));
  body.classList.toggle('intro', !locked && !!intro);
}

for (const edge of ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se']) {
  const handle = document.createElement('div');
  handle.dataset.edge = edge;
  if (edge.length > 1) handle.className = 'corner';
  handle.style.cursor = edge + '-resize';
  $('#edges').append(handle);
}

onChange(state => {
  locked = state.locked;
  $('#shade').style.backgroundColor = state.color;
  // Keep an invisible mask reachable for editing on transparent windows.
  $('#shade').style.opacity = Math.max(locked ? 0 : 0.01, state.opacity / 100);
  alpha.value = state.opacity;
  $('#percent').value = state.opacity + '%';
  color.value = state.color;
  for (const button of document.querySelectorAll('[data-color]'))
    button.setAttribute('aria-pressed', String(button.dataset.color === state.color));
  $('.colors label').classList.toggle('selected', !['#ffffff', '#000000'].includes(state.color));
  for (const button of document.querySelectorAll('[data-action]')) {
    const shortcut = state.keys[button.dataset.action];
    button.title = button.ariaLabel + (shortcut ? '  ' + shortcut : '');
  }
  if (locked) {
    document.activeElement.blur();
    inside = false;
    clearTimeout(intro);
    intro = null;
  } else if (state.intro) {
    $('#hint').textContent = '拖动移动 · 边缘缩放 · ' + (state.keys.lock || '托盘菜单') + ' 锁定或解锁';
    clearTimeout(intro);
    intro = setTimeout(() => { intro = null; updateTools(); }, 4200);
  }
  updateTools();
});

body.addEventListener('pointerenter', () => { inside = true; updateTools(); });
body.addEventListener('pointerleave', () => { inside = false; updateTools(); });
body.addEventListener('focusin', updateTools);
body.addEventListener('focusout', () => requestAnimationFrame(updateTools));
body.addEventListener('click', event => {
  const btn = event.target.closest('button');
  if (!btn || locked) return;
  if (btn.dataset.color) action('color', btn.dataset.color);
  else action(btn.dataset.action);
});
color.addEventListener('input', () => action('color', color.value));
alpha.addEventListener('input', () => action('opacity', Number(alpha.value)));
body.addEventListener('contextmenu', event => {
  event.preventDefault();
  if (!locked) action('menu');
});
body.addEventListener('pointerdown', event => {
  if (locked || event.button !== 0 || event.target.closest('input, button, label')) return;
  event.preventDefault();
  dragging = true;
  body.classList.add('dragging');
  body.setPointerCapture(event.pointerId);
  action('begin', event.target.dataset.edge || 'move');
});
body.addEventListener('pointermove', () => { if (dragging) action('drag'); });
function endDrag() {
  if (!dragging) return;
  dragging = false;
  body.classList.remove('dragging');
  action('end');
}
body.addEventListener('lostpointercapture', endDrag);
window.addEventListener('blur', endDrag);
document.addEventListener('keydown', event => {
  if (locked || event.repeat || event.target.closest('input')) return;
  if (['Delete', 'Backspace'].includes(event.key)) action('remove');
  if (event.key === 'Escape') action('hide');
});
