# Copyright (c) Microsoft Corporation. All rights reserved.
# Licensed under the MIT License. See License.txt in the project root for license information.
"""Draws the repository's social card (docs/images/onyx-social-preview.png, 1280 x 640) from the brand sources.

The app icon (docs/brand/mark/png/streak-512.png), the Lodvane wordmark on dark
(docs/brand/wordmarks/png/lodvane-wordmark-dark.png) and the README's one-line description, on the Touchstone Dark
ground. The file name keeps the old one so links stay valid. Needs Pillow and a system font (macOS: SF or Helvetica).

    python3 docs/brand/tools/social-card.py
"""
import pathlib

from PIL import Image, ImageDraw, ImageFont

root = pathlib.Path(__file__).resolve().parents[3]
W, H = 1280, 640
GROUND = (21, 23, 27)        # Touchstone Dark editor background
TEXT = (199, 203, 211)       # Touchstone Dark muted foreground
LINES = [
	'An experimental code editor for macOS that uses',
	'coding models through local runtimes by default.',
	'A model\'s edit is a proposal until you accept it.',
]

card = Image.new('RGB', (W, H), GROUND)
icon = Image.open(root / 'docs/brand/mark/png/streak-512.png').convert('RGBA').resize((220, 220), Image.LANCZOS)
card.paste(icon, (96, 110), icon)

wordmark = Image.open(root / 'docs/brand/wordmarks/png/lodvane-wordmark-dark.png').convert('RGB')
# The wordmark is drawn light on dark; its own ground is taken out by treating brightness as coverage.
wordmark = wordmark.resize((int(wordmark.width * 0.62), int(wordmark.height * 0.62)), Image.LANCZOS)
coverage = wordmark.convert('L').point(lambda value: max(0, min(255, int((value - 64) * 255 / (238 - 64)))))
ink = Image.new('RGB', wordmark.size, (236, 238, 242))
card.paste(ink, (360, 112), coverage)

font = None
for candidate in ['/System/Library/Fonts/SFNS.ttf', '/System/Library/Fonts/HelveticaNeue.ttc', '/System/Library/Fonts/Helvetica.ttc']:
	try:
		font = ImageFont.truetype(candidate, 34)
		break
	except OSError:
		continue
draw = ImageDraw.Draw(card)
for index, line in enumerate(LINES):
	draw.text((100, 400 + index * 50), line, font=font, fill=TEXT)

card.save(root / 'docs/images/onyx-social-preview.png')
print('ok')
