'use strict';

const MIN_W = 96;
const MIN_H = 32;
const clamp = (n, low, high) => Math.min(Math.max(n, low), high);
const colorPattern = /^#[\da-f]{6}$/i;

function newMask(area, index = 0) {
  const width = Math.round(Math.min(area.width * 0.64, 960));
  const height = Math.round(clamp(area.height * 0.1, 100, 120));
  return {
    x: area.x + Math.round((area.width - width) / 2),
    y: area.y + Math.round((area.height - height) * [0.8, 0.15, 0.6, 0.35][index % 4]),
    width, height, color: '#000000', opacity: 100
  };
}

function fit(rect, area) {
  const width = clamp(rect.width, MIN_W, area.width);
  const height = clamp(rect.height, MIN_H, area.height);
  return {
    ...rect, width, height,
    x: clamp(rect.x, area.x, area.x + area.width - width),
    y: clamp(rect.y, area.y, area.y + area.height - height)
  };
}

function restore(saved, areas) {
  if (!Array.isArray(saved)) return [];
  return saved.filter(r => r && ['x', 'y', 'width', 'height'].every(k =>
    Number.isInteger(r[k]) && Math.abs(r[k]) < 100000
  )).map((r, i) => {
    const area = areas.find(a =>
      r.x + r.width / 2 >= a.x && r.x + r.width / 2 < a.x + a.width &&
      r.y + r.height / 2 >= a.y && r.y + r.height / 2 < a.y + a.height);
    const bounds = area ? { x: r.x, y: r.y, width: r.width, height: r.height }
      : newMask(areas[0], i);
    return fit({
      ...bounds,
      color: typeof r.color === 'string' && colorPattern.test(r.color) ? r.color : '#000000',
      opacity: Number.isInteger(r.opacity) ? clamp(r.opacity, 0, 100) : 100
    }, area || areas[0]);
  });
}

// Compute every frame from the initial rectangle, keeping the opposite edge still.
function drag(rect, edge, dx, dy) {
  if (edge === 'move') return { ...rect, x: rect.x + dx, y: rect.y + dy };
  const next = { ...rect };
  if (edge.includes('w')) {
    next.width = Math.max(MIN_W, rect.width - dx);
    next.x = rect.x + rect.width - next.width;
  }
  if (edge.includes('n')) {
    next.height = Math.max(MIN_H, rect.height - dy);
    next.y = rect.y + rect.height - next.height;
  }
  if (edge.includes('e')) next.width = Math.max(MIN_W, rect.width + dx);
  if (edge.includes('s')) next.height = Math.max(MIN_H, rect.height + dy);
  return next;
}

module.exports = { MIN_W, MIN_H, newMask, fit, restore, drag, colorPattern };
