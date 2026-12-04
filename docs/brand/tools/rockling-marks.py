# Copyright (c) Microsoft Corporation. All rights reserved.
# Licensed under the MIT License. See License.txt in the project root for license information.
"""Writes the Rockling mark: a stone carrying its lateral line, drawn in pencil, then ink.

A warm stone pebble lies in tide-pool ink. Across it runs one line, the way a rockling's lateral line runs along its
side: two gold dashes where the line is still a proposal, then one solid stroke cut into the stone where it has been
accepted. Every colour comes from docs/brand/tokens/rockling.json (`brand`, and the four themes for the watermarks and
theme tiles). Run from the repository root:

    python3 docs/brand/tools/rockling-marks.py

Writes docs/brand/rockling/mark/*.svg. Render the PNGs with `node docs/brand/tools/render-identity.mts rockling`.
"""
import json
import pathlib

root = pathlib.Path(__file__).resolve().parents[3]
tokens = json.loads((root / 'docs/brand/tokens/rockling.json').read_text())
brand = tokens['brand']
themes = tokens['themes']
out = root / 'docs/brand/rockling/mark'
out.mkdir(parents=True, exist_ok=True)

# The stone and its line, drawn once on a 1024 canvas. The stone is flatter underneath than on top, and heavier at
# the left, like a beach pebble lying on its side; the line follows its long axis and rises a little to the right.
STONE = 'M214 590 C200 470 300 352 470 330 C640 308 800 370 818 500 C834 620 740 702 560 712 C380 722 228 700 214 590 Z'
LINE = 'M268 574 C400 526 580 502 772 506'
# The heavier line of the small drawing and the glyph starts and ends further in, so its round caps keep clear of the
# rim. (Run out through the rim, the cut made the glyph read as a letter C.)
LINE_HEAVY = 'M290 570 C420 524 590 500 752 506'
STONE_BOX = (212.7, 325.6, 607.1, 388.5)  # x, y, width, height of the stone, measured from the path


def line(width, dashes, colour_dash, colour_ink, dash, gap, path=LINE):
	"""The lateral line: `dashes` dashes of visible length `dash` with visible gaps `gap`, then the solid stroke.
	Round caps add half the width at each end, so the dash pattern is shortened by the width and the gaps lengthened."""
	pattern = []
	for _ in range(dashes):
		pattern += [f'{dash - width:g}', f'{gap + width:g}']
	ink_start = dashes * (dash + gap)
	return (f'<path d="{path}" fill="none" stroke="{colour_dash}" stroke-width="{width:g}" stroke-linecap="round" stroke-dasharray="{" ".join(pattern)} 4000"/>'
		f'<path d="{path}" fill="none" stroke="{colour_ink}" stroke-width="{width:g}" stroke-linecap="round" stroke-dasharray="4000 4000" stroke-dashoffset="{-ink_start:g}"/>')


def defs(prefix):
	ink, stone = brand['ink'], brand['stone']
	return (f'<defs><linearGradient id="{prefix}-ink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{ink["top"]}"/><stop offset="1" stop-color="{ink["bottom"]}"/></linearGradient>'
		f'<linearGradient id="{prefix}-stone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{stone["top"]}"/><stop offset="1" stop-color="{stone["bottom"]}"/></linearGradient>'
		f'<clipPath id="{prefix}-clip"><path d="{STONE}"/></clipPath>'
		f'<filter id="{prefix}-shadow" x="-10%" y="-10%" width="120%" height="124%"><feGaussianBlur in="SourceAlpha" stdDeviation="14"/><feOffset dy="12"/>'
		'<feComponentTransfer><feFuncA type="linear" slope="0.3"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>')


def stone_and_line(prefix, dashes, width, dash, gap, path=LINE):
	return (f'<path d="{STONE}" fill="url(#{prefix}-stone)"/>'
		+ f'<g clip-path="url(#{prefix}-clip)">' + line(width, dashes, brand['goldOnStone'], brand['line'], dash, gap, path) + '</g>')


def icon(full):
	"""The app icon on a 1024 canvas: the macOS grid (824 body, radius 185, soft shadow) or full bleed."""
	body = ('<rect x="0" y="0" width="1024" height="1024" rx="224" fill="url(#r-ink)"/>'
		'<rect x="1.5" y="1.5" width="1021" height="1021" rx="222.5" fill="none" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="3"/>') if full else (
		'<rect x="100" y="100" width="824" height="824" rx="185" fill="url(#r-ink)" filter="url(#r-shadow)"/>'
		'<rect x="101.5" y="101.5" width="821" height="821" rx="183.5" fill="none" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="3"/>')
	scale = 'transform="translate(512 512) scale(1.2) translate(-512 -512)"' if full else ''
	note = 'full bleed, for Linux, Windows tiles and the web manifest' if full else 'macOS grid: 824 body, radius 185'
	return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">\n'
		f'\t<!-- Rockling. A warm stone in tide-pool ink, carrying its lateral line: two gold dashes (proposed), then one\n'
		f'\t     stroke cut into the stone (accepted). {note}. -->\n'
		f'\t{defs("r")}\n\t{body}\n\t<g {scale}>{stone_and_line("r", 2, 50, 92, 38)}</g>\n</svg>\n')


def icon_small():
	"""16 to 40 px: the stone fills more of the body, one dash instead of two, and a heavier line."""
	s = 25 / STONE_BOX[2]
	tx = 16 - (STONE_BOX[0] + STONE_BOX[2] / 2) * s
	ty = 16.6 - (STONE_BOX[1] + STONE_BOX[3] / 2) * s
	return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">\n'
		'\t<!-- Rockling, redrawn for 16 to 40 px: the stone fills more of the body, one dash instead of two (two do not\n'
		'\t     survive at this size) and a heavier line. -->\n'
		f'\t{defs("rs")}\n'
		'\t<rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="url(#rs-ink)"/>\n'
		'\t<rect x="2" y="2" width="28" height="28" rx="6.5" fill="none" stroke="#FFFFFF" stroke-opacity="0.12" stroke-width="1"/>\n'
		f'\t<g transform="translate({tx:.3f} {ty:.3f}) scale({s:.5f})">{stone_and_line("rs", 1, 80, 120, 58, LINE_HEAVY)}</g>\n</svg>\n')


def capsule(p, q, r):
	"""A capsule (a line with round caps) from p to q, radius r, as closed path data."""
	dx, dy = q[0] - p[0], q[1] - p[1]
	length = (dx * dx + dy * dy) ** 0.5
	nx, ny = -dy / length * r, dx / length * r
	f = lambda x, y: f'{x:.1f} {y:.1f}'
	return (f'M{f(p[0] + nx, p[1] + ny)} L{f(q[0] + nx, q[1] + ny)} A{r:g} {r:g} 0 0 0 {f(q[0] - nx, q[1] - ny)} '
		f'L{f(p[0] - nx, p[1] - ny)} A{r:g} {r:g} 0 0 0 {f(p[0] + nx, p[1] + ny)} Z')


# The glyph's line, straight (the curve of the icon's line is below a pixel at glyph sizes): one dash, then the stroke,
# as holes in the stone. One path with fill-rule evenodd, so it works inline any number of times, as a CSS mask and as
# a template image, with no <mask> or ids.
GLYPH_FROM, GLYPH_TO, GLYPH_WIDTH = (290, 568), (752, 506), 82
GLYPH_DASH, GLYPH_GAP = 150, 56


def glyph_path():
	(x0, y0), (x1, y1) = GLYPH_FROM, GLYPH_TO
	length = ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** 0.5
	ux, uy = (x1 - x0) / length, (y1 - y0) / length
	r = GLYPH_WIDTH / 2
	at = lambda d: (x0 + ux * d, y0 + uy * d)
	# Visible extents along the line, caps included: the dash from -r, the stroke after the gap to length + r.
	dash = capsule(at(0), at(GLYPH_DASH - 2 * r), r)
	stroke = capsule(at(GLYPH_DASH + GLYPH_GAP), at(length), r)
	return f'{STONE} {dash} {stroke}'


def glyph_group(size, fill):
	"""The glyph as one path, scaled to fit a `size` box."""
	s = (size * 0.94) / STONE_BOX[2]
	tx = size / 2 - (STONE_BOX[0] + STONE_BOX[2] / 2) * s
	ty = size / 2 - (STONE_BOX[1] + STONE_BOX[3] / 2) * s
	return f'<path transform="translate({tx:.3f} {ty:.3f}) scale({s:.5f})" fill-rule="evenodd" fill="{fill}" d="{glyph_path()}"/>'


def glyph():
	group = glyph_group(16, 'currentColor')
	return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16">\n'
		'\t<!-- The Rockling glyph: the stone with its lateral line cut through it, one dash then the stroke. currentColor,\n'
		'\t     one bit of alpha, for the title bar, menus, empty states and anywhere the mark is drawn in one colour. -->\n'
		f'\t{group}\n</svg>\n')


def letterpress(mode):
	"""Empty-editor watermark: the glyph, faint, in the theme's text colour."""
	p = themes[mode]
	opacity = {'dark': 0.1, 'light': 0.1, 'hcDark': 0.22, 'hcLight': 0.22}[mode]
	group = glyph_group(260, p['fg'])
	return (f'<svg width="260" height="260" viewBox="0 0 260 260" opacity="{opacity}" xmlns="http://www.w3.org/2000/svg">\n'
		f'\t<!-- Empty-editor watermark for Rockling {mode}: the glyph in the theme text colour, kept faint. -->\n'
		f'\t{group}\n</svg>\n')


def theme_tile(mode):
	"""First-run theme picker tile: the same layout as the other tiles; the dashed line is a proposal."""
	p, y = themes[mode], themes[mode]['syn']
	return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 82" fill="none">
	<!-- Onboarding tile for Rockling {mode.title()}: same layout as the other theme-preview tiles; the dashed line is a proposal. -->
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
(out / 'icon-small.svg').write_text(icon_small())
(out / 'glyph.svg').write_text(glyph())
for mode in themes:
	(out / f'letterpress-{mode}.svg').write_text(letterpress(mode))
for mode in ('dark', 'light'):
	(out / f'theme-preview-rockling-{mode}.svg').write_text(theme_tile(mode))
print('ok')
