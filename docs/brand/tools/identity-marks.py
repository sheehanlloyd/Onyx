# Copyright (c) Microsoft Corporation. All rights reserved.
# Licensed under the MIT License. See License.txt in the project root for license information.
"""Writes the Onyx mark: a hard black stone carrying one band, drawn in pencil, then ink.

Onyx is a black banded stone. The mark is polished black onyx carrying one band that rises at 12 degrees: two gold
dashes where the band is still a proposal, then one solid ivory stroke where it has been accepted. The band is always
dashes first, then the stroke. Three directions are drawn (brand.direction in the token file picks the one that
ships): a, the tile is the stone; b, a black stone on an ivory tile; c, a black stone on a charcoal tile with a lighter
edge. Nothing is shaded beyond a quiet vertical tone; there is no shine.

Every colour comes from docs/brand/tokens/identity.json (`brand`, and the four themes for the watermarks and theme
tiles). Run from the repository root:

    python3 docs/brand/tools/identity-marks.py

Writes docs/brand/identity/mark/*.svg. Render the PNGs with `node docs/brand/tools/render-identity.mts`.
"""
import json
import math
import pathlib

root = pathlib.Path(__file__).resolve().parents[3]
tokens = json.loads((root / 'docs/brand/tokens/identity.json').read_text())
brand = tokens['brand']
themes = tokens['themes']
out = root / 'docs/brand/identity/mark'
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


def bar(p, q, width):
	"""A straight-ended bar from p to q, `width` wide, as a closed path (the hard band of direction a)."""
	dx, dy = q[0] - p[0], q[1] - p[1]
	length = (dx * dx + dy * dy) ** 0.5
	nx, ny = -dy / length * width / 2, dx / length * width / 2
	f = lambda x, y: f'{x:.1f} {y:.1f}'
	return f'M{f(p[0] + nx, p[1] + ny)} L{f(q[0] + nx, q[1] + ny)} L{f(q[0] - nx, q[1] - ny)} L{f(p[0] - nx, p[1] - ny)} Z'


def clip_x(path, left, right):
	"""Clips a closed polygon path of M/L points (as `bar` writes) to left <= x <= right, so a piece of the band that
	meets the tile's straight side ends on it exactly (a hole cut by evenodd then leaves no sliver outside the tile)."""
	numbers = [float(v) for v in path.replace('M', ' ').replace('L', ' ').replace('Z', ' ').split()]
	points = list(zip(numbers[0::2], numbers[1::2]))
	for edge, keep in ((left, lambda x: x >= left), (right, lambda x: x <= right)):
		clipped = []
		for i, (px, py) in enumerate(points):
			qx, qy = points[(i + 1) % len(points)]
			if keep(px):
				clipped.append((px, py))
			if keep(px) != keep(qx):
				t = (edge - px) / (qx - px)
				clipped.append((edge, py + t * (qy - py)))
		points = clipped
	return 'M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in points) + ' Z'


def bars(start, end, width, dashes, dash, gap):
	"""The band as straight-ended bars: `dashes` dashes of length `dash`, gaps of `gap`, then the stroke to the end."""
	(x0, y0), (x1, y1) = start, end
	length = ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** 0.5
	ux, uy = (x1 - x0) / length, (y1 - y0) / length
	at = lambda d: (x0 + ux * d, y0 + uy * d)
	pieces, d = [], 0
	for _ in range(dashes):
		pieces.append(bar(at(d), at(d + dash), width))
		d += dash + gap
	return pieces, bar(at(d), at(length), width)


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


DIRECTION = brand['direction']
# Direction a: the tile is the stone. The band runs through the stone from edge to edge, through the tile's centre:
# the first dash starts at the tile's left edge and the stroke runs off its right edge (clipped), so the band has no
# free end and reads as a stratum in the stone, not as an object lying on it.
BAND_WIDTH = 88
BAND_DASH, BAND_GAP = 104, 44


def band_ends(left, right):
	"""Where the band, rising at 12 degrees through the tile's centre (512, 512), crosses x = left and x = right."""
	at = lambda x: (x, 512 - (x - 512) * math.tan(TILT))
	return at(left), at(right)


BAND_FROM, BAND_TO = band_ends(100, 1010)
# The tile's rim: a lighter edge inside the body, so the black tile keeps its outline on a dark ground and in a dark
# Dock. It is an edge, not a shine: one even line all round.
RIM_WIDTH, RIM_OPACITY = 10, 0.12


def grad(gid, colours):
	return (f'<linearGradient id="{gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{colours["top"]}"/>'
		f'<stop offset="1" stop-color="{colours["bottom"]}"/></linearGradient>')


SHADOW = ('<filter id="o-shadow" color-interpolation-filters="sRGB" x="-10%" y="-10%" width="120%" height="124%"><feGaussianBlur in="SourceAlpha" stdDeviation="14"/><feOffset dy="12"/>'
	'<feComponentTransfer><feFuncA type="linear" slope="0.3"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>')
NOTES = {
	'a': 'the tile is the stone: polished black onyx carrying one band, two gold dashes (proposed), then a solid ivory stroke (accepted)',
	'b': 'a black onyx stone on an ivory tile, its band inside it: two gold dashes (proposed), then a solid ivory stroke (accepted)',
	'c': 'a black onyx stone with a lighter edge on a charcoal tile, its band inside it: two gold dashes, then a solid ivory stroke',
}


def icon(full, direction=None):
	"""The app icon on a 1024 canvas: the macOS grid (824 body, radius 185, soft shadow) or full bleed."""
	d = direction or DIRECTION
	tile = {'a': 'onyx', 'b': 'ivoryTile', 'c': 'charcoal'}[d]
	body = ('<rect x="0" y="0" width="1024" height="1024" rx="224" fill="url(#o-tile)"/>') if full else (
		'<rect x="100" y="100" width="824" height="824" rx="185" fill="url(#o-tile)" filter="url(#o-shadow)"/>'
		f'<rect x="{100 + RIM_WIDTH / 2:g}" y="{100 + RIM_WIDTH / 2:g}" width="{824 - RIM_WIDTH:g}" height="{824 - RIM_WIDTH:g}" rx="{185 - RIM_WIDTH / 2:g}" fill="none" stroke="#FFFFFF" stroke-opacity="{RIM_OPACITY if d != "b" else 0.0}" stroke-width="{RIM_WIDTH}"/>')
	scale = 'transform="translate(512 512) scale(1.2) translate(-512 -512)"' if full else ''
	note = 'full bleed, for Linux, Windows tiles and the web manifest' if full else 'macOS grid: 824 body, radius 185'
	if d == 'a':
		dashes, stroke = bars(BAND_FROM, BAND_TO, BAND_WIDTH, 2, BAND_DASH, BAND_GAP)
		soft = 'stroke-width="4" stroke-linejoin="round"'
		inner = (f'<clipPath id="o-clip"><path d="{squircle(100, 100, 824, 824, 185)}"/></clipPath><g clip-path="url(#o-clip)">'
			f'<path d="{" ".join(dashes)}" fill="{brand["gold"]}" stroke="{brand["gold"]}" {soft}/>'
			f'<path d="{stroke}" fill="{brand["ivory"]}" stroke="{brand["ivory"]}" {soft}/></g>')
	else:
		dashes, stroke = segments(LINE_FROM, LINE_TO, 54, 2, 100, 40)
		edge = f' stroke="{brand["edge"]}" stroke-width="8"' if d == 'c' else ''
		inner = (f'<path d="{STONE}" fill="url(#o-stone)"{edge}/><path d="{" ".join(dashes)}" fill="{brand["gold"]}"/>'
			f'<path d="{stroke}" fill="{brand["ivory"]}"/>')
	return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">\n'
		f'\t<!-- Onyx: {NOTES[d]}. {note}. -->\n'
		f'\t<defs>{grad("o-tile", brand[tile])}{grad("o-stone", brand["onyx"])}{SHADOW}</defs>\n'
		f'\t{body}\n'
		f'\t<g {scale}>{inner}</g>\n</svg>\n')


# Optical sizes. Each is drawn for its own pixel grid: the body (and in b and c the stone's flat base) on pixel edges,
# the band in whole-pixel rectangles stepping up one row per piece (a 12 degree line cannot be drawn crisply at these
# sizes; the step carries the rise). The stroke is about three times a dash, so the pieces read as one band, not eyes.
# On black, the gold dashes hold at every size, 16 px included.
OPTICAL_A = {
	# size: (body inset, body radius, [(x, y, w, h, colour)]). The band runs from the body's left edge to its right
	# edge and its rows are centred on the tile, as in the master; every edge is on a whole pixel.
	16: (1, 3.5, [(1, 8, 2, 3, 'gold'), (4, 7, 2, 3, 'gold'), (7, 6, 8, 3, 'ivory')]),
	20: (1, 4.5, [(1, 10, 3, 3, 'gold'), (5, 9, 3, 3, 'gold'), (9, 8, 10, 3, 'ivory')]),
	24: (1, 5.5, [(1, 12, 4, 3, 'gold'), (6, 11, 4, 3, 'gold'), (11, 10, 12, 3, 'ivory')]),
	32: (1, 7, [(1, 16, 5, 4, 'gold'), (8, 15, 5, 4, 'gold'), (15, 14, 16, 4, 'ivory')]),
}
OPTICAL_STONE = {
	# size: (body inset, body radius, stone width, stone base row, [(x, y, w, h, colour)])
	16: (1, 3.2, 13, 12, [(3, 10, 3, 1, 'gold'), (7, 9, 7, 1, 'ivory')]),
	20: (1, 4, 16, 15, [(4, 12, 3, 2, 'gold'), (8, 11, 9, 2, 'ivory')]),
	24: (1, 5, 19, 18, [(4, 14, 3, 2, 'gold'), (8, 13, 3, 2, 'gold'), (12, 12, 9, 2, 'ivory')]),
	32: (1.5, 7, 25, 24, [(5, 19, 4, 2, 'gold'), (10, 18, 4, 2, 'gold'), (15, 17, 12, 2, 'ivory')]),
}
OPTICAL = OPTICAL_A
# The one-colour glyph's band on the 16 grid: two rows, not three. Cut as holes through a single shape, a three-row band
# splits the tile into heavy bars that read as a letter; two rows keep it a tile with a band through it.
GLYPH_16 = [(1, 8, 2, 2), (4, 7, 2, 2), (7, 6, 8, 2)]


def stone_transform(size, width, base):
	s = width / STONE_BOX[2]
	tx = size / 2 - (STONE_BOX[0] + STONE_BOX[2] / 2) * s
	ty = base - STONE_BASE * s
	return f'translate({tx:.3f} {ty:.3f}) scale({s:.5f})'


def icon_optical(size, direction=None):
	d = direction or DIRECTION
	tile = {'a': 'onyx', 'b': 'ivoryTile', 'c': 'charcoal'}[d]
	head = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" width="{size}" height="{size}">\n'
		f'\t<!-- Onyx at {size} px ({NOTES[d].split(":")[0]}), drawn for its pixel grid: the band in whole pixels stepping up\n'
		f'\t     one row per piece. -->\n')
	if d == 'a':
		inset, radius, rects = OPTICAL_A[size]
		pieces = ''.join(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{brand[c]}"/>' for x, y, w, h, c in rects)
		rim = (f'\t<rect x="{inset + 0.5:g}" y="{inset + 0.5:g}" width="{size - 2 * inset - 1:g}" height="{size - 2 * inset - 1:g}" rx="{radius - 0.5:g}" '
			f'fill="none" stroke="#FFFFFF" stroke-opacity="{RIM_OPACITY}" stroke-width="1"/>\n')
		return (head + f'\t<defs>{grad(f"o{size}-tile", brand[tile])}</defs>\n'
			f'\t<rect x="{inset}" y="{inset}" width="{size - 2 * inset}" height="{size - 2 * inset}" rx="{radius}" fill="url(#o{size}-tile)"/>\n'
			f'{rim}\t<g shape-rendering="crispEdges">{pieces}</g>\n</svg>\n')
	inset, radius, width, base, rects = OPTICAL_STONE[size]
	pieces = ''.join(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{brand[c]}"/>' for x, y, w, h, c in rects)
	edge = f' stroke="{brand["edge"]}" stroke-width="{0.9 / (width / STONE_BOX[2]):.1f}"' if d == 'c' else ''
	return (head + f'\t<defs>{grad(f"o{size}-tile", brand[tile])}{grad(f"o{size}-stone", brand["onyx"])}'
		f'<clipPath id="o{size}-clip"><path transform="{stone_transform(size, width, base)}" d="{STONE}"/></clipPath></defs>\n'
		f'\t<rect x="{inset}" y="{inset}" width="{size - 2 * inset}" height="{size - 2 * inset}" rx="{radius}" fill="url(#o{size}-tile)"/>\n'
		f'\t<path transform="{stone_transform(size, width, base)}" d="{STONE}" fill="url(#o{size}-stone)"{edge}/>\n'
		f'\t<g clip-path="url(#o{size}-clip)" shape-rendering="crispEdges">{pieces}</g>\n</svg>\n')


def squircle(x, y, w, h, r):
	return (f'M{x + r:g} {y:g} H{x + w - r:g} A{r:g} {r:g} 0 0 1 {x + w:g} {y + r:g} V{y + h - r:g} A{r:g} {r:g} 0 0 1 {x + w - r:g} {y + h:g} '
		f'H{x + r:g} A{r:g} {r:g} 0 0 1 {x:g} {y + h - r:g} V{y + r:g} A{r:g} {r:g} 0 0 1 {x + r:g} {y:g} Z')


def glyph_path():
	"""The one-colour glyph at large sizes, on the 1024 canvas: in direction a the tile with the band as holes; in b and c
	the stone with one dash and the stroke as holes (fill-rule evenodd)."""
	if DIRECTION == 'a':
		start, end = band_ends(100, 960)
		dashes, stroke = bars(start, end, BAND_WIDTH * 1.15, 2, BAND_DASH, BAND_GAP)
		pieces = [clip_x(piece, 100, 924) for piece in dashes + [stroke]]
		return f'{squircle(100, 100, 824, 824, 185)} {" ".join(pieces)}'
	start, end = line_points(318, 742)
	dashes, stroke = segments(start, end, 84, 1, 150, 54)
	return f'{STONE} {" ".join(dashes)} {stroke}'


def glyph_group(size, fill):
	"""The large glyph as one path, scaled to fit a `size` box (lockup, watermark)."""
	box = (100, 100, 824, 824) if DIRECTION == 'a' else STONE_BOX
	s = (size * (0.86 if DIRECTION == 'a' else 0.94)) / box[2]
	tx = size / 2 - (box[0] + box[2] / 2) * s
	ty = size / 2 - (box[1] + box[3] / 2) * s
	return f'<path transform="translate({tx:.3f} {ty:.3f}) scale({s:.5f})" fill-rule="evenodd" fill="{fill}" d="{glyph_path()}"/>'


def glyph():
	"""The UI glyph on the 16 grid, one path with fill-rule evenodd: no ids, so it inlines any number of times and works
	as a CSS mask. Direction a: the tile with the band cut through it in whole pixels, two dashes then the stroke, each a
	row higher. Directions b and c: the stone with one dash and the stroke as holes."""
	if DIRECTION == 'a':
		tile = squircle(1, 1, 14, 14, 3.5)
		holes = ' '.join(f'M{x} {y} h{w} v{h} h{-w} Z' for x, y, w, h in GLYPH_16)
		body = f'{tile} {holes}'
		what = 'the tile with its band cut through it, two dashes then the stroke, each a row higher'
	else:
		width, base = 15, 13
		s = width / STONE_BOX[2]
		tx = 8 - (STONE_BOX[0] + STONE_BOX[2] / 2) * s
		ty = base - STONE_BASE * s
		numbers = iter(float(v) for v in STONE.replace('M', ' ').replace('C', ' ').replace('Z', ' ').split())
		pairs = [(x * s + tx, y * s + ty) for x, y in zip(numbers, numbers)]
		f = lambda point: f'{point[0]:.2f} {point[1]:.2f}'
		stone = f'M{f(pairs[0])} ' + ' '.join(f'C{f(pairs[i])} {f(pairs[i + 1])} {f(pairs[i + 2])}' for i in range(1, len(pairs), 3)) + ' Z'
		holes = ' '.join(f'M{x} {y} h{w} v{h} h{-w} Z' for x, y, w, h in [(3, 10, 3, 2), (7, 9, 7, 2)])
		body = f'{stone} {holes}'
		what = 'the stone with its band cut through it, one dash then the stroke a row higher'
	return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16">\n'
		f'\t<!-- The Onyx glyph on the 16 grid: {what}. currentColor, one path (fill-rule evenodd), for the title bar,\n'
		'\t     menus, empty states and anywhere the mark is drawn in one colour. -->\n'
		f'\t<path fill-rule="evenodd" fill="currentColor" d="{body}"/>\n</svg>\n')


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


# The three directions explored for Onyx, each at the master size and its 16 and 32 px drawings.
explore = root / 'docs/brand/identity/explorations'
explore.mkdir(parents=True, exist_ok=True)
for d in 'abc':
	(explore / f'onyx-{d}.svg').write_text(icon(False, d))
	for size in (16, 32):
		(explore / f'onyx-{d}-{size}.svg').write_text(icon_optical(size, d))
(out / 'icon.svg').write_text(icon(False))
(out / 'icon-full.svg').write_text(icon(True))
for size in OPTICAL:
	(out / f'icon-{size}.svg').write_text(icon_optical(size))
(out / 'icon-small.svg').unlink(missing_ok=True)
(out / 'glyph.svg').write_text(glyph())
for mode in themes:
	(out / f'letterpress-{mode}.svg').write_text(letterpress(mode))
	(out / f'theme-preview-onyx-{mode}.svg').write_text(theme_tile(mode))
print('ok')
