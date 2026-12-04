#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Takes the README screenshots of a running demo by the boards of a compdiff
// spec: <name>-login.png (the row whose route is /login) and <name>-start.png
// (the row of board LpToday, else LpStart). Each is taken the way compdiff
// opens the live page for that board: the row's route, account (--login),
// language (--lang), width (--width), clock and steps, the board's height,
// first-run dialogs suppressed, and only once no widget is still loading.
// take.sh sets up the environment; run it through take.sh.
//
//   node take.mjs --spec <spec.tsv> --ds <design-system> --base <url> --name <name> --out <dir>
//
// Environment: the spec's accounts (COMPDIFF_USER, COMPDIFF_<ROLE>_USER and
// their passwords), COMPDIFF_SKIP_FIRST_RUN, CHROME and PLAYWRIGHT_MODULE.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
	if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]])
	return acc
}, []))
for (const key of ['spec', 'ds', 'base', 'name', 'out']) {
	if (!args[key]) {
		console.error('usage: node take.mjs --spec <spec.tsv> --ds <design-system> --base <url> --name <name> --out <dir>')
		process.exit(2)
	}
}

// compdiff's own helpers, so a screenshot waits for the page exactly as a measurement does.
const compdiff = path.resolve(args.ds, 'scripts', 'screens', 'compdiff')
const load = (file) => import(pathToFileURL(path.join(compdiff, file)).href)
const { accountFor, browserEnv, logIn, onLoginPage, trackRequests, waitForQuiet, waitForTables, waitForLoaded, loadingIndicators, resetScroll, waitForTransitions, focusRingsOff, parkPointer } = await load('live.mjs')
const { parseWidth, parseClock, parseSteps, playSteps } = await load('steps.mjs')
const { boardUrl } = await load('boardurl.mjs')
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')

/**
 * The rows of a compdiff spec: board, route and flags, as compdiff reads them (a flag followed by another flag, or by
 * nothing, is true).
 *
 * @param {string} file The spec.
 * @return {Array<{board: string, route: string, flags: object}>} The rows.
 */
function readSpec(file) {
	return fs.readFileSync(file, 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((line) => {
		const [board, route, ...rest] = line.split('\t')
		const flags = {}
		rest.forEach((a, i) => {
			if (a.startsWith('--')) flags[a.slice(2)] = rest[i + 1] === undefined || rest[i + 1].startsWith('--') ? 'true' : rest[i + 1]
		})
		return { board, route, flags }
	})
}

const rows = readSpec(args.spec)
const byBoard = (name) => rows.find((r) => r.board === name || r.board.endsWith(`-${name}`))
const shots = [
	{ kind: 'login', row: rows.find((r) => r.route.split('?')[0] === '/login') },
	{ kind: 'start', row: byBoard('LpToday') || byBoard('LpStart') },
]

/**
 * The height compdiff measures a board at: its [data-board] element, rendered at the row's width, language and
 * design system.
 *
 * @param {object} browser A Playwright browser.
 * @param {object} row The spec row.
 * @param {number} width The row's width.
 * @return {Promise<number>} The board's height in pixels.
 */
async function boardHeight(browser, row, width) {
	const file = path.resolve(args.ds, 'preview', 'screens', 'boards', `${row.board}.html`)
	if (!fs.existsSync(file)) throw new Error(`board not found: ${file}`)
	const ctx = await browser.newContext({ viewport: { width, height: 1200 }, deviceScaleFactor: 1 })
	try {
		const page = await ctx.newPage()
		await page.goto(boardUrl(file, { lang: row.flags.lang, ds: row.flags.ds }), { waitUntil: 'load', timeout: 90000 })
		if (row.flags.lang) await page.evaluate(() => (window.screensI18n && window.screensI18n.done) || null).catch(() => null)
		await page.waitForTimeout(800)
		return await page.evaluate(() => Math.ceil((document.querySelector('[data-board]') || document.body).getBoundingClientRect().height) || 1070)
	} finally {
		await ctx.close()
	}
}

/**
 * Opens the row's route as its account at the board's size, waits until it has loaded, and writes the screenshot.
 *
 * @param {object} row The spec row.
 * @param {string} file Where the png goes.
 * @return {Promise<void>}
 */
async function take(row, file) {
	const width = parseWidth(row.flags.width)
	const clock = parseClock(row.flags.clock)
	const steps = row.flags.steps ? parseSteps(row.flags.steps) : []
	const account = accountFor(row.flags.login, process.env)
	const locale = row.flags.lang === 'en' ? 'en-GB' : 'nl-NL'
	const browser = await chromium.launch({
		executablePath: process.env.CHROME || undefined,
		headless: true,
		args: ['--no-sandbox', '--hide-scrollbars', `--lang=${locale}`, ...(row.flags.lang ? ['--allow-file-access-from-files'] : [])],
		env: browserEnv(process.env),
	})
	try {
		const height = await boardHeight(browser, row, width)
		const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, locale })
		if (clock) await ctx.clock.setFixedTime(clock)
		const skip = (process.env.COMPDIFF_SKIP_FIRST_RUN || '').split(',').filter(Boolean)
		if (skip.length && !row.route.startsWith('/settings/')) {
			await ctx.addInitScript((list) => {
				try { for (const a of list) { localStorage.setItem(`cn-support-dialog-shown:${a}`, '1'); localStorage.setItem(`cn-walkthrough-seen:${a}`, '999.0.0') } } catch (e) {}
			}, skip)
			for (const a of skip) await ctx.route(new RegExp(`/apps/${a}/api/setup/status`), (route) => route.fulfill({ status: 403, contentType: 'application/json', body: '{"message":"skip-first-run"}' }))
		}
		const page = await ctx.newPage()
		const requests = trackRequests(page)
		const target = /^https?:\/\//.test(row.route) ? row.route : args.base + row.route
		if (account) await logIn(page, args.base, account)
		await page.goto(target, { waitUntil: 'load', timeout: 180000 }).catch(() => {})
		if (account && onLoginPage(page)) throw new Error(`${row.board}: still on the login page after logging in as ${account.user}`)
		await waitForQuiet(page, requests, { min: 1000, max: 30000, quiet: 1500 })
		await playSteps(page, steps)
		await waitForQuiet(page, requests, { min: 1500, max: 8000, quiet: 1500 })
		await waitForTables(page)
		if (!(await waitForLoaded(page, { timeout: 60000 }))) {
			const still = await page.evaluate(loadingIndicators).catch(() => [])
			throw new Error(`${row.board}: still loading after 60 s: ${still.join('; ') || '(nothing named)'}`)
		}
		await resetScroll(page)
		await parkPointer(page)
		await page.evaluate(focusRingsOff).catch(() => 0)
		await waitForTransitions(page).catch(() => {})
		await page.screenshot({ path: file, clip: { x: 0, y: 0, width, height } })
		console.log(`${path.basename(file)}: board ${row.board}, ${row.route}, ${account ? account.user : 'signed out'}, ${row.flags.lang || 'nl'}, ${width}x${height}`)
	} finally {
		await browser.close()
	}
}

fs.mkdirSync(args.out, { recursive: true })
let failed = 0
for (const { kind, row } of shots) {
	if (!row) {
		console.error(`${args.spec} has no board for the ${kind} page; ${args.name}-${kind}.png not taken`)
		failed++
		continue
	}
	try {
		await take(row, path.join(args.out, `${args.name}-${kind}.png`))
	} catch (e) {
		console.error(`${args.name}-${kind}.png not taken: ${e.message.split('\n')[0]}`)
		failed++
	}
}
process.exit(failed ? 1 : 0)
