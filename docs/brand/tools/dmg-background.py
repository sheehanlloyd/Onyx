# Draws the macOS disk image background (build/darwin/dmg-background-*.tiff): a paper ground and, between the
# application (x 120) and the Applications link (x 360), an arrow drawn in the identity's language: two dashes
# (a proposal), then a solid stroke (what you accepted). No text, so nothing in it needs translating.
# Light ground on purpose: Finder draws icon labels in black on a light window, white text would vanish.
# Usage, from the repository root:
#   python3 docs/brand/tools/dmg-background.py docs/brand/tokens/identity.json build/darwin    # the product's files
#   python3 docs/brand/tools/dmg-background.py docs/brand/tokens/identity.json docs/brand/identity/platform/darwin
# With a token file, the ground, dashes and ink come from its light theme (recessed, fgMuted, fg).
import json
import pathlib
import sys
from PIL import Image, ImageDraw

W, H = 480, 320           # dmg-settings.py.template: window_rect 480 x 352, icons at y 160, size 80
GROUND = (243, 244, 246)  # Touchstone Light recessed
DASH = (140, 147, 159)    # graphite muted
INK = (29, 32, 38)        # graphite primary

if len(sys.argv) > 2:
	light = json.loads(pathlib.Path(sys.argv[1]).read_text())['themes']['light']  # without arguments: the retired Touchstone colours
	rgb = lambda value: tuple(int(value[i:i + 2], 16) for i in (1, 3, 5))
	GROUND, DASH, INK = rgb(light['recessed']), rgb(light['fgMuted']), rgb(light['fg'])

def draw(scale):
	ss = 4 * scale
	im = Image.new('RGB', (W * ss, H * ss), GROUND)
	d = ImageDraw.Draw(im)
	y = 160 * ss
	w = 4 * ss
	def seg(x0, x1, colour):
		d.rounded_rectangle([x0 * ss, y - w / 2, x1 * ss, y + w / 2], radius=w / 2, fill=colour)
	seg(186, 196, DASH)
	seg(204, 214, DASH)
	seg(222, 288, INK)
	# Chevron at the end of the ink stroke.
	tip = 294 * ss
	for dy in (-1, 1):
		d.line([(tip - 12 * ss, y + dy * 11 * ss), (tip, y)], fill=INK, width=w, joint='curve')
		d.ellipse([tip - 12 * ss - w / 2, y + dy * 11 * ss - w / 2, tip - 12 * ss + w / 2, y + dy * 11 * ss + w / 2], fill=INK)
	d.ellipse([tip - w / 2, y - w / 2, tip + w / 2, y + w / 2], fill=INK)
	return im.resize((W * scale, H * scale), Image.LANCZOS)

root = pathlib.Path(__file__).resolve().parents[3]
one, two = draw(1), draw(2)
target = root / sys.argv[2] if len(sys.argv) > 2 else root / 'build' / 'darwin'
target.mkdir(parents=True, exist_ok=True)
for quality in ('stable', 'insider', 'exploration'):
	out = target / f'dmg-background-{quality}.tiff'
	one.save(out, save_all=True, append_images=[two], dpi=(72, 72), compression='tiff_lzw')
two.save(target / 'dmg-background@2x.png' if len(sys.argv) > 2 else root / 'docs' / 'brand' / 'mark' / 'png' / 'dmg-background@2x.png')
print('ok')
