# Copyright (c) Microsoft Corporation. All rights reserved.
# Licensed under the MIT License. See License.txt in the project root for license information.
"""Writes the Rockling mark: a stone at rest carrying its lateral line, drawn in pencil, then ink.

A warm stone lies in tide-pool ink, flat underneath, its left shoulder a little higher than its right. Across it rises
one line, the way a rockling's lateral line runs along its side: two gold dashes where the line is still a proposal,
then one solid stroke cut into the stone where it has been accepted. The stone is one flat colour; nothing is shaded.

Every colour comes from docs/brand/tokens/rockling.json (`brand`, and the four themes for the watermarks and theme
tiles). Run from the repository root:

    python3 docs/brand/tools/rockling-marks.py

Writes docs/brand/rockling/mark/*.svg. Render the PNGs with `node docs/brand/tools/render-identity.mts rockling`.
"""
import json
import math
import pathlib

root = pathlib.Path(__file__).resolve().parents[3]
tokens = json.loads((root / 'docs/brand/tokens/rockling.json').read_text())
brand = tokens['brand']
themes = tokens['themes']
out = root / 'docs/brand/rockling/mark'
out.mkdir(parents=True, exist_ok=True)

# The stone, drawn once on a 1024 canvas: a flat base, the left shoulder higher and rounder, the right one longer and
# lower. Its bounding box is measured from the path.
STONE = 'M250 670 C214 666 200 636 206 594 C214 520 262 430 352 390 C430 356 520 350 600 366 C716 390 800 456 824 552 C838 616 816 662 772 670 C600 684 420 684 250 670 Z'
STONE_BOX = (204.7, 357.5, 623.5, 323.0)  # x, y, width, height
STONE_BASE = STONE_BOX[1] + STONE_BOX[3]
# The line rises 12 degrees to the right: it breaks the "face" reading of dots in a round shape, and keeps the old
# streak's direction. Straight, so the same geometry serves strokes, capsules and pixel drawings.
TILT = math.radians(12)


def line_points(x0, x1, y_mid=560):
	rise = (x1 - x0) * math.tan(TILT)
	return (x0, y_mid + rise / 2), (x1, y_mid - rise / 2)


LINE_FROM, LINE_TO = line_points(300, 764)


def capsule(p, q, r):
	"""A capsule (a line with round caps) from p to q, radius r, as closed path data."""
	dx, dy = q[0] - p[0], q[1] - p[1]
	length = (dx * dx + dy * dy) ** 0.5
	nx, ny = -dy / length * r, dx / length * r
	f = lambda x, y: f'{x:.1f} {y:.1f}'
	return (f'M{f(p[0] + nx, p[1] + ny)} L{f(q[0] + nx, q[1] + ny)} A{r:g} {r:g} 0 0 0 {f(q[0] - nx, q[1] - ny)} '
		f'L{f(p[0] - nx, p[1] - ny)} A{r:g} {r:g} 0 0 0 {f(p[0] + nx, p[1] + ny)} Z')


def segments(start, end, width, dashes, dash, gap):
	"""The line as capsules: `dashes` dashes of visible length `dash`, gaps of `gap`, then the stroke to the end.
	Lengths are visible lengths, caps included. Returns ([dash capsules], stroke capsule)."""
	(x0, y0), (x1, y1) = start, end
	length = ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** 0.5
	ux, uy = (x1 - x0) / length, (y1 - y0) / length
	r = width / 2
	at = lambda d: (x0 + ux * d, y0 + uy * d)
	pieces, d = [], -r
	for _ in range(dashes):
		pieces.append(capsule(at(d + r), at(d + dash - r), r))
		d += dash + gap
	return pieces, capsule(at(d + r), at(length), r)


def icon(full):
	"""The app icon on a 1024 canvas: the macOS grid (824 body, radius 185, soft shadow) or full bleed."""
	ink = brand['ink']
	body = ('<rect x="0" y="0" width="1024" height="1024" rx="224" fill="url(#r-ink)"/>') if full else (
		'<rect x="100" y="100" width="824" height="824" rx="185" fill="url(#r-ink)" filter="url(#r-shadow)"/>'
		'<rect x="101.5" y="101.5" width="821" height="821" rx="183.5" fill="none" stroke="#FFFFFF" stroke-opacity="0.07" stroke-width="3"/>')
	scale = 'transform="translate(512 512) scale(1.2) translate(-512 -512)"' if full else ''
	note = 'full bleed, for Linux, Windows tiles and the web manifest' if full else 'macOS grid: 824 body, radius 185'
	dashes, stroke = segments(LINE_FROM, LINE_TO, 54, 2, 100, 40)
	return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">\n'
		f'\t<!-- Rockling. A warm stone at rest in tide-pool ink, carrying its lateral line: two gold dashes (proposed), then\n'
		f'\t     one stroke cut into the stone (accepted). {note}. -->\n'
		f'\t<defs><linearGradient id="r-ink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{ink["top"]}"/><stop offset="1" stop-color="{ink["bottom"]}"/></linearGradient>'
		'<filter id="r-shadow" x="-10%" y="-10%" width="120%" height="124%"><feGaussianBlur in="SourceAlpha" stdDeviation="14"/><feOffset dy="12"/>'
		'<feComponentTransfer><feFuncA type="linear" slope="0.3"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>\n'
		f'\t{body}\n'
		f'\t<g {scale}><path d="{STONE}" fill="{brand["stone"]}"/><path d="{" ".join(dashes)}" fill="{brand["goldOnStone"]}"/><path d="{stroke}" fill="{brand["line"]}"/></g>\n</svg>\n')


# Optical sizes. Each is drawn for its own pixel grid: the body and the stone's flat base sit on pixel edges, the line
# is whole-pixel rectangles stepping up one row per piece (a 12 degree line cannot be drawn crisply at these sizes;
# the step carries the rise). The stroke is about three times a dash, so the pieces read as a line, not as eyes. At 16 px
# the line is one pixel and the dash is cut in ink like the stroke, because a gold pixel sinks into the stone at that
# size; from 20 px the dashes are a deeper gold that holds against the stone.
OPTICAL = {
	# size: (body inset, body radius, stone width, stone base row, [(x, y, w, h, colour)])
	16: (1, 3.2, 13, 12, [(3, 10, 3, 1, 'line'), (7, 9, 7, 1, 'line')]),
	20: (1, 4, 16, 15, [(4, 12, 3, 2, 'goldSmall'), (8, 11, 9, 2, 'line')]),
	24: (1, 5, 19, 18, [(4, 14, 3, 2, 'goldSmall'), (8, 13, 3, 2, 'goldSmall'), (12, 12, 9, 2, 'line')]),
	32: (1.5, 7, 25, 24, [(5, 19, 4, 2, 'goldSmall'), (10, 18, 4, 2, 'goldSmall'), (15, 17, 12, 2, 'line')]),
}


def stone_transform(size, width, base):
	s = width / STONE_BOX[2]
	tx = size / 2 - (STONE_BOX[0] + STONE_BOX[2] / 2) * s
	ty = base - STONE_BASE * s
	return f'translate({tx:.3f} {ty:.3f}) scale({s:.5f})'


def icon_optical(size):
	inset, radius, width, base, rects = OPTICAL[size]
	ink = brand['ink']
	pieces = ''.join(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{brand[c]}"/>' for x, y, w, h, c in rects)
	return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" width="{size}" height="{size}">\n'
		f'\t<!-- Rockling at {size} px, drawn for its pixel grid: the stone\'s flat base on a pixel edge, the line in whole pixels\n'
		f'\t     stepping up one row per piece. -->\n'
		f'\t<defs><linearGradient id="o{size}-ink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{ink["top"]}"/><stop offset="1" stop-color="{ink["bottom"]}"/></linearGradient>'
		f'<clipPath id="o{size}-clip"><path transform="{stone_transform(size, width, base)}" d="{STONE}"/></clipPath></defs>\n'
		f'\t<rect x="{inset}" y="{inset}" width="{size - 2 * inset}" height="{size - 2 * inset}" rx="{radius}" fill="url(#o{size}-ink)"/>\n'
		f'\t<path transform="{stone_transform(size, width, base)}" d="{STONE}" fill="{brand["stone"]}"/>\n'
		f'\t<g clip-path="url(#o{size}-clip)" shape-rendering="crispEdges">{pieces}</g>\n</svg>\n')


def glyph_path():
	"""The one-colour glyph at large sizes: the stone with one dash and the stroke as holes (fill-rule evenodd)."""
	start, end = line_points(318, 742)
	dashes, stroke = segments(start, end, 84, 1, 150, 54)
	return f'{STONE} {" ".join(dashes)} {stroke}'


def glyph_group(size, fill):
	"""The large glyph as one path, scaled to fit a `size` box (lockup, watermark)."""
	s = (size * 0.94) / STONE_BOX[2]
	tx = size / 2 - (STONE_BOX[0] + STONE_BOX[2] / 2) * s
	ty = size / 2 - (STONE_BOX[1] + STONE_BOX[3] / 2) * s
	return f'<path transform="translate({tx:.3f} {ty:.3f}) scale({s:.5f})" fill-rule="evenodd" fill="{fill}" d="{glyph_path()}"/>'


def glyph():
	"""The UI glyph on the 16 grid: the stone's base on a pixel edge and the line as whole-pixel holes, one dash then the
	stroke a row higher. One path, fill-rule evenodd: no ids, so it inlines any number of times and works as a CSS mask."""
	width, base = 15, 13
	s = width / STONE_BOX[2]
	tx = 8 - (STONE_BOX[0] + STONE_BOX[2] / 2) * s
	ty = base - STONE_BASE * s
	# The stone's path mapped into the 16 grid, so the holes can share one path with it.
	numbers = iter(float(v) for v in STONE.replace('M', ' ').replace('C', ' ').replace('Z', ' ').split())
	pairs = [(x * s + tx, y * s + ty) for x, y in zip(numbers, numbers)]
	f = lambda point: f'{point[0]:.2f} {point[1]:.2f}'
	stone = f'M{f(pairs[0])} ' + ' '.join(f'C{f(pairs[i])} {f(pairs[i + 1])} {f(pairs[i + 2])}' for i in range(1, len(pairs), 3)) + ' Z'
	holes = ' '.join(f'M{x} {y} h{w} v{h} h{-w} Z' for x, y, w, h in [(3, 10, 3, 2), (7, 9, 7, 2)])
	return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16">\n'
		'\t<!-- The Rockling glyph on the 16 grid: the stone with its lateral line cut through it, one dash then the stroke a\n'
		'\t     row higher. currentColor, one path (fill-rule evenodd), for the title bar, menus, empty states and anywhere the\n'
		'\t     mark is drawn in one colour. -->\n'
		f'\t<path fill-rule="evenodd" fill="currentColor" d="{stone} {holes}"/>\n</svg>\n')


def letterpress(mode):
	"""Empty-editor watermark: the large glyph, faint, in the theme's text colour."""
	p = themes[mode]
	opacity = {'dark': 0.1, 'light': 0.1, 'hcDark': 0.22, 'hcLight': 0.22}[mode]
	return (f'<svg width="260" height="260" viewBox="0 0 260 260" opacity="{opacity}" xmlns="http://www.w3.org/2000/svg">\n'
		f'\t<!-- Empty-editor watermark for {tokens["labels"][mode]}: the glyph in the theme text colour, kept faint. -->\n'
		f'\t{glyph_group(260, p["fg"])}\n</svg>\n')


def theme_tile(mode):
	"""First-run theme picker tile: the same layout as the other tiles; the dashed line is a proposal."""
	p, y = themes[mode], themes[mode]['syn']
	return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 82" fill="none">
	<!-- Onboarding tile for {tokens['labels'][mode]}: same layout as the other theme-preview tiles; the dashed line is a proposal. -->
	<rect width="280" height="82" rx="4" fill="{p['base']}"/>
	<rect width="22" height="82" fill="{p['recessed']}"/>
	<line x1="22" y1="0" x2="22" y2="82" stroke="{p['line']}"/>
	<rect x="5" y="5" width="12" height="12" rx="2" fill="{p['fg']}" opacity="0.8"/>
	<rect x="5" y="21" width="12" height="12" rx="2" fill="{p['fgMuted']}" opacity="0.5"/>
	<rect x="5" y="37" width="12" height="12" rx="2" fill="{p['fgMuted']}" opacity="0.5"/>
	<rect x="22.5" y="0" width="257.5" height="18" fill="{p['recessed']}"/>
	<rect x="22.5" y="0" width="44" height="18" fill="{p['base']}"/>
	<line x1="22" y1="18" x2="280" y2="18" stroke="{p['line']}"/>
	<text x="30" y="12" font-family="monospace" font-size="7" fill="{p['fgStrong']}">index.ts</text>
	<text x="74" y="12" font-family="monospace" font-size="7" fill="{p['fgMuted']}">app.ts</text>
	<text x="28" y="32" font-family="monospace" font-size="9"><tspan fill="{y['keyword']}">function </tspan><tspan fill="{y['func']}">greet</tspan><tspan fill="{p['fg']}">() {{</tspan></text>
	<text x="39" y="45" font-family="monospace" font-size="9"><tspan fill="{y['comment']}">// hello</tspan></text>
	<line x1="35" y1="50" x2="35" y2="61" stroke="{p['goldMark']}" stroke-width="1.5" stroke-dasharray="2 1.5"/>
	<text x="39" y="58" font-family="monospace" font-size="9"><tspan fill="{y['keyword']}">return </tspan><tspan fill="{y['string']}">"Hi"</tspan></text>
	<text x="28" y="71" font-family="monospace" font-size="9" fill="{p['fg']}">}}</text>
	<rect x="226" y="62" width="44" height="13" rx="3" fill="{p['gold']}"/>
	<text x="248" y="71" font-family="sans-serif" font-size="7" fill="{p['goldFg']}" text-anchor="middle">Accept</text>
</svg>
'''


(out / 'icon.svg').write_text(icon(False))
(out / 'icon-full.svg').write_text(icon(True))
for size in OPTICAL:
	(out / f'icon-{size}.svg').write_text(icon_optical(size))
(out / 'icon-small.svg').unlink(missing_ok=True)
(out / 'glyph.svg').write_text(glyph())
for mode in themes:
	(out / f'letterpress-{mode}.svg').write_text(letterpress(mode))
	(out / f'theme-preview-rockling-{mode}.svg').write_text(theme_tile(mode))
print('ok')
