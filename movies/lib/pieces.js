// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Which opening and closing a movie is cut between. A movie.json may name
// its own, as asset names in movies/assets:
//
//   "opening": "opening-connect"   -> movies/assets/opening-connect.mp4
//   "closing": "closing-connect"   -> movies/assets/closing-connect.<lang>.mp4
//
// Without them a movie gets the house pieces, as before: opening.mp4 and
// closing-<app>.<lang>.mp4 (Built on Nextcloud with the app as lead cell).
const path = require('path');

const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// pieces({ assets, lang, app, opening, closing }) -> { opening, closing }:
// the two files. `opening` and `closing` are the names from movie.json (or
// the command line); unset means the house piece.
function pieces({ assets, lang, app, opening, closing }) {
  for (const [key, v] of [['opening', opening], ['closing', closing]]) {
    if (v && !NAME.test(String(v))) throw new Error(`movie.json ${key} "${v}" is not an asset name (lowercase words joined by hyphens, no extension)`);
  }
  if (!NAME.test(String(lang))) throw new Error(`not a language: ${lang}`);
  return {
    opening: path.join(assets, `${opening || 'opening'}.mp4`),
    closing: path.join(assets, `${closing || `closing-${app}`}.${lang}.mp4`),
  };
}

module.exports = { pieces };
