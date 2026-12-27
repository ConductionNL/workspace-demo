// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// node --test .github/screenshots/journeys.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readJourneys } from './journeys.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))

test('a step becomes a shot named after its journey and step, at the default size', () => {
	const [shot] = readJourneys('# comment\nyoussef\t2\t/apps/files/\t--login\tyoussef\n')
	assert.equal(shot.kind, 'youssef-2')
	assert.equal(shot.row.route, '/apps/files/')
	assert.equal(shot.row.board, null)
	assert.equal(shot.row.height, 900)
	assert.deepEqual(shot.row.flags, { login: 'youssef', width: '1440' })
})

test('a step keeps its own size and steps, and a bare flag is true', () => {
	const [shot] = readJourneys('lena\t1\t/apps/mail/\t--width\t1280\t--height\t720\t--chrome\t--steps\t[{"wait":1}]\n')
	assert.equal(shot.row.height, 720)
	assert.deepEqual(shot.row.flags, { width: '1280', height: '720', chrome: 'true', steps: '[{"wait":1}]' })
})

for (const demo of ['officeeu', 'northwind']) {
	test(`every ${demo} step names an account the env file holds and has valid steps`, () => {
		const env = fs.readFileSync(path.join(here, 'journeys', `${demo}.env`), 'utf8')
		const shots = readJourneys(fs.readFileSync(path.join(here, 'journeys', `${demo}.tsv`), 'utf8'))
		assert.ok(shots.length > 0)
		assert.equal(new Set(shots.map((s) => s.kind)).size, shots.length, 'step names are unique')
		for (const { kind, row } of shots) {
			if (row.flags.steps) assert.ok(Array.isArray(JSON.parse(row.flags.steps)), `${kind}: steps are a JSON array`)
			if (row.flags.login === 'none') continue
			const role = (row.flags.login || '').toUpperCase()
			assert.match(env, new RegExp(`^COMPDIFF_${role}_USER=`, 'm'), `${kind}: COMPDIFF_${role}_USER`)
			assert.match(env, new RegExp(`^COMPDIFF_${role}_PASSWORD=`, 'm'), `${kind}: COMPDIFF_${role}_PASSWORD`)
		}
	})
}
