// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Reads a journeys file (journeys/<demo>.tsv) for take.mjs.

/**
 * The steps of a journeys file as rows take() opens: journey, step, route and the row flags. A step has no board, so
 * its height is its --height, default 900, and its width its --width, default 1440.
 *
 * @param {string} text The journeys file's contents.
 * @return {Array<{kind: string, row: object}>} One shot per step.
 */
export function readJourneys(text) {
	return text.split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((line) => {
		const [journey, step, route, ...rest] = line.split('\t')
		const flags = {}
		rest.forEach((a, i) => {
			if (a.startsWith('--')) flags[a.slice(2)] = rest[i + 1] === undefined || rest[i + 1].startsWith('--') ? 'true' : rest[i + 1]
		})
		if (!flags.width) flags.width = '1440'
		const height = Number(flags.height || 900)
		return { kind: `${journey}-${step}`, row: { board: null, route, height, flags } }
	})
}
