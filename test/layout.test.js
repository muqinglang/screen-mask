const test = require('node:test');
const assert = require('node:assert/strict');
const { newMask, fit, restore, drag, MIN_W, MIN_H } = require('../src/layout');
const primary = { x: 0, y: 25, width: 1440, height: 850 };
const left = { x: -1920, y: 0, width: 1920, height: 1080 };

test('mask starts inside the active monitor, a second one goes above', () => {
  const r = newMask(left);
  assert.deepEqual(fit(r, left), r);
  assert.ok(r.y > newMask(left, 1).y);
  assert.equal(r.color, '#000000');
});

test('a mask can cross to a display with negative coordinates', () => {
  const rect = newMask(primary);
  const moved = drag(rect, 'move', -1500, -30);
  assert.deepEqual(restore([moved], [primary, left]), [moved]);
  assert.equal(moved.x, rect.x - 1500);
});

test('unplugging a display preserves appearance and restores visibility', () => {
  const rect = { ...newMask(left), color: '#ffeebb', opacity: 35 };
  const [restored] = restore([rect], [primary]);
  assert.ok(restored.x >= 0 && restored.y >= 25);
  assert.equal(restored.color, rect.color);
  assert.equal(restored.opacity, 35);
});

test('minimum width and height keep the opposite corner stationary', () => {
  const rect = newMask(primary);
  const next = drag(rect, 'nw', 4000, 4000);
  assert.equal(next.width, MIN_W);
  assert.equal(next.height, MIN_H);
  assert.equal(next.x + next.width, rect.x + rect.width);
  assert.equal(next.y + next.height, rect.y + rect.height);
  assert.deepEqual(drag(rect, 'se', 40, -1), { ...rect, width: rect.width + 40, height: rect.height - 1 });
});

test('oversized, invalid and transparent masks restore safely', () => {
  const rect = { ...newMask(primary), x: -40, y: -20, width: 1800, height: 900 };
  assert.deepEqual(fit(rect, primary), { ...rect, ...primary });
  const result = restore([null, {}, { ...rect, color: 'bad', opacity: 220 }, { ...rect, opacity: 0 }], [primary]);
  assert.equal(result.length, 2);
  assert.equal(result[0].color, '#000000');
  assert.equal(result[0].opacity, 100);
  assert.equal(result[1].opacity, 0);
});
