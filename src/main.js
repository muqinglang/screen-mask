'use strict';

const { app, BrowserWindow, Menu, Tray, nativeImage, screen, globalShortcut, ipcMain } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { MIN_W, MIN_H, newMask, fit, restore, drag, colorPattern } = require('./layout');

const mac = process.platform === 'darwin';
const masks = new Map();
const keys = {};
const config = path.join(app.getPath('userData'), 'masks.json');
let tray;
let locked = false;
let hidden = false;
let quitting = false;
let peekTimer;
let saveTimer;
const failedKeys = [];

function persist() {
  clearTimeout(saveTimer);
  try {
    const contents = [...masks.values()].map(({ rect }) => rect);
    fs.writeFileSync(config + '.tmp', JSON.stringify(contents, null, 2));
    fs.renameSync(config + '.tmp', config);
  } catch (error) {
    console.error('无法保存遮挡条布局', error.message);
    tray?.setToolTip('Screen Mask · 无法保存布局');
  }
}

function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persist, 250);
}

function areas() {
  const primary = screen.getPrimaryDisplay();
  return [primary, ...screen.getAllDisplays().filter(d => d.id !== primary.id)].map(d => d.workArea);
}

function render(item, intro = false) {
  const { win, rect } = item;
  if (!item.ready || win.isDestroyed()) return;
  win.webContents.send('mask:state', { color: rect.color, opacity: rect.opacity, locked, intro, keys });
}

function apply(item, intro = false) {
  const { win } = item;
  if (!item.ready || win.isDestroyed()) return;
  if (hidden || peekTimer) win.hide();
  else {
    win.setIgnoreMouseEvents(locked);
    win.setFocusable(!locked);
    win.setSkipTaskbar(true);
    render(item, intro);
    if (!win.isVisible()) win.showInactive();
    win.setAlwaysOnTop(true, 'screen-saver');
  }
}

function cancelPeek() {
  clearTimeout(peekTimer);
  peekTimer = undefined;
}

function refresh(intro = false) {
  for (const item of masks.values()) {
    item.gesture = undefined;
    apply(item, intro);
  }
  tray?.setToolTip('Screen Mask · ' + (hidden ? '已隐藏' : locked ? '已锁定' : '可编辑'));
  if (mac) tray?.setContextMenu(menu());
}

function toggleLock() {
  cancelPeek();
  hidden = false;
  locked = !locked;
  refresh(!locked);
}

function toggleHidden() {
  cancelPeek();
  hidden = !hidden;
  refresh();
}

function peek() {
  if (hidden) return;
  if (peekTimer) cancelPeek();
  else peekTimer = setTimeout(() => { peekTimer = undefined; refresh(); }, 3000);
  refresh();
}

function setRect(item, rect) {
  item.rect = rect;
  const { x, y, width, height } = rect;
  item.win.setBounds({ x, y, width, height });
  saveSoon();
}

function createMask(rect, intro = false) {
  const { x, y, width, height } = rect;
  const win = new BrowserWindow({
    x, y, width, height, minWidth: MIN_W, minHeight: MIN_H,
    show: false, frame: false, transparent: true, backgroundColor: '#00000000',
    hasShadow: false, thickFrame: false, roundedCorners: false,
    skipTaskbar: true, fullscreenable: false, maximizable: false, minimizable: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'), sandbox: true,
      contextIsolation: true, nodeIntegration: false, backgroundThrottling: false
    }
  });
  if (mac) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  const item = { win, rect, ready: false };
  const id = win.webContents.id;
  masks.set(id, item);
  if (!mac) win.setMenu(null);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  win.webContents.on('did-finish-load', () => {
    item.ready = true;
    apply(item, intro);
  });
  win.on('closed', () => {
    masks.delete(id);
    if (quitting) return;
    if (!masks.size) {
      // Removing the final mask ends the session. The next launch starts fresh.
      app.quit();
    } else {
      refresh();
      saveSoon();
    }
  });
  win.loadFile(path.join(__dirname, 'mask.html'));
  return item;
}

function add() {
  cancelPeek();
  hidden = false;
  locked = false;
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  const rect = newMask(area, masks.size);
  const matches = [...masks.values()].filter(({ rect: r }) => r.x === rect.x && r.y === rect.y);
  if (matches.length) {
    const delta = 22 * Math.floor(masks.size / 4 + 1);
    rect.x += delta;
    rect.y += delta;
  }
  createMask(fit(rect, area), true);
  refresh();
  saveSoon();
}

function recover() {
  hidden = false;
  locked = false;
  cancelPeek();
  const area = screen.getPrimaryDisplay().workArea;
  let i = 0;
  for (const item of masks.values()) {
    const pos = newMask(area, i++);
    setRect(item, fit({ ...item.rect, x: pos.x, y: pos.y, opacity: 100 }, area));
  }
  refresh(true);
}

function change(item, key, value) {
  item.rect[key] = value;
  render(item);
  saveSoon();
}

function menu(item) {
  const command = (label, name, click) => ({
    label: label + (keys[name] ? '    ' + keys[name] : ''), click
  });
  const entries = [
    command('新增遮挡条', 'add', add),
    command(hidden ? '显示全部' : '隐藏全部', 'hide', toggleHidden),
    command(locked ? '解锁全部' : '锁定全部 · 鼠标穿透', 'lock', toggleLock),
    { ...command(peekTimer ? '结束临时查看' : '临时查看 3 秒', 'peek', peek), enabled: !hidden },
    { type: 'separator' }
  ];
  if (item) {
    entries.push(
      { label: '颜色', submenu: [
        { label: '黑色', click: () => change(item, 'color', '#000000') },
        { label: '白色', click: () => change(item, 'color', '#ffffff') },
        { label: '自定义…', click: () => item.win.webContents.send('mask:pick') }
      ] },
      { label: '不透明度', submenu: [100, 90, 75, 50, 25, 0].map(n => ({
        label: n + '%', type: 'radio', checked: item.rect.opacity === n,
        click: () => change(item, 'opacity', n)
      })) },
      { label: '移除此条', click: () => item.win.close() },
      { type: 'separator' }
    );
  }
  if (failedKeys.length) entries.push({ label: '快捷键被占用 · ' + failedKeys.join(' / '), enabled: false });
  entries.push(
    { label: '找回全部遮挡条到主屏', click: recover },
    { label: '退出 Screen Mask', click: () => app.quit() }
  );
  return Menu.buildFromTemplate(entries);
}

function handle(event, name, value) {
  const item = masks.get(event.sender.id);
  if (!item || locked || hidden || peekTimer) return;
  switch (name) {
    case 'begin':
      if (!['move', 'nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].includes(value)) return;
      item.gesture = { edge: value, start: screen.getCursorScreenPoint(), rect: item.rect };
      break;
    case 'drag':
    case 'end': {
      if (!item.gesture) return;
      const { start, edge, rect } = item.gesture;
      const point = screen.getCursorScreenPoint();
      const next = drag(rect, edge, point.x - start.x, point.y - start.y);
      if (name === 'end') {
        item.gesture = undefined;
        setRect(item, fit(next, screen.getDisplayMatching(next).workArea));
      } else setRect(item, next);
      break;
    }
    case 'opacity':
      if (Number.isInteger(value) && value >= 0 && value <= 100) change(item, name, value);
      break;
    case 'color':
      if (typeof value === 'string' && colorPattern.test(value)) change(item, name, value);
      break;
    case 'lock': toggleLock(); break;
    case 'hide': toggleHidden(); break;
    case 'add': add(); break;
    case 'remove': item.win.close(); break;
    case 'menu': menu(item).popup({ window: item.win }); break;
  }
}

function start() {
  if (mac) app.dock.hide();
  Menu.setApplicationMenu(null);
  const image = nativeImage.createFromPath(path.join(__dirname, '../generated', mac ? 'trayTemplate.png' : 'tray.png'));
  if (mac) image.setTemplateImage(true);
  tray = new Tray(image);
  if (!mac) {
    tray.on('right-click', () => tray.popUpContextMenu(menu()));
    tray.on('click', () => tray.popUpContextMenu(menu()));
  }
  for (const [name, letter, callback] of [
    ['add', 'M', add], ['lock', 'L', toggleLock], ['hide', 'H', toggleHidden], ['peek', 'S', peek]
  ]) {
    const label = (mac ? '⌥ ' : 'Alt + ') + letter;
    if (globalShortcut.register('Alt+' + letter, callback)) keys[name] = label;
    else failedKeys.push(label);
  }
  ipcMain.on('mask:action', handle);
  let saved;
  try { saved = JSON.parse(fs.readFileSync(config, 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') console.error('无法读取布局', error.message); }
  const layout = restore(saved, areas());
  if (!layout.length) layout.push(newMask(screen.getPrimaryDisplay().workArea));
  for (const rect of layout) createMask(rect, true);
  refresh();
  function rearrange() {
    const items = [...masks.values()];
    const positions = restore(items.map(item => item.rect), areas());
    items.forEach((item, index) => setRect(item, positions[index]));
  }
  screen.on('display-removed', rearrange);
  screen.on('display-metrics-changed', rearrange);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    cancelPeek();
    hidden = false;
    locked = false;
    refresh(true);
  });
  app.on('before-quit', () => { quitting = true; persist(); });
  app.on('will-quit', () => globalShortcut.unregisterAll());
  app.whenReady().then(start);
}
