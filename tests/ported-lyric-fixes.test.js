'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const mainText = fs.readFileSync(path.join(__dirname, '..', 'desktop', 'main.js'), 'utf8');
const lyricText = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'modules', '06-lyrics', '00-lyrics-fetch-parse.js'), 'utf8');

test('unlocking desktop lyrics re-enables pointer capture', () => {
  assert.match(
    mainText,
    /desktopLyricsPointerCapture = desktopLyricsState\.clickThrough === false;/,
  );
});

test('lyric translation fallback can match the same title when artist names differ', () => {
  assert.match(lyricText, /simpleSearchNorm\(candidateTitle\) !== sameTitleNorm/);
  assert.match(lyricText, /Math\.abs\(sourceDuration - candidateDuration\) > 12000/);
});
