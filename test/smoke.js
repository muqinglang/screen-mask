'use strict';

// Exercise actual native windows with an isolated profile, no user files or network.
const { app, BrowserWindow, screen } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'screen-mask-test-'));
app.setPath('userData', profile);
const errors = [];
app.on('web-contents-created', (_, wc) => {
  wc.on('preload-error', (_event, _path, error) => errors.push(String(error)));
  wc.on('did-fail-load', (_event, code, text) => errors.push(code + ' ' + text));
});
require('../src/main');

async function until(predicate) {
  for (let i = 0; i < 150; i++) {
    if (await predicate()) return;
    await wait(40);
  }
  throw new Error('Timeout: ' + predicate.toString() + ' ' + errors.join(' '));
}
async function run() {
  const windows = () => BrowserWindow.getAllWindows();
  await until(() => windows().length === 1 && windows()[0].isVisible());
  const win = windows()[0];
  const js = code => win.webContents.executeJavaScript(code);
  const click = selector => js('document.querySelector(' + JSON.stringify(selector) + ').click()');
  await until(() => js('document.querySelector("#percent").value === "100%"'));
  assert.ok(win.isAlwaysOnTop());
  assert.equal(await js('typeof require'), 'undefined');
  assert.ok(await js('Array.from(document.images).every(img => img.naturalWidth > 0)'));
  fs.mkdirSync('test-output', { recursive: true });
  await wait(300);
  fs.writeFileSync('test-output/mask.png', (await win.webContents.capturePage()).toPNG());
  await click('[data-color="#ffffff"]');
  await js('const slider = document.querySelector("#alpha"); slider.value = 65; slider.dispatchEvent(new Event("input"))');
  await until(() => js('document.querySelector("#percent").value === "65%"'));
  const origin = win.getBounds();
  for (const [width, height] of [[96, 32], [270, 48], [352, 60], [500, 70], [640, 80]]) {
    if (width > screen.getPrimaryDisplay().workArea.width) continue;
    win.setBounds({ ...origin, width, height });
    await wait(90);
    const fits = await js('document.body.scrollWidth <= innerWidth && document.body.scrollHeight <= innerHeight');
    assert.ok(fits, 'toolbar overflow at ' + width);
  }
  win.setBounds(origin);
  await click('[data-action=add]');
  await until(() => windows().length === 2 && windows().every(w => w.isVisible()));
  await click('[data-action=lock]');
  await until(() => windows().every(w => !w.isFocusable()));
  await until(() => js('!document.body.classList.contains("editing")'));
  app.emit('second-instance');
  await until(() => windows().every(w => w.isFocusable()));
  await click('[data-action=hide]');
  await until(() => windows().every(w => !w.isVisible()));
  app.emit('second-instance');
  await until(() => windows().every(w => w.isVisible()));
  await wait(350);
  const saved = JSON.parse(fs.readFileSync(path.join(profile, 'masks.json')));
  assert.equal(saved.length, 2);
  assert.equal(saved[0].opacity, 65);
  assert.equal(saved[0].color, '#ffffff');
  await click('[data-action=remove]');
  await until(() => windows().length === 1);
  assert.deepEqual(errors, []);
  console.log('Native mask checks passed on', process.platform, process.arch, process.versions.electron);
}
app.whenReady().then(run).then(() => app.quit()).catch(error => {
  console.error(error);
  app.exit(1);
});
