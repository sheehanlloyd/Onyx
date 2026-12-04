# Copyright (c) Microsoft Corporation. All rights reserved.
# Licensed under the MIT License. See License.txt in the project root for license information.
"""Draws the Windows installer's wizard bitmaps (resources/win32/inno-{big,small}-*.bmp) from the Streak render.

The big image is the wizard's side panel: the paper ground of the macOS disk image, with the Streak mark in its upper
part. The small image sits in the wizard's white header: the mark alone on white. No text, so nothing in them needs
translating. Each size is the 1024 px render scaled down once (Lanczos); the sizes are the ones upstream ships, one per
Windows display scale.

Run from the repository root, after `node docs/brand/tools/render-identity.mts`:
    python3 docs/brand/tools/inno-bitmaps.py docs/brand/tokens/identity.json docs/brand/identity/mark/png/icon-1024.png resources/win32   # the product's files
    python3 docs/brand/tools/inno-bitmaps.py docs/brand/tokens/identity.json docs/brand/identity/mark/png/icon-1024.png docs/brand/identity/platform/win32
With a token file, the side panel's ground is its light theme's recessed colour.
"""
import json
import pathlib
import sys

from PIL import Image

root = pathlib.Path(__file__).resolve().parents[3]
source = Image.open(root / (sys.argv[2] if len(sys.argv) > 3 else 'docs/brand/mark/png/streak-1024.png')).convert('RGBA')
out = root / (sys.argv[3] if len(sys.argv) > 3 else 'resources/win32')
out.mkdir(parents=True, exist_ok=True)

GROUND = (243, 244, 246)  # Touchstone Light recessed, as in dmg-background.py
WHITE = (255, 255, 255)
if len(sys.argv) > 3:
	ground = json.loads((root / sys.argv[1]).read_text())['themes']['light']['recessed']
	GROUND = tuple(int(ground[i:i + 2], 16) for i in (1, 3, 5))

BIG = {100: (164, 314), 125: (192, 386), 150: (246, 459), 175: (273, 556), 200: (328, 604), 225: (355, 700), 250: (410, 797)}
SMALL = {100: (55, 55), 125: (64, 68), 150: (83, 80), 175: (92, 97), 200: (110, 106), 225: (119, 123), 250: (138, 140)}


def draw(size, ground, mark_fraction, centre_y):
	width, height = size
	image = Image.new('RGB', size, ground)
	side = round(min(width, height) * mark_fraction)
	mark = source.resize((side, side), Image.LANCZOS)
	image.paste(mark, ((width - side) // 2, round(height * centre_y - side / 2)), mark)
	return image


for scale, size in BIG.items():
	draw(size, GROUND, 0.62, 0.32).save(out / f'inno-big-{scale}.bmp')
for scale, size in SMALL.items():
	draw(size, WHITE, 0.86, 0.5).save(out / f'inno-small-{scale}.bmp')
print('ok')
