#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Takes the loading state of a running demo's start page, so a reader can set
// it beside the loaded page: the board's start row (LpToday, else LpStart) of
// a compdiff spec, at the board's width, as its account. Writes to --out:
//   <name>-loaded.png        the page once every widget has loaded
//   <name>-shell.png         launchpad's scripts held: the server-drawn first-paint shell
//   <name>-wait-<ms>.png     scripts free, widget data held: a filmstrip of the waiting page
//   <name>-numbers.json      the page ground and the waiting cards' corners, top line and padding
// Run it through take.sh.
//
//   node take.mjs --spec <spec.tsv> --ds <design-system> --base <url> --name <name> --out <dir>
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

const compdiff = path.resolve(args.ds, 'scripts', 'screens', 'compdiff')
const load = (file) => import(pathToFileURL(path.join(compdiff, file)).href)
const { accountFor, browserEnv, logIn, trackRequests, waitForQuiet, waitForLoaded } = await load('live.mjs')
const { parseWidth } = await load('steps.mjs')
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')

const rows = fs.readFileSync(args.spec, 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((line) => {
	const [board, route, ...rest] = line.split('\t')
	const flags = {}
	rest.forEach((a, i) => {
		if (a.startsWith('--')) flags[a.slice(2)] = rest[i + 1] === undefined || rest[i + 1].startsWith('--') ? 'true' : rest[i + 1]
	})
	return { board, route, flags }
})
const byBoard = (name) => rows.find((r) => r.board === name || r.board.endsWith(`-${name}`))
const row = byBoard('LpToday') || byBoard('LpStart')
if (!row) {
	console.error(`${args.spec} has no LpToday or LpStart row`)
	process.exit(1)
}

// Launchpad's own bundle (held for the shell) and the widgets' data (held for the filmstrip): every
// other app's API and launchpad's widget sources; the dashboard itself, the header and thematiq load.
const SCRIPTS = /\/apps\/launchpad\/js\//
const DATA = /\/(index\.php\/)?apps\/(?!launchpad\/|thematiq\/|theming\/|notifications\/)[a-z_]+\/|\/ocs\/v2\.php\/apps\/(?!launchpad\/|thematiq\/|theming\/|notifications\/|provisioning_api\/)|\/remote\.php\/dav\/|\/apps\/launchpad\/api\/(widgets\/|livetile|weather|people|office-tiles|resources|status-reports|work-packages|catalogue|analytics|activity-report|reports|announcements|tiles\/)/
const HOLD = 120000

const width = parseWidth(row.flags.width)
const height = 1080
const account = accountFor(row.flags.login, process.env)
const locale = row.flags.lang === 'en' ? 'en-GB' : 'nl-NL'
const browser = await chromium.launch({
	executablePath: process.env.CHROME || undefined,
	headless: true,
	args: ['--no-sandbox', '--hide-scrollbars', `--lang=${locale}`],
	env: browserEnv(process.env),
})
fs.mkdirSync(args.out, { recursive: true })
const out = (f) => path.join(args.out, `${args.name}-${f}`)
const target = args.base + row.route

/** The numbers a reader compares: the ground under the page and the waiting cards' frame. */
function numbers() {
	const bg = (el) => el ? getComputedStyle(el).backgroundColor : null
	const card = document.querySelector('.lp-fp__f > *') || document.querySelector('[class*="skeleton"], [class*="placeholder"], .cn-widget-wrapper')
	const cs = card ? getComputedStyle(card) : null
	return {
		shell: !!document.querySelector('#launchpad-first-paint'),
		shellGround: bg(document.querySelector('.lp-fp')),
		contentGround: bg(document.querySelector('#app-content') || document.querySelector('#app-content-vue')),
		bodyGround: bg(document.body),
		card: cs ? { class: card.className.toString().slice(0, 120), radius: cs.borderRadius, borderTop: cs.borderTop, padding: cs.padding, background: cs.backgroundColor, animation: cs.animationName } : null,
		animated: [...document.querySelectorAll('*')].filter((e) => getComputedStyle(e).animationName !== 'none').length,
		status: (document.querySelector('[role=status]') || {}).textContent || null,
	}
}

async function session(hold) {
	const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, locale })
	const skip = (process.env.COMPDIFF_SKIP_FIRST_RUN || '').split(',').filter(Boolean)
	await ctx.addInitScript((list) => {
		try { for (const a of list) { localStorage.setItem(`cn-support-dialog-shown:${a}`, '1'); localStorage.setItem(`cn-walkthrough-seen:${a}`, '999.0.0') } } catch (e) {}
	}, skip)
	const page = await ctx.newPage()
	if (account) await logIn(page, args.base, account)
	if (hold) {
		await ctx.route(hold, (route) => setTimeout(() => route.continue().catch(() => {}), HOLD))
	}
	return { ctx, page }
}

const result = { board: row.board, route: row.route, width }
try {
	// Loaded.
	{
		const { ctx, page } = await session(null)
		const requests = trackRequests(page)
		await page.goto(target, { waitUntil: 'load', timeout: 180000 }).catch(() => {})
		await waitForQuiet(page, requests, { min: 1500, max: 30000, quiet: 1500 })
		await waitForLoaded(page, { timeout: 60000 })
		await page.waitForTimeout(1500)
		await page.screenshot({ path: out('loaded.png') })
		result.loaded = await page.evaluate(numbers)
		await ctx.close()
	}
	// The shell: launchpad's scripts held.
	{
		const { ctx, page } = await session(SCRIPTS)
		await page.goto(target, { waitUntil: 'commit', timeout: 180000 }).catch(() => {})
		await page.waitForSelector('#launchpad-first-paint', { timeout: 30000 }).catch(() => {})
		await page.waitForTimeout(2500)
		await page.screenshot({ path: out('shell.png') })
		result.shell = await page.evaluate(numbers)
		await ctx.close().catch(() => {})
	}
	// The waiting page: scripts free, widget data held.
	{
		const { ctx, page } = await session(DATA)
		const t0 = Date.now()
		await page.goto(target, { waitUntil: 'commit', timeout: 180000 }).catch(() => {})
		result.wait = {}
		for (const ms of [1500, 4000, 8000, 14000]) {
			await page.waitForTimeout(Math.max(0, ms - (Date.now() - t0)))
			await page.screenshot({ path: out(`wait-${ms}.png`) })
			result.wait[ms] = await page.evaluate(numbers).catch((e) => ({ error: e.message }))
		}
		await ctx.close().catch(() => {})
	}
} finally {
	fs.writeFileSync(out('numbers.json'), JSON.stringify(result, null, 2))
	console.log(JSON.stringify(result, null, 2))
	await browser.close()
}
