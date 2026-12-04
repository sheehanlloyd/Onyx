# Copyright (c) Microsoft Corporation. All rights reserved.
# Licensed under the MIT License. See License.txt in the project root for license information.
"""Draws wordmarks, lockups and monograms as strokes (no font file).

    python3 docs/brand/tools/wordmarks.py docs/brand/wordmarks                     # lodvane and lydstone
    python3 docs/brand/tools/wordmarks.py docs/brand/rockling/wordmarks rockling   # Rockling, with its own glyph
"""
import sys,math,pathlib,json
out=pathlib.Path(sys.argv[1])
SW=20  # stroke weight on a 100-unit x-height
# Baseline 200, x-height 100, ascender 46, descender 250. Each glyph: (advance, path(x)).
def o(x): return 100, f'M{x+50} 100 A50 50 0 1 1 {x+49.99} 100 Z'
def l(x): return 0, f'M{x} 46 V200'
def d(x): return 100, f'M{x+50} 100 A50 50 0 1 0 {x+50} 200 A50 50 0 1 0 {x+50} 100 Z M{x+100} 46 V200'
def a(x): return 100, f'M{x+50} 100 A50 50 0 1 0 {x+50} 200 A50 50 0 1 0 {x+50} 100 Z M{x+100} 100 V200'
def v(x): return 92, f'M{x} 100 L{x+46} 200 L{x+92} 100'
def n(x): return 88, f'M{x} 100 V200 M{x} 144 A44 44 0 0 1 {x+88} 144 V200'
def e(x):
	ex=x+50+50*math.cos(math.radians(38)); ey=150+50*math.sin(math.radians(38))
	return 100, f'M{x+1} 150 H{x+100} A50 50 0 1 0 {ex:.2f} {ey:.2f}'
def y(x): return 92, f'M{x} 100 L{x+46} 200 M{x+92} 100 L{x+24} 252'
def s(x): return 76, f'M{x+74} 118 C{x+66} 102 {x+48} 99 {x+38} 99 C{x+18} 99 {x+4} 110 {x+4} 126 C{x+4} 158 {x+76} 142 {x+76} 174 C{x+76} 190 {x+60} 201 {x+38} 201 C{x+24} 201 {x+8} 196 {x+1} 180'
def t(x): return 56, f'M{x+20} 62 V178 A22 22 0 0 0 {x+42} 200 H{x+56} M{x} 100 H{x+54}'
def r(x): return 54, f'M{x} 100 V200 M{x} 150 C{x} 118 {x+22} 100 {x+54} 100'
def c(x):
	top=(x+50+50*math.cos(math.radians(-36)), 150+50*math.sin(math.radians(-36)))
	bottom=(x+50+50*math.cos(math.radians(36)), 150+50*math.sin(math.radians(36)))
	return 92, f'M{top[0]:.2f} {top[1]:.2f} A50 50 0 1 0 {bottom[0]:.2f} {bottom[1]:.2f}'
def k(x): return 72, f'M{x} 46 V200 M{x+70} 100 L{x+2} 162 M{x+30} 138 L{x+72} 200'
def i(x): return 0, f'M{x} 100 V200 M{x} 58 V58.01'
def g(x): return 100, f'M{x+50} 100 A50 50 0 1 0 {x+50} 200 A50 50 0 1 0 {x+50} 100 Z M{x+100} 100 V222 A40 40 0 0 1 {x+60} 262 H{x+26}'
# For the social card's tagline and descriptor: the same monoline, capitals on a 154-unit cap height.
def u(x): return 88, f'M{x} 100 V156 A44 44 0 0 0 {x+88} 156 M{x+88} 100 V200'
def m(x): return 144, f'M{x} 100 V200 M{x} 138 A36 36 0 0 1 {x+72} 138 V200 M{x+72} 138 A36 36 0 0 1 {x+144} 138 V200'
def h(x): return 88, f'M{x} 46 V200 M{x} 144 A44 44 0 0 1 {x+88} 144 V200'
def f(x): return 56, f'M{x+58} 60 C{x+50} 48 {x+18} 40 {x+18} 84 V200 M{x} 100 H{x+50}'
def Y(x): return 92, f'M{x} 46 L{x+46} 124 L{x+92} 46 M{x+46} 124 V200'
def T(x): return 96, f'M{x} 46 H{x+96} M{x+48} 46 V200'
def A(x): return 104, f'M{x} 200 L{x+52} 46 L{x+104} 200 M{x+20} 148 H{x+84}'
def I(x): return 0, f'M{x} 46 V200'
def period(x): return 0, f'M{x} 200 V200.01'
def hyphen(x): return 44, f'M{x} 150 H{x+44}'
def space(x): return 30, ''
G=dict(o=o,l=l,d=d,a=a,v=v,n=n,e=e,y=y,s=s,t=t,r=r,c=c,k=k,i=i,g=g,u=u,m=m,h=h,f=f,Y=Y,T=T,A=A,I=I)
G.update({'.':period,'-':hyphen,' ':space})
# Side bearings by letter shape: round letters sit closer, straight stems need more air.
BEAR={'o':10,'d':10,'a':10,'e':10,'l':18,'v':4,'y':4,'n':16,'s':8,'t':4,'r':16,'c':10,'k':14,'i':18,'g':10,'u':16,'m':16,'h':16,'f':4,'Y':4,'T':4,'A':4,'I':18,'.':14,'-':10,' ':10}
def word(text):
	x=SW/2; parts=[]
	for i,ch in enumerate(text):
		if i: x+=BEAR[ch]
		adv,p=G[ch](x); parts.append(p) if p else None; x+=adv+BEAR[ch]+22
	return x-22+SW/2, ' '.join(parts)
for name in [n for n in (sys.argv[2:] or ['lodvane','lydstone']) if n!='rockling']:
	w,p=word(name)
	pad=40
	W=w+2*pad
	svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} 300" width="{W:.0f}" height="300">
	<!-- {name} wordmark: monoline lowercase drawn as strokes (no font), weight {SW} on a 100-unit x-height. One colour (currentColor). -->
	<path transform="translate({pad} 0)" d="{p}" fill="none" stroke="currentColor" stroke-width="{SW}" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
'''
	(out/f'{name}-wordmark.svg').write_text(svg)
	# Lockup: glyph at x-height scale, then the word. Glyph box = 150 high (ascender to baseline), gap 0.4 of it.
	G2=190; gap=56
	L=pad+G2+gap+w+pad
	lock=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {L:.0f} 300" width="{L:.0f}" height="300">
	<!-- {name} lockup: the Streak glyph and the wordmark. Glyph box = 190 units centred on the x-height (1.9 x-heights); gap = 0.3 of the glyph box. One colour. -->
	<g transform="translate({pad} {150-G2/2-6:.0f}) scale({G2/16}) rotate(-36 8 8)" fill="currentColor">
		<rect x="0.3" y="5.9" width="3.2" height="4.2" rx="0.8"/>
		<rect x="6.1" y="5.9" width="9.6" height="4.2" rx="0.8"/>
	</g>
	<path transform="translate({pad+G2+gap} 0)" d="{p}" fill="none" stroke="currentColor" stroke-width="{SW}" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
'''
	(out/f'{name}-lockup.svg').write_text(lock)
	# Monogram: the first two letters on the stone, in ink. The second letter is the one that varies (lv, ls).
	pair=name[0]+name[3] if name=='lodvane' else name[0]+name[3]
	x=0; ps=[]
	for i,ch in enumerate(pair):
		adv,pp=G[ch](x); ps.append(pp); x+=adv+BEAR[ch]*2+22+(BEAR[pair[1]] if i==0 else 0)
	mw=x-22-BEAR[pair[1]]*2
	sc=4.2; tx=512-mw*sc/2; ty=512-(46+(200 if pair[1]!='y' else 252))/2*sc
	mono=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
	<!-- {name} monogram "{pair}": the wordmark's own letters, in ink on the graphite stone of the Streak icon. -->
	<defs>
		<linearGradient id="mono-body" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#2B2F36"/>
			<stop offset="1" stop-color="#111316"/>
		</linearGradient>
	</defs>
	<rect x="0" y="0" width="1024" height="1024" rx="224" fill="url(#mono-body)"/>
	<rect x="1.5" y="1.5" width="1021" height="1021" rx="222.5" fill="none" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="3"/>
	<path transform="translate({tx:.1f} {ty:.1f}) scale({sc})" d="{' '.join(ps)}" fill="none" stroke="#EDB850" stroke-width="{SW}" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
'''
	(out/f'{name}-monogram.svg').write_text(mono)
	print(name,pair,round(W),round(L))

if 'rockling' in sys.argv[2:]:
	# Rockling: the lockup carries the Rockling glyph (the stone with its line cut through), the monogram is the
	# wordmark's own r in warm stone on the tide-pool ink body. (With the line drawn under it, it read as "r_".)
	tok=json.loads((pathlib.Path(__file__).resolve().parents[1]/'tokens/rockling.json').read_text())['brand']
	import importlib.util
	spec=importlib.util.spec_from_file_location('marks',pathlib.Path(__file__).parent/'rockling-marks.py')
	name='rockling'; w,p=word(name); pad=40
	(out/f'{name}-wordmark.svg').write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w+2*pad:.0f} 300" width="{w+2*pad:.0f}" height="300">
	<!-- rockling wordmark: monoline lowercase drawn as strokes (no font), weight {SW} on a 100-unit x-height. One colour (currentColor). -->
	<path transform="translate({pad} 0)" d="{p}" fill="none" stroke="currentColor" stroke-width="{SW}" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
''')
	marks=importlib.util.module_from_spec(spec)
	import io,contextlib
	with contextlib.redirect_stdout(io.StringIO()):
		spec.loader.exec_module(marks)
	G2=200; gap=60
	mask,group=marks.glyph_group(G2,'currentColor',mask_id='lockup-cut')
	L=pad+G2+gap+w+pad
	(out/f'{name}-lockup.svg').write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {L:.0f} 300" width="{L:.0f}" height="300">
	<!-- rockling lockup: the glyph and the wordmark. Glyph box = 200 units (two x-heights) centred on the x-height; gap = 0.3 of the box. One colour. -->
	<defs>{mask}</defs>
	<g transform="translate({pad} {150-G2/2:.0f})">{group}</g>
	<path transform="translate({pad+G2+gap} 0)" d="{p}" fill="none" stroke="currentColor" stroke-width="{SW}" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
''')
	adv,rp=r(0); sc=5.2; tx=512-(adv+SW)*sc/2+SW/2*sc; ty=512-150*sc
	ink=tok['ink']
	(out/f'{name}-monogram.svg').write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
	<!-- rockling monogram: the wordmark's own r in warm stone on the tide-pool ink body. -->
	<defs><linearGradient id="mono-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{ink['top']}"/><stop offset="1" stop-color="{ink['bottom']}"/></linearGradient></defs>
	<rect x="0" y="0" width="1024" height="1024" rx="224" fill="url(#mono-body)"/>
	<rect x="1.5" y="1.5" width="1021" height="1021" rx="222.5" fill="none" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="3"/>
	<path transform="translate({tx:.1f} {ty:.1f}) scale({sc})" d="{rp}" fill="none" stroke="{tok['stone']['top']}" stroke-width="{SW}" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
''')
	print(name,round(w))
	# Social card (1280 x 640), a template: the app icon, the wordmark, the tagline and the descriptor, every letter
	# drawn as strokes from the alphabet above, so the card needs no font. Change the two lines here and regenerate.
	TAGLINE='Your machine. Your code. Your call.'
	DESCRIPTOR='The local-first AI code editor.'
	icon=(pathlib.Path(__file__).resolve().parents[1]/'rockling/mark/icon.svg').read_text()
	icon=icon.split('>',1)[1].rsplit('</svg>',1)[0]
	pal=json.loads((pathlib.Path(__file__).resolve().parents[1]/'tokens/rockling.json').read_text())['themes']['dark']
	ww,wp=word(name); tw,tp=word(TAGLINE); dw,dp=word(DESCRIPTOR)
	card=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 640" width="1280" height="640">
	<!-- Rockling social card. Every letter is a stroke from docs/brand/tools/wordmarks.py; no font. -->
	<rect width="1280" height="640" fill="{pal['recessed']}"/>
	<g transform="translate(76 74) scale(0.24)">{icon}</g>
	<path transform="translate(352 86) scale(0.74)" d="{wp}" fill="none" stroke="{pal['fgStrong']}" stroke-width="{SW}" stroke-linecap="round" stroke-linejoin="round"/>
	<path transform="translate(104 364) scale(0.27)" d="{tp}" fill="none" stroke="{pal['fg']}" stroke-width="{SW*1.3:g}" stroke-linecap="round" stroke-linejoin="round"/>
	<path transform="translate(104 466) scale(0.2)" d="{dp}" fill="none" stroke="{pal['fgMuted']}" stroke-width="{SW*1.5:g}" stroke-linecap="round" stroke-linejoin="round"/>
	<g stroke-width="6" stroke-linecap="round"><line x1="104" y1="576" x2="130" y2="576" stroke="{pal['gold']}"/><line x1="152" y1="576" x2="178" y2="576" stroke="{pal['gold']}"/><line x1="200" y1="576" x2="1176" y2="576" stroke="{pal['lineStrong']}"/></g>
</svg>
'''
	(out.parent/'social-card.svg').write_text(card)
	print('card', round(tw*0.27), round(dw*0.24))
