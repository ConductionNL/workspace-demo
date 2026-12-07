// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Tests which opening and closing cut.js takes (pieces.js).
//
//   node movies/lib/pieces.test.js
const assert = require('assert');
const path = require('path');
const { pieces } = require('./pieces');

const assets = path.join('/x', 'assets');
let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log('ok', name); };

check('without opening and closing a movie keeps the house pieces', () => {
  assert.deepStrictEqual(pieces({ assets, lang: 'nl', app: 'dossiq' }), {
    opening: path.join(assets, 'opening.mp4'),
    closing: path.join(assets, 'closing-dossiq.nl.mp4'),
  });
});

check('null and empty values also keep the house pieces', () => {
  assert.deepStrictEqual(pieces({ assets, lang: 'en', app: 'pipelinq', opening: null, closing: '' }), {
    opening: path.join(assets, 'opening.mp4'),
    closing: path.join(assets, 'closing-pipelinq.en.mp4'),
  });
});

check('movie.json opening and closing name their own assets, the closing per language', () => {
  const p = { assets, app: 'openregister', opening: 'opening-connect', closing: 'closing-connect' };
  assert.deepStrictEqual(pieces({ ...p, lang: 'en' }), {
    opening: path.join(assets, 'opening-connect.mp4'),
    closing: path.join(assets, 'closing-connect.en.mp4'),
  });
  assert.strictEqual(pieces({ ...p, lang: 'nl' }).closing, path.join(assets, 'closing-connect.nl.mp4'));
});

check('one of the two can be set alone', () => {
  const r = pieces({ assets, lang: 'nl', app: 'dossiq', closing: 'closing-connect' });
  assert.strictEqual(r.opening, path.join(assets, 'opening.mp4'));
  assert.strictEqual(r.closing, path.join(assets, 'closing-connect.nl.mp4'));
});

check('a path, an extension or a capital is refused', () => {
  for (const bad of ['../opening', 'opening.mp4', 'Opening', 'a/b', '-x']) {
    assert.throws(() => pieces({ assets, lang: 'nl', app: 'dossiq', opening: bad }), /not an asset name/);
    assert.throws(() => pieces({ assets, lang: 'nl', app: 'dossiq', closing: bad }), /not an asset name/);
  }
  assert.throws(() => pieces({ assets, lang: '../nl', app: 'dossiq' }), /not a language/);
});

console.log(`${passed} passed`);
