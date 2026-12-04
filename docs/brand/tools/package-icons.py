# Copyright (c) Microsoft Corporation. All rights reserved.
# Licensed under the MIT License. See License.txt in the project root for license information.
"""Builds the platform icon files of the Streak mark from the PNG renders.

Run after `node docs/brand/tools/render-identity.mts`, from the repository root:
    python3 docs/brand/tools/package-icons.py                       # the Rockling mark, into resources/
    python3 docs/brand/tools/package-icons.py docs/brand/rockling/mark/png icon docs/brand/rockling/platform
    python3 docs/brand/tools/package-icons.py docs/brand/mark/png streak <folder>      # the retired Streak
The second form reads <png dir>/<prefix>-<size>.png and <prefix>-full-<size>.png and writes the same tree as
resources/ (darwin/code.icns, win32/code.ico, ...) under the given folder, so a rename can copy it over resources/.
Needs Pillow (for the XPM palette only) and macOS `iconutil`. Every size is a
render of the vector; nothing here scales a bitmap except the 1024 XPM, which is
the 1024 render quantised to a palette.
Writes NEW files only; the current product icons are left alone.
"""
import pathlib
import shutil
import struct
import subprocess
import sys
import tempfile

root = pathlib.Path(__file__).resolve().parents[3]
png = root / (sys.argv[1] if len(sys.argv) > 1 else 'docs/brand/rockling/mark/png')
PREFIX = sys.argv[2] if len(sys.argv) > 2 else 'icon'


def ico(out, sizes, prefix=None):
	prefix = prefix or PREFIX
	"""Writes a multi-size ICO whose frames are PNG renders (Windows Vista and later read PNG frames)."""
	frames = [(s, (png / f'{prefix}-{s}.png').read_bytes()) for s in sizes]
	header = struct.pack('<HHH', 0, 1, len(frames))
	offset = 6 + 16 * len(frames)
	entries, data = b'', b''
	for size, blob in frames:
		dim = 0 if size >= 256 else size
		entries += struct.pack('<BBBBHHII', dim, dim, 0, 0, 1, 32, len(blob), offset + len(data))
		data += blob
	out.write_bytes(header + entries + data)


def icns(out):
	slots = {16: ['16x16'], 32: ['16x16@2x', '32x32'], 64: ['32x32@2x'], 128: ['128x128'], 256: ['128x128@2x', '256x256'], 512: ['256x256@2x', '512x512'], 1024: ['512x512@2x']}
	with tempfile.TemporaryDirectory() as tmp:
		iconset = pathlib.Path(tmp) / 'streak.iconset'
		iconset.mkdir()
		for size, names in slots.items():
			for name in names:
				shutil.copy(png / f'{PREFIX}-{size}.png', iconset / f'icon_{name}.png')
		subprocess.run(['iconutil', '-c', 'icns', str(iconset), '-o', str(out)], check=True)


def xpm(out, source):
	from PIL import Image
	image = Image.open(source).convert('RGBA')
	alpha = image.getchannel('A')
	quantised = image.convert('RGB').quantize(colors=48)
	palette = quantised.getpalette()
	chars = '.+@#$%&*=-;>,\')!~{]^/(_:<[}|1234567890abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
	w, h = image.size
	used = sorted(set(quantised.getdata()))
	code = {index: chars[i] for i, index in enumerate(used)}
	lines = ['/* XPM */', 'static char * code_xpm[] = {', f'"{w} {h} {len(used) + 1} 1",', '" \tc None",']
	for index in used:
		r, g, b = palette[index * 3:index * 3 + 3]
		lines.append(f'"{code[index]}\tc #{r:02X}{g:02X}{b:02X}",')
	pixels, a = quantised.load(), alpha.load()
	rows = []
	for y in range(h):
		rows.append('"' + ''.join(code[pixels[x, y]] if a[x, y] >= 128 else ' ' for x in range(w)) + '"')
	lines.append(',\n'.join(rows) + '};')
	out.write_text('\n'.join(lines) + '\n')


def copy(name, target):
	target.parent.mkdir(parents=True, exist_ok=True)
	shutil.copy(png / name, target)


res = root / (sys.argv[3] if len(sys.argv) > 3 else 'resources')
for folder in ('darwin', 'win32', 'server', 'linux/rpm'):
	(res / folder).mkdir(parents=True, exist_ok=True)
icns(res / 'darwin/code.icns')
ico(res / 'win32/code.ico', [16, 20, 24, 32, 40, 48, 64, 256])
ico(res / 'win32/sessions.ico', [16, 20, 24, 32, 40, 48, 64, 256])
ico(res / 'server/favicon.ico', [16, 24, 32, 48, 64])
copy(f'{PREFIX}-full-1024.png', res / 'linux/code.png')
copy(f'{PREFIX}-full-70.png', res / 'win32/code_70x70.png')
copy(f'{PREFIX}-full-150.png', res / 'win32/code_150x150.png')
copy(f'{PREFIX}-full-192.png', res / 'server/code-192.png')
copy(f'{PREFIX}-512.png', res / 'server/code-512.png')
xpm(res / 'linux/rpm/code.xpm', png / f'{PREFIX}-full-1024.png')
print('ok')
