'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../desktop/main.js'), 'utf8');

test('macOS traffic-light close quits instead of leaving the dock process', () => {
  const closeHandler = source.slice(source.indexOf("win.on('close', (event) => {"), source.indexOf("win.on('closed', () => {"));
  assert.match(closeHandler, /if \(appQuitting\) return;/);

  const closedHandler = source.slice(source.indexOf("win.on('closed', () => {"), source.indexOf("win.on('enter-full-screen', () => {"));
  assert.match(closedHandler, /process\.platform === 'darwin' && closeBehavior !== 'tray'/);
  assert.match(closedHandler, /app\.quit\(\)/);

  const lastWindow = source.slice(source.indexOf("app.on('window-all-closed'"), source.indexOf("app.on('before-quit'"));
  assert.doesNotMatch(lastWindow, /process\.platform !== 'darwin'/);
  assert.match(lastWindow, /app\.quit\(\)/);
});
