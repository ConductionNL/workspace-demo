/*
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The caption card for recorded demo movies, and the lower third for interviews.
 *
 * One shape, two uses: a cobalt pointy-top hex on the left holding a white mark
 * (the Conduction C, an app glyph, an organisation mark or a person's initials),
 * and a white card attached to it whose right corners are cut at the hex angle,
 * so the card reads as a stretched hex. A caption may point at the thing on
 * screen it is about with one orange leader line (the scene's one orange).
 *
 * Build: this is the source; `node build-card.js` inlines the mark, the app
 * glyphs and the Figtree faces from ./assets and writes card.js. The demo page
 * makes no network request for the card.
 *
 * Use from Playwright:
 *   await page.addInitScript({ path: 'movies/lib/card.js' })   // every navigation
 *   await page.evaluate(fs.readFileSync('movies/lib/card.js', 'utf8'))  // a page already open
 *   await page.evaluate(() => window.movieCard.show({
 *     text: 'Via Koppelingen zoekt Sanne de zaak bij deze mail.',
 *     icon: 'dossiq',                       // 'conduction' | '<app id>' | '<svg …>'
 *     target: '.cn-page-header .primary',   // optional: css selector or {x, y, width, height}
 *     place: 'auto',                        // 'auto' | 'near' | 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right'
 *     route: 'direct',                      // 'direct' | 'elbow': how the leader reaches the target
 *   }))
 *   await page.evaluate(() => window.movieCard.show({ name: 'Karin Verbeek', role: 'Wethouder verkeer, Gemeente Zuiddrecht', icon: 'KV' }))
 *   await page.evaluate(() => window.movieCard.hide())
 *
 * show() resolves when the card and its line are fully in; hide() when the card
 * is gone. The last card is kept in sessionStorage and shown again, without the
 * entrance, after a navigation, until hide() is called. The card never takes
 * pointer events and sits above Nextcloud modals and any iframe.
 */
(function () {
	'use strict'
	// Not in an iframe inside the demo page, except the demo's own tiles.
	if (window !== window.top && window.name !== 'movie-card-demo') return
	if (window.movieCard && window.movieCard.version === 1) return

	const ASSETS = /*__ASSETS__*/{}

	// Colours from the design system's tokens.css (mirrored in preview/films/_lib/brand.js).
	const C = {
		cobalt: '#21468B',
		cobalt600: '#1B3A75',
		cobalt900: '#0A172F',
		orange: '#F36C21',
		white: '#FFFFFF',
	}
	// Motion tokens from preview/films/_lib/motion.js, at 24 fps.
	const FPS = 24
	const frames = (n) => Math.round(n / FPS * 1000)
	const EASE = {
		arrive: 'cubic-bezier(0.2, 0, 0, 1)',
		leave: 'cubic-bezier(0.55, 0, 1, 0.45)',
	}
	const T = { arrive: frames(10), leave: frames(8), line: frames(8), lineHide: frames(4) }

	// Geometry, in px at scale 1 (designed for a 1440 wide frame).
	const R = 44 // hex circumradius: height 2R, width sqrt(3) R
	const HEX_W = Math.sqrt(3) * R
	const CUT_X = HEX_W / 2 // the right corners are cut along a hex side: dx = sqrt(3)/2 R, dy = R/2
	const CUT_Y = R / 2
	const PAD_L = 18
	const PAD_R = 26
	const MARGIN = 36
	const MAX_TEXT = 640

	const STORE = 'movieCard.state'
	const ID = 'movie-card-root'

	const css = `
#${ID}, #${ID} * { box-sizing: border-box; margin: 0; padding: 0; }
#${ID} {
	position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;
	font-family: 'Conduction Figtree', Figtree, system-ui, sans-serif;
	-webkit-font-smoothing: antialiased; letter-spacing: -0.01em;
}
#${ID} .mc-card {
	position: absolute; left: 0; top: 0; opacity: 0;
	filter: drop-shadow(0 6px 12px rgba(10, 23, 47, 0.28));
	will-change: transform, opacity;
}
#${ID} .mc-shape { position: absolute; left: 0; top: 0; overflow: visible; }
#${ID} .mc-icon {
	position: absolute; display: flex; align-items: center; justify-content: center;
	color: ${C.white}; font-weight: 700; line-height: 1; text-align: center;
}
#${ID} .mc-icon svg { display: block; width: 100%; height: 100%; }
#${ID} .mc-text {
	position: absolute; display: flex; flex-direction: column; justify-content: center;
	color: ${C.cobalt}; font-weight: 600; text-wrap: balance;
}
#${ID} .mc-text .mc-name { font-weight: 700; }
#${ID} .mc-text .mc-role { font-weight: 600; color: ${C.cobalt600}; }
#${ID} .mc-measure { position: absolute; left: -99999px; top: 0; visibility: hidden; white-space: normal; }
#${ID} .mc-lead { position: absolute; left: 0; top: 0; width: 100%; height: 100%; overflow: visible; }
#${ID} .mc-lead path { fill: none; stroke: ${C.orange}; stroke-linecap: round; stroke-linejoin: round; }
#${ID} .mc-lead circle { fill: none; stroke: ${C.orange}; }
`

	let root, style, card, shape, iconEl, textEl, measure, lead, leadPath, leadRing
	let state = null // what is shown now, as passed to show()
	let layout = null // the card's box, in viewport px
	let raf = 0
	let lineShown = false

	function fontFace(weight, data) {
		return `@font-face { font-family: 'Conduction Figtree'; font-weight: ${weight}; font-style: normal; src: url(data:font/woff2;base64,${data}) format('woff2'); font-display: block; }\n`
	}

	function ensureRoot() {
		if (root && root.isConnected) return root
		const host = document.documentElement
		root = document.getElementById(ID)
		if (!root) {
			root = document.createElement('div')
			root.id = ID
			root.setAttribute('aria-hidden', 'true')
			style = document.createElement('style')
			style.textContent = Object.keys(ASSETS.fonts || {}).map((w) => fontFace(w, ASSETS.fonts[w])).join('') + css
			root.appendChild(style)
			lead = svgEl('svg', { class: 'mc-lead' })
			leadPath = svgEl('path', {})
			leadRing = svgEl('circle', {})
			lead.appendChild(leadPath)
			lead.appendChild(leadRing)
			lead.style.opacity = '0'
			root.appendChild(lead)
			card = document.createElement('div')
			card.className = 'mc-card'
			shape = svgEl('svg', { class: 'mc-shape' })
			iconEl = document.createElement('div')
			iconEl.className = 'mc-icon'
			textEl = document.createElement('div')
			textEl.className = 'mc-text'
			measure = document.createElement('div')
			measure.className = 'mc-text mc-measure'
			card.appendChild(shape)
			card.appendChild(iconEl)
			card.appendChild(textEl)
			root.appendChild(card)
			root.appendChild(measure)
		}
		// Last child of <html>, so a modal mounted later on <body> still sits below it.
		host.appendChild(root)
		return root
	}

	function svgEl(tag, attrs) {
		const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
		for (const k in attrs) el.setAttribute(k, attrs[k])
		return el
	}

	function scaleFor() {
		return Math.max(0.75, Math.min(1.5, window.innerWidth / 1440))
	}

	function iconMarkup(icon, scale) {
		if (!icon || icon === 'conduction') return ASSETS.mark
		if (/^\s*<svg/i.test(icon)) return icon
		if (ASSETS.glyphs[icon]) return ASSETS.glyphs[icon]
		// Anything else is shown as initials: a person or an organisation without a mark.
		const initials = icon.trim().split(/[\s.]+/).map((p) => p[0] || '').join('').slice(0, 3).toUpperCase()
		const px = Math.round((initials.length > 2 ? 24 : 30) * scale)
		return `<span style="font-size:${px}px">${escapeHtml(initials)}</span>`
	}

	function escapeHtml(s) {
		return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
	}

	function textMarkup(st, scale) {
		if (st.name) {
			return `<div class="mc-name" style="font-size:${Math.round(25 * scale)}px;line-height:1.2">${escapeHtml(st.name)}</div>`
				+ `<div class="mc-role" style="font-size:${Math.round(17 * scale)}px;line-height:1.3;margin-top:${Math.round(3 * scale)}px">${escapeHtml(st.role || '')}</div>`
		}
		return `<div style="font-size:${Math.round(23 * scale)}px;line-height:1.3">${escapeHtml(st.text || '')}</div>`
	}

	// Lays the card out: measures the text, sizes the shape, places the card.
	function render() {
		ensureRoot()
		const s = scaleFor()
		const r = R * s, hexW = HEX_W * s, cutX = CUT_X * s, cutY = CUT_Y * s
		const padL = PAD_L * s, padR = PAD_R * s
		const h = 2 * r

		measure.innerHTML = textMarkup(state, s)
		measure.style.width = 'auto'
		measure.style.maxWidth = Math.min(MAX_TEXT * s, window.innerWidth * 0.5) + 'px'
		const textW = Math.ceil(measure.getBoundingClientRect().width) + 1
		const textH = Math.ceil(measure.getBoundingClientRect().height)
		const cardH = Math.max(h, textH + 2 * 12 * s)
		const w = Math.ceil(hexW + padL + textW + padR + cutX)

		card.style.width = w + 'px'
		card.style.height = cardH + 'px'
		shape.setAttribute('width', w)
		shape.setAttribute('height', cardH)
		shape.setAttribute('viewBox', `0 0 ${w} ${cardH}`)
		const cy = cardH / 2
		const hexTop = cy - r
		const plate = `M${hexW / 2},${hexTop} H${w - cutX} L${w},${hexTop + cutY} V${hexTop + h - cutY} L${w - cutX},${hexTop + h} H${hexW / 2} Z`
		const hex = `M${hexW / 2},${hexTop} L${hexW},${hexTop + r / 2} L${hexW},${hexTop + 1.5 * r} L${hexW / 2},${hexTop + h} L0,${hexTop + 1.5 * r} L0,${hexTop + r / 2} Z`
		shape.innerHTML = `<path d="${plate}" fill="${C.white}"/><path d="${hex}" fill="${C.cobalt}"/>`

		const iconSize = Math.round((state.name && !ASSETS.glyphs[state.icon] && state.icon !== 'conduction' && state.icon ? 46 : 42) * s)
		iconEl.style.width = iconSize + 'px'
		iconEl.style.height = iconSize + 'px'
		iconEl.style.left = Math.round(hexW / 2 - iconSize / 2) + 'px'
		iconEl.style.top = Math.round(cy - iconSize / 2) + 'px'
		iconEl.innerHTML = iconMarkup(state.icon, s)

		textEl.innerHTML = measure.innerHTML
		textEl.style.left = Math.round(hexW + padL) + 'px'
		textEl.style.top = '0'
		textEl.style.height = cardH + 'px'
		textEl.style.width = textW + 'px'

		const t = targetRect()
		const pos = place(state.place || 'auto', w, cardH, t, s)
		card.style.left = Math.round(pos.left) + 'px'
		card.style.top = Math.round(pos.top) + 'px'
		layout = { left: pos.left, top: pos.top, width: w, height: cardH, hexW, cutX, cutY, r, cy, s }
		updateLead(t)
	}

	function targetRect() {
		const t = state && state.target
		if (!t) return null
		if (typeof t === 'string') {
			const el = document.querySelector(t)
			if (!el) return null
			const b = el.getBoundingClientRect()
			return { x: b.left, y: b.top, width: b.width, height: b.height, el }
		}
		return { x: t.x, y: t.y, width: t.width || 0, height: t.height || 0 }
	}

	function place(mode, w, h, t, s) {
		const m = MARGIN * s
		const vw = window.innerWidth, vh = window.innerHeight
		const corners = {
			'bottom-left': { left: m, top: vh - m - h },
			'bottom-right': { left: vw - m - w, top: vh - m - h },
			'top-left': { left: m, top: m },
			'top-right': { left: vw - m - w, top: m },
		}
		if (corners[mode]) return corners[mode]
		if (mode === 'near' && t) {
			// Docked under the target, left-aligned to it; above it when there is no room below.
			const gap = 40 * s
			let left = Math.min(Math.max(m, t.x), vw - m - w)
			let top = t.y + t.height + gap
			if (top + h > vh - m) top = t.y - gap - h
			if (top < m) top = vh - m - h
			return { left, top }
		}
		// auto: bottom-left, unless the target lives there, then bottom-right.
		if (t) {
			const bl = corners['bottom-left']
			const clear = 24 * s
			const overlaps = t.x < bl.left + w + clear && t.x + t.width > bl.left - clear && t.y + t.height > bl.top - clear
			if (overlaps) return corners['bottom-right']
		}
		return corners['bottom-left']
	}

	// The leader line: from the card's straight edge nearest the target to the
	// target's nearest edge, ending in a ring. Hidden when the target is off screen.
	function updateLead(t) {
		if (!t || !layout || state.name) return setLine(false)
		const vw = window.innerWidth, vh = window.innerHeight
		const onScreen = t.x + t.width > 0 && t.x < vw && t.y + t.height > 0 && t.y < vh
		if (!onScreen) return setLine(false)
		const L = layout, s = L.s
		const tcx = t.x + t.width / 2, tcy = t.y + t.height / 2
		const cardBottom = L.top + L.height, cardRight = L.left + L.width
		const above = tcy < L.top, below = tcy > cardBottom
		let start, end
		if (above || below) {
			const y = above ? L.top : cardBottom
			const x = Math.min(Math.max(tcx, L.left + L.hexW + 8 * s), cardRight - L.cutX - 8 * s)
			start = { x, y }
			end = above ? { x: tcx, y: t.y + t.height + 6 * s } : { x: tcx, y: t.y - 6 * s }
		} else {
			const right = tcx > cardRight
			start = { x: right ? cardRight : L.left, y: L.top + L.cy }
			end = right ? { x: t.x - 6 * s, y: tcy } : { x: t.x + t.width + 6 * s, y: tcy }
		}
		const route = state.route || 'direct'
		let d
		if (route === 'elbow') {
			// Orthogonal: out of the card's right edge when the target is beside or above
			// it, then a rounded turn into the target; otherwise up from the top edge and
			// across. Reads as a callout rather than a slash across the screen.
			const fromRight = tcx > cardRight - L.cutX
			if (fromRight) {
				start = { x: cardRight - L.cutX / 2, y: L.top + L.cy }
				const dirY = tcy < start.y ? -1 : 1
				end = { x: tcx, y: dirY < 0 ? t.y + t.height + 6 * s : t.y - 6 * s }
				const rr = Math.min(24 * s, Math.abs(end.x - start.x) / 2, Math.abs(end.y - start.y) / 2)
				d = `M${start.x},${start.y} H${end.x - rr} Q${end.x},${start.y} ${end.x},${start.y + dirY * rr} V${end.y}`
			} else {
				const dirY = above ? -1 : 1, dirX = tcx >= start.x ? 1 : -1
				start = { x: Math.min(Math.max(L.left + L.hexW + 16 * s, L.left + L.hexW + 16 * s), cardRight - L.cutX - 8 * s), y: above ? L.top : cardBottom }
				end = dirX > 0 ? { x: t.x - 6 * s, y: tcy } : { x: t.x + t.width + 6 * s, y: tcy }
				const rr = Math.min(24 * s, Math.abs(end.y - start.y) / 2, Math.abs(end.x - start.x) / 2)
				d = `M${start.x},${start.y} V${end.y - dirY * rr} Q${start.x},${end.y} ${start.x + dirX * rr},${end.y} H${end.x}`
			}
		} else {
			d = `M${start.x},${start.y} L${end.x},${end.y}`
		}
		leadPath.setAttribute('d', d)
		leadPath.setAttribute('stroke-width', 3 * s)
		leadRing.setAttribute('cx', end.x + (end.x < tcx ? -6 * s : end.x > tcx ? 6 * s : 0))
		leadRing.setAttribute('cy', end.y + (end.y < tcy ? -6 * s : end.y > tcy ? 6 * s : 0))
		leadRing.setAttribute('r', 7 * s)
		leadRing.setAttribute('stroke-width', 3 * s)
		const len = leadPath.getTotalLength()
		leadPath.style.strokeDasharray = len
		setLine(true, len)
	}

	let lineLen = 0
	function setLine(on, len) {
		if (on) {
			if (!lineShown) {
				lineShown = true
				lead.style.transition = `opacity ${T.line}ms ${EASE.arrive}`
				lead.style.opacity = '1'
				leadPath.style.transition = 'none'
				leadPath.style.strokeDashoffset = len
				void leadPath.getBoundingClientRect()
				leadPath.style.transition = `stroke-dashoffset ${T.line}ms ${EASE.arrive}`
				leadPath.style.strokeDashoffset = '0'
			} else if (len !== lineLen) {
				leadPath.style.transition = 'none'
				leadPath.style.strokeDashoffset = '0'
			}
			lineLen = len
		} else if (lineShown) {
			lineShown = false
			lead.style.transition = `opacity ${T.lineHide}ms ${EASE.leave}`
			lead.style.opacity = '0'
		}
	}

	function follow() {
		cancelAnimationFrame(raf)
		if (!state) return
		const tick = () => {
			if (!state) return
			const t = targetRect()
			if (t && typeof state.target === 'string' && !t.el.isConnected) setLine(false)
			else updateLead(t)
			raf = requestAnimationFrame(tick)
		}
		if (state.target) raf = requestAnimationFrame(tick)
	}

	function onResize() {
		if (state) render()
	}

	function save() {
		try {
			if (state) sessionStorage.setItem(STORE, JSON.stringify(state))
			else sessionStorage.removeItem(STORE)
		} catch (e) { /* storage may be blocked; the card then lives for this page only */ }
	}

	function fontsReady() {
		if (!document.fonts || !document.fonts.load) return Promise.resolve()
		return Promise.all([document.fonts.load("600 20px 'Conduction Figtree'"), document.fonts.load("700 20px 'Conduction Figtree'")]).catch(() => {})
	}

	function whenReady(fn) {
		if (document.body) return fn()
		document.addEventListener('DOMContentLoaded', fn, { once: true })
	}

	function show(opts, instant) {
		return new Promise((resolve) => whenReady(async () => {
			state = Object.assign({}, opts)
			save()
			ensureRoot()
			await fontsReady()
			lineShown = false
			lead.style.transition = 'none'
			lead.style.opacity = '0'
			render()
			window.addEventListener('resize', onResize)
			window.addEventListener('scroll', onResize, true)
			follow()
			const dy = 14 * layout.s
			if (instant) {
				card.style.transition = 'none'
				card.style.transform = 'none'
				card.style.opacity = '1'
				return resolve()
			}
			card.style.transition = 'none'
			card.style.transform = `translateY(${dy}px)`
			card.style.opacity = '0'
			void card.getBoundingClientRect()
			card.style.transition = `transform ${T.arrive}ms ${EASE.arrive}, opacity ${T.arrive}ms ${EASE.arrive}`
			card.style.transform = 'none'
			card.style.opacity = '1'
			setTimeout(resolve, T.arrive + (state.target ? T.line : 0) + frames(1))
		}))
	}

	function hide() {
		return new Promise((resolve) => {
			if (!state || !card) { state = null; save(); return resolve() }
			state = null
			save()
			cancelAnimationFrame(raf)
			window.removeEventListener('resize', onResize)
			window.removeEventListener('scroll', onResize, true)
			setLine(false)
			const dy = 10 * (layout ? layout.s : 1)
			card.style.transition = `transform ${T.leave}ms ${EASE.leave}, opacity ${T.leave}ms ${EASE.leave}`
			card.style.transform = `translateY(${dy}px)`
			card.style.opacity = '0'
			setTimeout(() => { card.style.transform = 'none'; resolve() }, T.leave + frames(1))
		})
	}

	window.movieCard = {
		version: 1,
		show: (opts) => show(opts, false),
		hide,
		/** The card's box in viewport px, for tests and for composing a frame. */
		layout: () => layout && Object.assign({}, layout),
		icons: Object.keys(ASSETS.glyphs).concat('conduction'),
	}

	// After a navigation the last card comes straight back, without its entrance.
	try {
		const kept = sessionStorage.getItem(STORE)
		if (kept) show(JSON.parse(kept), true)
	} catch (e) { /* nothing kept */ }
})()
