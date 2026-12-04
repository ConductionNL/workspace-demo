#!/usr/bin/env node
/*
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Writes card.js from card.src.js with the assets inlined: the caption icons
 * (Lucide, ISC, under our own names in assets/icons), the white Conduction
 * mark, the app glyphs and the Figtree 600 and 700 faces, so the script that
 * runs inside a demo page makes no network request.
 *
 *   node movies/lib/build-card.js
 *
 * The assets are copies of brand/assets in the design-system repo; refresh
 * them from there when a glyph changes.
 */
const fs = require('fs')
const path = require('path')

const dir = __dirname
const assets = path.join(dir, 'assets')

// An SVG as it will sit inside the hex: no XML prologue, no title or comment.
const svg = (file) => fs.readFileSync(file, 'utf8')
	.replace(/<\?xml[^>]*\?>/, '')
	.replace(/<!--[\s\S]*?-->/g, '')
	.replace(/<title>[\s\S]*?<\/title>/g, '')
	.replace(/\s+/g, ' ')
	.trim()

const glyphs = {}
for (const f of fs.readdirSync(path.join(assets, 'glyphs')).sort()) {
	if (f.endsWith('.svg')) glyphs[f.replace(/\.svg$/, '')] = svg(path.join(assets, 'glyphs', f))
}
const icons = {}
for (const f of fs.readdirSync(path.join(assets, 'icons')).sort()) {
	if (f.endsWith('.svg')) icons[f.replace(/\.svg$/, '')] = svg(path.join(assets, 'icons', f))
}
const fonts = {}
for (const w of [600, 700]) {
	fonts[w] = fs.readFileSync(path.join(assets, 'fonts', `Figtree-${w}-latin.woff2`)).toString('base64')
}
const bundle = { mark: svg(path.join(assets, 'avatar-conduction-white.svg')), icons, glyphs, fonts }

const src = fs.readFileSync(path.join(dir, 'card.src.js'), 'utf8')
const marker = '/*__ASSETS__*/{}'
if (!src.includes(marker)) throw new Error('card.src.js: assets marker not found')
const out = src.replace(marker, JSON.stringify(bundle))
fs.writeFileSync(path.join(dir, 'card.js'), out)
console.log(`card.js: ${(out.length / 1024).toFixed(0)} kB, ${Object.keys(icons).length} icons, ${Object.keys(glyphs).length} glyphs, fonts ${Object.keys(fonts).join(' ')}`)
