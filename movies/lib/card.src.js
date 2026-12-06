/*
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The caption card for recorded demo movies, and the lower third for interviews.
 *
 * One shape, two uses: a cobalt pointy-top hex on the left holding a white mark
 * (an icon that fits the caption, the Conduction C, an app glyph, an
 * organisation mark or a person's initials), and a smaller white card that sits
 * inside the hex's height, centred, with rounded corners on its free side (the
 * design system's card radius); the hex's own corners take the small radius of
 * the same scale, so the pair reads as one family. A caption may point at the thing on screen
 * it is about with one orange leader line ending in an arrow (the scene's one
 * orange).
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
 *     icon: 'link',                         // an icon name (movieCard.icons) | 'conduction' | '<app id>' | '<svg …>' | initials text
 *     target: '.cn-page-header .primary',   // optional: css selector or {x, y, width, height}
 *     place: 'auto',                        // 'auto' | 'near' | 'bottom-left' | 'bottom-right' | 'top-left' | 'top-right'
 *     route: 'elbow',                       // 'elbow' | 'direct': how the leader reaches the target
 *   }))
 *   await page.evaluate(() => window.movieCard.show({ name: 'Karin Verbeek', role: 'Wethouder verkeer, Gemeente Zuiddrecht', icon: 'KV' }))
 *   await page.evaluate(() => window.movieCard.hide())
 *
 * show() resolves when the card and its line are fully in; hide() when the card
 * is gone. The last card is kept in sessionStorage and shown again, without the
 * entrance, after a navigation, until hide() is called. The card never takes
 * pointer events and sits above Nextcloud modals and any iframe.
 *
 * Entrance, at 24 fps: the hex lands first (frames 0 to 8), the card unfolds
 * out of the hex (4 to 14), the text comes with it (8 to 14), the line draws
 * (14 to 22) and the arrow lands (22 to 25). Exit: the line goes first (0 to 4),
 * the card folds back into the hex (0 to 8), the hex leaves (4 to 10).
 * movieCard.seek(ms) pauses the running entrance at a time, for frame strips.
 */
(function () {
	'use strict'
	// Not in an iframe inside the page, except the demo's own tiles.
	if (window !== window.top && window.name !== 'movie-card-demo') return
	if (window.movieCard && window.movieCard.version === 4) return

	const ASSETS = /*__ASSETS__*/{}

	// Colours from the design system's tokens.css (mirrored in preview/films/_lib/brand.js).
	const C = {
		cobalt: '#21468B',
		cobalt600: '#1B3A75',
		orange: '#F36C21',
		white: '#FFFFFF',
	}
	// Motion tokens from preview/films/_lib/motion.js, at 24 fps.
	const FPS = 24
	const F = (n) => Math.round(n / FPS * 1000)
	const EASE = {
		arrive: 'cubic-bezier(0.2, 0, 0, 1)',
		leave: 'cubic-bezier(0.55, 0, 1, 0.45)',
	}

	// Geometry at scale 1 (designed for a 1440 wide frame), on an 8 px grid where a hex allows it.
	const R = 44 // hex circumradius: height 88, width 76.2
	const HEX_W = Math.sqrt(3) * R
	const CARD_H = 72 // the card sits inside the hex's height, centred
	const ROUND_HEX = 4 // corner radius of the cobalt hex: --radius-sm
	const ROUND_CARD = 10 // corner radius of the card's free corners: --radius-lg, the card radius
	const ICON = 50 // a caption icon on the hex; filled marks (the C, app glyphs) take ICON_FILL
	const ICON_FILL = 44
	const PAD_L = 16
	const PAD_R = 24
	const MARGIN = 40
	const MAX_TEXT = 640
	const LINE_W = 3
	const ARROW_L = 5 * LINE_W
	const ARROW_W = 4 * LINE_W
	const GAP = 4 // between the arrow tip and the target's edge

	const STORE = 'movieCard.state'
	const ID = 'movie-card-root'

	const css = `
#${ID}, #${ID} * { box-sizing: border-box; margin: 0; padding: 0; }
#${ID} {
	position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;
	font-family: 'Conduction Figtree', Figtree, system-ui, sans-serif;
	-webkit-font-smoothing: antialiased; letter-spacing: -0.01em;
}
#${ID} .mc-card { position: absolute; left: 0; top: 0; filter: drop-shadow(0 4px 10px rgba(10, 23, 47, 0.28)); }
#${ID} .mc-plate { position: absolute; left: 0; top: 0; }
#${ID} .mc-hex { position: absolute; left: 0; top: 0; }
#${ID} .mc-icon {
	position: absolute; display: flex; align-items: center; justify-content: center;
	color: ${C.white}; font-weight: 700; line-height: 1; text-align: center; letter-spacing: 0;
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
#${ID} .mc-lead polygon { fill: ${C.orange}; }
`

	let root, style, card, plate, hexEl, iconEl, textEl, measure, lead, leadPath, arrowG, arrow
	let state = null // what is shown now, as passed to show()
	let layout = null // the card's box, in viewport px
	let raf = 0
	let lineShown = false
	let lineLen = 0
	let running = [] // the animations of the current entrance or exit
	let holdLine = false // true while the card is still entering: the line waits
	let lineOffset = 0 // ms into the entrance at which the line's animations were started

	function fontFace(weight, data) {
		return `@font-face { font-family: 'Conduction Figtree'; font-weight: ${weight}; font-style: normal; src: url(data:font/woff2;base64,${data}) format('woff2'); font-display: block; }\n`
	}

	function svgEl(tag, attrs) {
		const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
		for (const k in attrs) el.setAttribute(k, attrs[k])
		return el
	}

	function ensureRoot() {
		if (root && root.isConnected) return root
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
			arrowG = svgEl('g', {})
			arrow = svgEl('polygon', {})
			arrowG.appendChild(arrow)
			lead.appendChild(leadPath)
			lead.appendChild(arrowG)
			lead.style.opacity = '0'
			root.appendChild(lead)
			card = document.createElement('div')
			card.className = 'mc-card'
			plate = svgEl('svg', { class: 'mc-plate' })
			textEl = document.createElement('div')
			textEl.className = 'mc-text'
			hexEl = svgEl('svg', { class: 'mc-hex' })
			iconEl = document.createElement('div')
			iconEl.className = 'mc-icon'
			measure = document.createElement('div')
			measure.className = 'mc-text mc-measure'
			card.appendChild(plate)
			card.appendChild(textEl)
			card.appendChild(hexEl)
			card.appendChild(iconEl)
			root.appendChild(card)
			root.appendChild(measure)
		}
		// Last child of <html>, so a modal mounted later on <body> still sits below it.
		document.documentElement.appendChild(root)
		return root
	}

	// A closed polygon with its corners rounded: r is one radius for every corner,
	// or one per corner (0 keeps a corner sharp). A rounded corner becomes a short
	// quadratic curve between two points r along its edges (clamped to a half edge).
	function roundedPath(points, r) {
		const n = points.length
		let d = ''
		for (let i = 0; i < n; i++) {
			const p = points[i], a = points[(i + n - 1) % n], b = points[(i + 1) % n]
			const ri = Array.isArray(r) ? r[i] : r
			const cmd = i === 0 ? 'M' : 'L'
			if (!ri) { d += `${cmd}${p[0].toFixed(2)},${p[1].toFixed(2)} `; continue }
			const la = Math.hypot(p[0] - a[0], p[1] - a[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1])
			const ra = Math.min(ri, la / 2), rb = Math.min(ri, lb / 2)
			const p1 = [p[0] + (a[0] - p[0]) / la * ra, p[1] + (a[1] - p[1]) / la * ra]
			const p2 = [p[0] + (b[0] - p[0]) / lb * rb, p[1] + (b[1] - p[1]) / lb * rb]
			d += `${cmd}${p1[0].toFixed(2)},${p1[1].toFixed(2)} Q${p[0].toFixed(2)},${p[1].toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)} `
		}
		return d + 'Z'
	}

	function scaleFor() {
		return Math.max(0.75, Math.min(1.5, window.innerWidth / 1440))
	}

	function escapeHtml(s) {
		return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
	}

	function iconMarkup(icon, scale) {
		if (!icon || icon === 'conduction') return ASSETS.mark
		if (/^\s*<svg/i.test(icon)) return icon
		if (ASSETS.icons[icon]) return ASSETS.icons[icon]
		if (ASSETS.glyphs[icon]) return ASSETS.glyphs[icon]
		// Anything else is shown as initials: a person or an organisation without a mark.
		const initials = icon.trim().split(/[\s.]+/).map((p) => p[0] || '').join('').slice(0, 3).toUpperCase()
		const px = Math.round((initials.length > 2 ? 24 : 30) * scale)
		return `<span style="font-size:${px}px;transform:translateY(${Math.round(scale)}px)">${escapeHtml(initials)}</span>`
	}

	function textMarkup(st, scale) {
		const px = (n) => Math.round(n * scale) + 'px'
		if (st.name) {
			return `<div class="mc-name" style="font-size:${px(24)};line-height:${px(28)}">${escapeHtml(st.name)}</div>`
				+ `<div class="mc-role" style="font-size:${px(16)};line-height:${px(20)};margin-top:${px(2)}">${escapeHtml(st.role || '')}</div>`
		}
		return `<div style="font-size:${px(22)};line-height:${px(28)}">${escapeHtml(st.text || '')}</div>`
	}

	// Lays the card out: measures the text, sizes the shapes, places the card.
	function render() {
		ensureRoot()
		const s = scaleFor()
		const r = R * s, hexW = HEX_W * s, hexH = 2 * r
		const cardH = CARD_H * s
		const padL = PAD_L * s, padR = PAD_R * s

		measure.innerHTML = textMarkup(state, s)
		measure.style.maxWidth = Math.min(MAX_TEXT * s, window.innerWidth * 0.5) + 'px'
		const textW = Math.ceil(measure.getBoundingClientRect().width) + 1
		const w = Math.ceil(hexW + padL + textW + padR)
		const cy = hexH / 2
		const top = cy - cardH / 2

		card.style.width = w + 'px'
		card.style.height = hexH + 'px'

		// The plate: starts under the hex, ends in a hex end of circumradius cardH/2.
		plate.setAttribute('width', w)
		plate.setAttribute('height', hexH)
		plate.setAttribute('viewBox', `0 0 ${w} ${hexH}`)
		// The plate: its left corners sit under the hex and stay sharp; its right corners are rounded.
		const pr = ROUND_CARD * s
		const d = roundedPath([[hexW / 2, top], [w, top], [w, top + cardH], [hexW / 2, top + cardH]], [0, pr, pr, 0])
		plate.innerHTML = `<path d="${d}" fill="${C.white}"/>`

		hexEl.setAttribute('width', hexW)
		hexEl.setAttribute('height', hexH)
		hexEl.setAttribute('viewBox', `0 0 ${hexW} ${hexH}`)
		hexEl.innerHTML = `<path d="${roundedPath([[hexW / 2, 0], [hexW, r / 2], [hexW, 1.5 * r], [hexW / 2, hexH], [0, 1.5 * r], [0, r / 2]], ROUND_HEX * s)}" fill="${C.cobalt}"/>`

		// The mark on the hex's centre: a stroke icon at ICON, a filled mark or initials at ICON_FILL.
		const iconSize = Math.round((ASSETS.icons[state.icon] ? ICON : ICON_FILL) * s)
		iconEl.style.width = iconSize + 'px'
		iconEl.style.height = iconSize + 'px'
		iconEl.style.left = Math.round(hexW / 2 - iconSize / 2) + 'px'
		iconEl.style.top = Math.round(cy - iconSize / 2) + 'px'
		iconEl.innerHTML = iconMarkup(state.icon, s)

		// Text: left on the grid from the hex's edge, centred on the card's height, one
		// px down so the x-height sits on the optical centre.
		textEl.innerHTML = measure.innerHTML
		textEl.style.left = Math.round(hexW + padL) + 'px'
		textEl.style.top = Math.round(top + s) + 'px'
		textEl.style.height = Math.round(cardH) + 'px'
		textEl.style.width = textW + 'px'

		const t = targetRect()
		const pos = place(state.place || 'auto', w, hexH, t, s)
		card.style.left = Math.round(pos.left) + 'px'
		card.style.top = Math.round(pos.top) + 'px'
		layout = {
			left: Math.round(pos.left), top: Math.round(pos.top), width: w, height: hexH,
			cardTop: Math.round(pos.top) + top, cardHeight: cardH, hexW, hexH, r, cy, s,
		}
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
			const left = Math.min(Math.max(m, t.x), vw - m - w)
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

	// The leader: out of the card's end (or its top edge), one rounded turn,
	// and an arrow landing just outside the target's edge. Hidden when the
	// target is off screen.
	function updateLead(t) {
		if (!t || !layout || state.name) return setLine(false)
		if (holdLine) return
		const vw = window.innerWidth, vh = window.innerHeight
		const onScreen = t.x + t.width > 0 && t.x < vw && t.y + t.height > 0 && t.y < vh
		if (!onScreen) return setLine(false)
		// Aim at the part of the target the viewer sees: a sidebar taller than
		// the screen would otherwise put its centre below the frame.
		const tx0 = Math.max(t.x, 0), ty0 = Math.max(t.y, 0)
		t = { x: tx0, y: ty0, width: Math.min(t.x + t.width, vw) - tx0, height: Math.min(t.y + t.height, vh) - ty0 }
		const L = layout, s = L.s
		const lw = LINE_W * s, aL = ARROW_L * s, aW = ARROW_W * s, gap = GAP * s
		const tcx = t.x + t.width / 2, tcy = t.y + t.height / 2
		const cardTop = L.cardTop, cardBottom = L.cardTop + L.cardHeight, cardRight = L.left + L.width
		const cardCy = L.top + L.cy
		const route = state.route || 'elbow'
		let start, tip, dir, d
		const fromEnd = tcx > cardRight // the target is beyond the card's end: leave through the end's middle
		if (route === 'elbow') {
			if (fromEnd && cardCy >= t.y && cardCy <= t.y + t.height) {
				// The target spans the card's height: straight across into its side.
				start = { x: cardRight, y: cardCy }
				dir = { x: 1, y: 0 }
				tip = { x: t.x - gap, y: cardCy }
				d = `M${start.x},${start.y} H${tip.x - aL}`
			} else if (fromEnd) {
				start = { x: cardRight, y: cardCy }
				const dirY = tcy < cardCy ? -1 : 1
				dir = { x: 0, y: dirY }
				tip = { x: tcx, y: dirY < 0 ? t.y + t.height + gap : t.y - gap }
				const base = tip.y - dirY * aL
				const rr = Math.min(24 * s, Math.abs(tip.x - start.x) / 2, Math.abs(base - start.y) / 2)
				d = `M${start.x},${start.y} H${tip.x - rr} Q${tip.x},${start.y} ${tip.x},${start.y + dirY * rr} V${base}`
			} else {
				const above = tcy < cardCy
				const dirY = above ? -1 : 1
				const sx = Math.min(Math.max(tcx, L.left + L.hexW + 16 * s), cardRight - 16 * s)
				start = { x: sx, y: above ? cardTop : cardBottom }
				const dirX = tcx >= sx ? 1 : -1
				dir = { x: dirX, y: 0 }
				tip = { x: dirX > 0 ? t.x - gap : t.x + t.width + gap, y: tcy }
				const base = tip.x - dirX * aL
				const rr = Math.min(24 * s, Math.abs(base - sx) / 2, Math.abs(tcy - start.y) / 2)
				d = `M${sx},${start.y} V${tcy - dirY * rr} Q${sx},${tcy} ${sx + dirX * rr},${tcy} H${base}`
			}
		} else {
			start = fromEnd ? { x: cardRight, y: cardCy }
				: { x: Math.min(Math.max(tcx, L.left + L.hexW + 16 * s), cardRight - 16 * s), y: tcy < cardCy ? cardTop : cardBottom }
			// Aim at the centre; stop at the edge of the target's box, plus the gap.
			const vx = tcx - start.x, vy = tcy - start.y
			const len = Math.hypot(vx, vy) || 1
			dir = { x: vx / len, y: vy / len }
			const hw = t.width / 2 + gap, hh = t.height / 2 + gap
			const k = Math.min(Math.abs(dir.x) > 1e-6 ? hw / Math.abs(dir.x) : Infinity, Math.abs(dir.y) > 1e-6 ? hh / Math.abs(dir.y) : Infinity)
			tip = { x: tcx - dir.x * k, y: tcy - dir.y * k }
			d = `M${start.x},${start.y} L${tip.x - dir.x * aL},${tip.y - dir.y * aL}`
		}
		leadPath.setAttribute('d', d)
		leadPath.setAttribute('stroke-width', lw)
		// The arrow: tip at the gap, base on the line's end, pointing along the last segment.
		const ang = Math.atan2(dir.y, dir.x) * 180 / Math.PI
		arrow.setAttribute('points', `0,0 ${-aL},${-aW / 2} ${-aL * 0.82},0 ${-aL},${aW / 2}`)
		// The group carries the placement; the polygon's own transform is free for its entrance.
		arrowG.setAttribute('transform', `translate(${tip.x},${tip.y}) rotate(${ang})`)
		const len = leadPath.getTotalLength()
		leadPath.style.strokeDasharray = len
		setLine(true, len)
	}

	function setLine(on, len) {
		if (on) {
			if (!lineShown) {
				lineShown = true
				lead.style.opacity = '1'
				leadPath.style.strokeDashoffset = len
				arrow.style.opacity = '0'
				const anims = [
					leadPath.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: F(8), easing: EASE.arrive, fill: 'both' }),
					arrow.animate([{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'scale(1)' }], { duration: F(3), delay: F(8), easing: EASE.arrive, fill: 'both' }),
				]
				for (const a of anims) a.mcOffset = lineOffset
				running.push(...anims)
			} else if (len !== lineLen) {
				leadPath.style.strokeDashoffset = '0'
			}
			lineLen = len
		} else if (lineShown) {
			lineShown = false
			lead.animate([{ opacity: 1 }, { opacity: 0 }], { duration: F(4), easing: EASE.leave, fill: 'both' })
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

	function clearAnimations() {
		for (const a of running) a.cancel()
		running = []
		for (const el of [lead, leadPath, arrow, card, plate, textEl, hexEl, iconEl]) if (el) el.getAnimations().forEach((a) => a.cancel())
	}

	// The entrance: hex, then the card unfolds out of it, then the line.
	function enter() {
		const L = layout
		const hx = `${L.hexW / 2}px ${L.cy}px`
		const folded = `inset(0 ${L.width - L.hexW / 2}px 0 0)`
		for (const el of [hexEl, iconEl]) {
			el.style.transformOrigin = hx
			running.push(el.animate([{ opacity: 0, transform: 'scale(0.5)' }, { opacity: 1, transform: 'scale(1)' }], { duration: F(8), easing: EASE.arrive, fill: 'both' }))
		}
		running.push(plate.animate([{ clipPath: folded }, { clipPath: 'inset(0 0 0 0)' }], { duration: F(10), delay: F(4), easing: EASE.arrive, fill: 'both' }))
		running.push(textEl.animate([{ opacity: 0, clipPath: folded }, { opacity: 1, clipPath: 'inset(0 0 0 0)' }], { duration: F(6), delay: F(8), easing: EASE.arrive, fill: 'both' }))
	}

	// The exit: the line first, the card folds back into the hex, the hex leaves.
	function exit() {
		const L = layout
		const hx = `${L.hexW / 2}px ${L.cy}px`
		const folded = `inset(0 ${L.width - L.hexW / 2}px 0 0)`
		setLine(false)
		running.push(plate.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: folded }], { duration: F(8), easing: EASE.leave, fill: 'both' }))
		running.push(textEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: F(4), easing: EASE.leave, fill: 'both' }))
		for (const el of [hexEl, iconEl]) {
			el.style.transformOrigin = hx
			running.push(el.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.5)' }], { duration: F(6), delay: F(4), easing: EASE.leave, fill: 'both' }))
		}
	}

	function show(opts, instant) {
		return new Promise((resolve) => whenReady(async () => {
			state = Object.assign({}, opts)
			save()
			ensureRoot()
			await fontsReady()
			clearAnimations()
			lineShown = false
			lead.style.opacity = '0'
			card.style.visibility = 'visible'
			holdLine = !instant
			lineOffset = 0
			render()
			window.addEventListener('resize', onResize)
			window.addEventListener('scroll', onResize, true)
			follow()
			if (instant) {
				for (const a of running) a.finish()
				return resolve()
			}
			enter()
			const cardIn = F(14)
			setTimeout(() => {
				if (!state) return
				holdLine = false
				lineOffset = cardIn
				updateLead(targetRect())
			}, cardIn)
			setTimeout(resolve, cardIn + (state.target ? F(11) : 0) + F(1))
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
			clearAnimations()
			exit()
			setTimeout(() => { card.style.visibility = 'hidden'; resolve() }, F(10) + F(1))
		})
	}

	/** Pauses every running animation of the card at `ms` into the entrance, for a frame strip. */
	function seek(ms) {
		const all = [lead, leadPath, arrow, card, plate, textEl, hexEl, iconEl].flatMap((el) => el ? el.getAnimations() : [])
		for (const a of all) {
			a.pause()
			a.currentTime = Math.max(0, ms - (a.mcOffset || 0))
		}
	}

	window.movieCard = {
		version: 4,
		show: (opts) => show(opts, false),
		hide,
		seek,
		/** The card's box in viewport px, for tests and for composing a frame. */
		layout: () => layout && Object.assign({}, layout),
		/** Every name show() accepts as icon: the caption icons, then the app glyphs, then the mark. */
		icons: Object.keys(ASSETS.icons).concat(Object.keys(ASSETS.glyphs), 'conduction'),
		captionIcons: Object.keys(ASSETS.icons),
	}

	// After a navigation the last card comes straight back, without its entrance.
	try {
		const kept = sessionStorage.getItem(STORE)
		if (kept) show(JSON.parse(kept), true)
	} catch (e) { /* nothing kept */ }
})()
