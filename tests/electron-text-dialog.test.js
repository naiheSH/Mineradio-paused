'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function read(name) {
  return fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'modules', name), 'utf8');
}

function harness() {
  const calls = [];
  const input = {
    select() {},
    focus() {},
    removeAttribute(name) { if (name === 'maxlength') delete this.maxLength; },
  };
  const dialog = {
    open: false,
    classList: { add() {}, remove() {} },
    querySelector(selector) { return selector === 'input' ? input : {}; },
    showModal() { this.open = true; },
    close(value) {
      if (value !== undefined) this.returnValue = value;
      this.open = false;
      this.onclose();
    },
  };
  const context = vm.createContext({
    document: { getElementById: () => dialog },
    playlistPanelDetailState: null,
    rebuildUserPlaylistsFromCatalog() {},
    window: { desktopWindow: {
      listBuiltInPlaylists() {},
      async createBuiltInPlaylist(name) {
        calls.push(['create', name]);
        return { ok: true, playlist: { id: 'abc', name } };
      },
      async renameBuiltInPlaylist(id, name) {
        calls.push(['rename', id, name]);
        return { ok: true };
      },
    } },
  });
  const helpers = read('08-account/01-login-modal-utils.js');
  vm.runInContext(helpers.slice(helpers.indexOf('function requestMineradioText('), helpers.indexOf('function bindModalBackdropClose(')), context);
  vm.runInContext(read('06-lyrics/00-built-in-playlists.js'), context);
  return { context, input, dialog, calls };
}

test('dialog confirms Chinese names, ignores blank input and forgets previous confirmation on Escape', async () => {
  const { context, input, dialog, calls } = harness();
  const create = context.promptCreateBuiltInPlaylist();
  input.value = '  晚风  ';
  dialog.close('accept');
  await create;
  const cancel = context.renameBuiltInPlaylist('abc', '晚风');
  assert.equal(input.value, '晚风');
  dialog.close();
  assert.equal(await cancel, false);
  const empty = context.promptCreateBuiltInPlaylist();
  input.value = '    ';
  dialog.close('accept');
  await empty;
  const rename = context.renameBuiltInPlaylist('abc', '晚风');
  input.value = '  归途  ';
  dialog.close('accept');
  assert.equal(await rename, true);
  assert.deepEqual(calls, [['create', '晚风'], ['rename', 'abc', '归途']]);
});

test('clipboard rejection offers the entire share code without changing a subsequent playlist prompt', async () => {
  const { context, input, dialog } = harness();
  const code = 'MR2.' + 'a'.repeat(12500);
  const archive = read('07-fx/00-preset-archive-data.js');
  context.userFxArchiveAt = () => ({ snapshot: {} });
  context.encodeUserFxArchiveShareCode = async () => code;
  context.writeUserFxArchiveClipboard = async () => { throw Error('clipboard unavailable'); };
  vm.runInContext(archive.slice(archive.indexOf('async function copyUserFxArchiveShareCode('), archive.indexOf('async function importUserFxArchiveShareCodeText(')), context);
  const copy = context.copyUserFxArchiveShareCode(0);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(input.readOnly, true);
  assert.equal(input.value, code);
  dialog.close();
  await copy;
  assert.equal(input.value, '');
  const next = context.promptCreateBuiltInPlaylist();
  assert.equal(input.readOnly, false);
  assert.equal(input.maxLength, 80);
  dialog.close();
  await next;
});
