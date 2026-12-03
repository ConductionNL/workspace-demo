// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The Baarn movie: the Zuiddrecht movie's scenes (movies/zuiddrecht/movie.js)
// on the Zuiddrecht demo in Gemeente Baarn's house style, with this folder's
// movie.json and captions. Run it with ./demo movie baarn, which resets the
// demo with --style baarn --confirm and runs prep.sh first.
const { Movie } = require('../lib/record');
const { record } = require('../zuiddrecht/movie');

record(new Movie(__dirname));
