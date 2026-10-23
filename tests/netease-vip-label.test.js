'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const serverPath = path.join(__dirname, '..', 'server.js');
const serverSource = fs.readFileSync(serverPath, 'utf8');

function extractFunction(source, name) {
  const marker = `function ${name}(`;
  const start = source.indexOf(marker);
  assert.ok(start >= 0, `${name} is missing`);
  const bodyStart = source.indexOf('{', start);
  let depth = 0;
  for (let i = bodyStart; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    else if (source[i] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`${name} is incomplete`);
}

function loadNormalizer() {
  const source = [
    extractFunction(serverSource, 'firstPositiveNumberFrom'),
    extractFunction(serverSource, 'collectStringValues'),
    extractFunction(serverSource, 'collectVipStringValues'),
    extractFunction(serverSource, 'activeNeteaseVipPackage'),
    extractFunction(serverSource, 'normalizeNeteaseVip'),
  ].join('\n');
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(`${source}\nthis.normalizeNeteaseVip = normalizeNeteaseVip;`, sandbox);
  return sandbox.normalizeNeteaseVip;
}

test('ordinary NetEase VIP level numbers are not reported as SVIP', () => {
  const normalizeNeteaseVip = loadNormalizer();
  const result = normalizeNeteaseVip(
    { vipType: 1 },
    { musicVipLevel: 10, redVipLevel: 11 },
    {},
  );
  assert.equal(result.vipType, 1);
  assert.equal(result.isVip, true);
  assert.equal(result.isSvip, false);
  assert.equal(result.vipLabel, 'VIP');
});

test('an empty profile vipInfo does not hide account vipType', () => {
  const normalizeNeteaseVip = loadNormalizer();
  const result = normalizeNeteaseVip(
    { vipInfo: null },
    { vipType: 1, vipInfo: { vipType: 1 } },
    {},
  );
  assert.equal(result.vipType, 1);
  assert.equal(result.isVip, true);
  assert.equal(result.isSvip, false);
  assert.equal(result.vipLabel, 'VIP');
});
