'use strict';
const fs = require('node:fs');
const { Resvg } = require('@resvg/resvg-js');

fs.mkdirSync('generated', { recursive: true });
const icons = 'node_modules/@phosphor-icons/core';
fs.copyFileSync(icons + '/LICENSE', 'generated/Phosphor-LICENSE.txt');
function icon(name) {
  return fs.readFileSync(icons + '/assets/' + name + '.svg', 'utf8');
}
for (const name of ['plus', 'eye-slash', 'lock', 'trash', 'dots-three', 'dots-six-vertical']) {
  const svg = icon('regular/' + name).replaceAll('currentColor', '#f4f5f6');
  fs.writeFileSync('generated/' + name + '.svg', svg);
}
const glyph = icon('fill/selection-background-fill');
function render(name, svg, size) {
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();
  fs.writeFileSync('generated/' + name + '.png', png);
}
const appIcon = glyph.replaceAll('currentColor', '#98f5cd')
  .replace('<path', '<rect x="3" y="3" width="250" height="250" rx="55" fill="#14231e"/><path');
render('icon', appIcon, 1024);
render('tray', appIcon, 32);
render('trayTemplate', glyph, 18);
render('trayTemplate@2x', glyph, 36);
