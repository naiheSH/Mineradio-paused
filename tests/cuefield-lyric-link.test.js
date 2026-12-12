'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { scoreLyricLink } = require('../cuefield/lyric-link');

function responds(from, to) {
  return scoreLyricLink({
    fromLines: [{ time: 0, text: from }],
    toLines: [{ time: 10, text: to }],
    exitTime: 5, climaxTime: 10,
  }).reasons.includes('call-response');
}

test('letters inside Latin words do not count as pronouns (#496)', () => {
  assert.equal(responds('this rhythm moves', 'you know the way'), false);
  assert.equal(responds('you know', 'it rains'), false);
});

test('separate English words and embedded Chinese pronouns still link', () => {
  assert.equal(responds('I am here', 'you are there'), true);
  assert.equal(responds('You?', "I'm here."), true);
  assert.equal(responds('听我说', '等你来'), true);
});
