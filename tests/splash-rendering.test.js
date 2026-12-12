'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '../public/js/modules/10-shell/03-splash.js'), 'utf8');

function startup(fastSkip = false) {
  const frames = [];
  const timers = new Map();
  const events = new Map();
  const draws = [];
  const classes = new Set();
  let now = 0;
  let warmups = 0;
  const splash = {
    classList: { add: s => classes.add(s), remove: s => classes.delete(s), contains: s => classes.has(s) },
    style: {}, setAttribute() {}, querySelector() { return null; },
    addEventListener: (key, fn) => events.set(key, fn),
  };
  const canvas = { getContext() { throw new Error('unexpected context request'); } };
  const app = vm.createContext({
    startupFastSkipPreference: fastSkip,
    window: {
      devicePixelRatio: 2, innerWidth: 2304, innerHeight: 1296,
      addEventListener: (key, fn) => events.set(key, fn),
      removeEventListener: (key, fn) => { if (events.get(key) === fn) events.delete(key); },
    },
    document: {
      body: { classList: splash.classList },
      addEventListener: splash.addEventListener,
      getElementById: id => id === 'splash' ? splash : canvas,
    },
    performance: { now: () => now },
    requestAnimationFrame: fn => frames.push(fn),
    setTimeout: (fn, ms) => timers.set(ms, fn), clearTimeout() {},
    renderer: { render() { warmups++; now += 480; } }, scene: {}, camera: {},
    markAppPerf() {}, prewarmHomeWallpaperPreview() {}, revealIdleParticles() {},
    shouldUseIdleWallpaperPreview: () => false,
  });
  const init = script.indexOf('(function initMineradioSplashCanvas()');
  vm.runInContext(script.slice(0, init), app);
  app.initMineradioSplashWebgl = () => {
    app.splashGl = { useProgram() {}, deleteBuffer() {}, deleteProgram() {} };
    app.splashGlProgram = {};
    return true;
  };
  app.drawMineradioSplashWebgl = elapsed => draws.push(elapsed);
  vm.runInContext(script.slice(init), app);
  app.finishSplashReveal = () => {};
  app.playMineradioIntroSound = () => {};
  events.get('DOMContentLoaded')();
  return {
    app, events, timers, canvas, classes, draws, warmups: () => warmups,
    step(ms) { now += ms; frames.splice(0).forEach(fn => fn(now)); },
  };
}

test('scene warmup precedes the intro clock and only the waiting animation throttles', () => {
  const h = startup();
  assert.equal(h.canvas.width * h.canvas.height, 1440000);
  h.step(16);
  assert.equal(h.warmups(), 1);
  assert.equal(h.app.splashStartedAt, 0);
  h.step(16);
  assert.ok(h.classes.has('intro-started'));
  assert.equal(h.draws.at(-1), 0);
  h.step(16);
  assert.equal(h.draws.at(-1), 0.016);
  h.step(5600);
  const count = h.draws.length;
  h.step(16);
  assert.equal(h.draws.length, count);
  h.step(18);
  assert.equal(h.draws.length, count + 1);
  assert.equal(h.warmups(), 1);
  h.timers.get(1500)();
  h.events.get('click')();
  h.timers.get(620)();
  h.step(20);
  assert.equal(h.draws.length, count + 1);
  assert.equal(h.events.has('resize'), false);
  assert.equal(h.app.splashGl, null);
  assert.equal(h.canvas.width, 1);
});

test('fast startup skips the splash canvas and never queues its warmup', () => {
  const h = startup(true);
  h.step(16);
  assert.equal(h.warmups(), 0);
  assert.equal(h.canvas.width, undefined);
  assert.equal(h.events.has('resize'), false);
  assert.equal(h.draws.length, 0);
  assert.equal(h.classes.has('splash-active'), false);
});
