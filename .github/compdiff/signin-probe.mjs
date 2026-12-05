// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Diagnostic (lane KPB): signs the business account in through the portal's
// in-page form in a real browser and writes every sign-in request, its answer,
// the cookies and the platform's login messages on the landing page.
//   node signin-probe.mjs <base> <user> <password> <outfile>
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_MODULE)
const [base, user, password, outfile] = process.argv.slice(2)
const lines = []
const log = (...a) => lines.push(a.join(' '))
const interesting = (u) => /\/login|csrftoken|session\/nextcloud|\/mijn/.test(u)

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {})
try {
	const context = await browser.newContext()
	const page = await context.newPage()
	page.on('console', (m) => { if (m.type() === 'error') log('console', m.text().slice(0, 300)) })
	page.on('request', async (r) => {
		if (!interesting(r.url())) return
		const h = await r.allHeaders()
		const cookies = (h.cookie || '').split(';').map((c) => c.split('=')[0].trim()).filter(Boolean).join(',')
		let body = r.postData() || ''
		body = body.replace(/password=[^&]*/, 'password=***').replace(/requesttoken=([^&]{0,12})[^&]*/, 'requesttoken=$1…')
		log('REQ', r.method(), r.url(), r.resourceType(), 'cookies=' + cookies, 'origin=' + (h.origin || ''), 'sec-fetch-site=' + (h['sec-fetch-site'] || ''), body ? 'body=' + body : '')
	})
	page.on('response', async (r) => {
		if (!interesting(r.url())) return
		const h = await r.allHeaders()
		const set = (h['set-cookie'] || '').split('\n').map((c) => c.split(';')[0].split('=')[0]).join(',')
		log('RES', r.status(), r.url(), 'location=' + (h.location || ''), 'set-cookie=' + set)
	})
	await page.goto(`${base}/apps/portaliq/site?portal=mijn-kvk&route=%2Fmijn`, { waitUntil: 'networkidle', timeout: 60000 })
	const forms = await page.locator('[data-testid=site-signin-password-form]').count()
	log('forms on page', forms)
	const form = page.locator('[data-testid=site-signin-password-form]').first()
	log('form action', await form.getAttribute('action'))
	log('hidden redirect_url', await form.locator('input[name=redirect_url]').inputValue())
	log('cookies before', JSON.stringify((await context.cookies()).map((c) => [c.name, c.path, c.sameSite, c.httpOnly])))
	await form.locator('[data-testid=site-signin-password-user]').fill(user)
	await form.locator('[data-testid=site-signin-password-password]').fill(password)
	await form.locator('button[type=submit]').click()
	await page.waitForTimeout(15000)
	log('landed', page.url())
	log('cookies after', JSON.stringify((await context.cookies()).map((c) => [c.name, c.path, c.sameSite])))
	for (const id of ['core-loginErrors', 'core-loginMessages', 'core-loginUsername']) {
		const v = await page.locator(`#initial-state-${id}`).getAttribute('value').catch(() => null)
		if (v) log(id, Buffer.from(v, 'base64').toString())
	}
	log('error text', (await page.locator('[role=alert], .warning, .error').allInnerTexts().catch(() => [])).join(' | '))
} catch (e) {
	log('probe error', String(e).slice(0, 500))
} finally {
	await browser.close()
	writeFileSync(outfile, lines.join('\n') + '\n')
}
