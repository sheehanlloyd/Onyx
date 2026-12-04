# Copyright (c) Microsoft Corporation. All rights reserved.
# Licensed under the MIT License. See License.txt in the project root for license information.
"""Draws wordmarks, lockups and monograms as strokes (no font file).

    python3 docs/brand/tools/wordmarks.py docs/brand/wordmarks                     # lodvane and lydstone
    python3 docs/brand/tools/wordmarks.py docs/brand/identity/wordmarks onyx       # Onyx, with the identity's glyph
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
for name in [n for n in (sys.argv[2:] or ['lodvane','lydstone']) if n!='onyx']:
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

# The identity's alphabet: the same skeleton, tightened. Weight 24 on the 100-unit x-height, bowls drawn as squarer curves
# (control points at 0.68 of the radius, not the circle's 0.55), flat (butt) terminals, tighter tracking, and the dot of
# the i drawn as a short pencil dash rising at the mark's 12 degrees.
RSW=24
RTRACK=12
K=0.68
def bowl(cx,rx,top=100,bottom=200):
	ry=(bottom-top)/2; cy=top+ry; kx=rx*K; ky=ry*K
	return (f'M{cx} {top} C{cx+kx:g} {top} {cx+rx} {cy-ky:g} {cx+rx} {cy} C{cx+rx} {cy+ky:g} {cx+kx:g} {bottom} {cx} {bottom} '
		f'C{cx-kx:g} {bottom} {cx-rx} {cy+ky:g} {cx-rx} {cy} C{cx-rx} {cy-ky:g} {cx-kx:g} {top} {cx} {top} Z')
def arch(x,w,top=100,join=142):
	# An n or m shoulder: up the stem, over, and down; squarer than a circle.
	return f'M{x} {join} C{x} {top+12} {x+w*0.18:g} {top} {x+w/2:g} {top} C{x+w*0.82:g} {top} {x+w} {top+12} {x+w} {join} V200'
R={
	'o':lambda x:(92,bowl(x+46,46)),
	'd':lambda x:(92,bowl(x+46,46)+f' M{x+92} 46 V200'),
	'a':lambda x:(92,bowl(x+46,46)+f' M{x+92} 100 V200'),
	'g':lambda x:(92,bowl(x+46,46)+f' M{x+92} 100 V226 C{x+92} 250 {x+78} 262 {x+52} 262 H{x+18}'),
	'c':lambda x:(86,f'M{x+88} 120 C{x+80} 106 {x+66} 100 {x+46} 100 C{x+15} 100 {x} 118 {x} 150 C{x} 182 {x+15} 200 {x+46} 200 C{x+66} 200 {x+80} 194 {x+88} 180'),
	'e':lambda x:(90,f'M{x} 150 H{x+90} C{x+90} 118 {x+74} 100 {x+46} 100 C{x+15} 100 {x} 118 {x} 150 C{x} 182 {x+15} 200 {x+46} 200 C{x+66} 200 {x+80} 194 {x+88} 182'),
	'n':lambda x:(84,f'M{x} 100 V200 '+arch(x,84)),
	'm':lambda x:(136,f'M{x} 100 V200 '+arch(x,68)+' '+arch(x+68,68)),
	'h':lambda x:(84,f'M{x} 46 V200 '+arch(x,84)),
	'u':lambda x:(84,f'M{x} 100 V158 C{x} 188 {x+15} 200 {x+42} 200 C{x+69} 200 {x+84} 188 {x+84} 158 M{x+84} 100 V200'),
	'r':lambda x:(56,f'M{x} 100 V200 M{x} 142 C{x} 114 {x+18} 100 {x+44} 100 H{x+56}'),
	'k':lambda x:(70,f'M{x} 46 V200 M{x+70} 100 L{x+6} 158 M{x+30} 136 L{x+72} 200'),
	'l':lambda x:(0,f'M{x} 46 V200'),
	'i':lambda x:(0,f'M{x} 100 V200 M{x-18} {64+18*math.tan(math.radians(12)):.1f} L{x+18} {64-18*math.tan(math.radians(12)):.1f}'),
	's':lambda x:(80,f'M{x+78} 122 C{x+72} 106 {x+58} 100 {x+40} 100 C{x+18} 100 {x+4} 110 {x+4} 128 C{x+4} 146 {x+20} 150 {x+40} 152 C{x+62} 154 {x+80} 158 {x+80} 176 C{x+80} 192 {x+64} 200 {x+40} 200 C{x+20} 200 {x+6} 192 {x} 178'),
	't':lambda x:(52,f'M{x+18} 60 V172 C{x+18} 192 {x+26} 200 {x+44} 200 H{x+54} M{x} 100 H{x+52}'),
	'f':lambda x:(52,f'M{x+60} 52 C{x+54} 47 {x+48} 46 {x+42} 46 C{x+26} 46 {x+18} 56 {x+18} 74 V200 M{x} 100 H{x+52}'),
	'Y':lambda x:(92,f'M{x} 46 L{x+46} 124 L{x+92} 46 M{x+46} 124 V200'),
	'T':lambda x:(96,f'M{x} 46 H{x+96} M{x+48} 46 V200'),
	'A':lambda x:(100,f'M{x} 200 L{x+50} 46 L{x+100} 200 M{x+20} 148 H{x+80}'),
	'I':lambda x:(0,f'M{x} 46 V200'),
	# Added for Onyx in the same skeleton: straight strokes with flat terminals; the y's tail ends at the g's depth.
	'y':lambda x:(88,f'M{x} 100 L{x+44} 200 M{x+88} 100 L{x+18} 262'),
	'x':lambda x:(84,f'M{x} 100 L{x+84} 200 M{x+84} 100 L{x} 200'),
	'.':lambda x:(0,f'M{x} 178 V200'),
	'-':lambda x:(40,f'M{x} 150 H{x+40}'),
	' ':lambda x:(30,''),
}
RBEAR={'o':8,'d':8,'a':8,'g':8,'c':8,'e':8,'n':14,'m':14,'h':14,'u':14,'r':14,'k':12,'l':14,'i':18,'s':6,'t':2,'f':2,'Y':2,'T':2,'A':2,'I':16,'y':4,'x':4,'.':12,'-':8,' ':8}
def rword(text,track=RTRACK):
	# Running text (the card's lines) is set with more air than the wordmark: track 24 instead of 12.
	x=RSW/2; parts=[]
	for i,ch in enumerate(text):
		if i: x+=RBEAR[ch]
		adv,pp=R[ch](x)
		if pp: parts.append(pp)
		x+=adv+RBEAR[ch]+track
	return x-track+RSW/2, ' '.join(parts)
RSTROKE=f'fill="none" stroke-linecap="butt" stroke-linejoin="round"'

# The onyx wordmark is set firmer than the running text: weight 28 (the card's lines keep 24) and tight tracking.
# Its diagonals are drawn past their ends and clipped flat at the x-height, the baseline and the descender, so the y
# and the x end as crisply as the stems instead of in slanted butt ends.
OSW=28
OTRACK=4
def onyx_word(cid):
	"""Returns (width, clip defs, render(stroke)): each letter is its own path, and the y and the x are clipped to a
	horizontal band, so a clip never cuts a neighbouring letter however tight the tracking."""
	e=OSW
	top=100-OSW/2
	def ext(p,q,t0,t1):
		(x0,y0),(x1,y1)=p,q; dx,dy=x1-x0,y1-y0
		return (x0-dx*t0,y0-dy*t0),(x1+dx*t1,y1+dy*t1)
	def seg(a,b): return f'M{a[0]:.1f} {a[1]:.1f} L{b[0]:.1f} {b[1]:.1f}'
	x=OSW/2; letters=[]
	for i,ch in enumerate('onyx'):
		if i: x+=RBEAR.get(ch,4)
		if ch=='y':
			a1,b1=ext((x,100),(x+44,200),e/100,0); a2,b2=ext((x+88,100),(x+18,262),e/162,e/162)
			adv,pp,band=88,seg(a1,b1)+' '+seg(a2,b2),(top,262)
		elif ch=='x':
			a1,b1=ext((x,100),(x+84,200),e/100,e/100); a2,b2=ext((x+84,100),(x,200),e/100,e/100)
			adv,pp,band=84,seg(a1,b1)+' '+seg(a2,b2),(top,200)
		else:
			adv,pp=R[ch](x); band=None
		letters.append((pp,band))
		x+=adv+RBEAR.get(ch,4)+OTRACK
	w=x-OTRACK-RBEAR.get('x',4)+OSW/2
	defs=''.join(f'<clipPath id="{cid}-{i}"><rect x="-100" y="{band[0]:.1f}" width="2000" height="{band[1]-band[0]:.1f}"/></clipPath>' for i,(pp,band) in enumerate(letters) if band)
	def render(stroke):
		return ''.join(f'<path{f" clip-path={chr(34)}url(#{cid}-{i}){chr(34)}" if band else ""} d="{pp}" stroke="{stroke}" stroke-width="{OSW}" {RSTROKE}/>' for i,(pp,band) in enumerate(letters))
	return w, defs, render

if 'onyx' in sys.argv[2:]:
	# Onyx: the lockup carries the identity's glyph (the onyx tile with its band cut through it), the monogram is the
	# wordmark's own o in ivory on the onyx body.
	tok=json.loads((pathlib.Path(__file__).resolve().parents[1]/'tokens/identity.json').read_text())['brand']
	import importlib.util
	spec=importlib.util.spec_from_file_location('marks',pathlib.Path(__file__).parent/'identity-marks.py')
	name='onyx'; w,cdefs,p=onyx_word('w-clip'); pad=40
	(out/f'{name}-wordmark.svg').write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w+2*pad:.0f} 300" width="{w+2*pad:.0f}" height="300">
	<!-- onyx wordmark: drawn outlines (strokes, no font), weight {OSW} on a 100-unit x-height, tight tracking, flat terminals; the y and the x are cut flat at the x-height, baseline and descender. One colour (currentColor). -->
	<defs>{cdefs}</defs>
	<g transform="translate({pad} 0)">{p('currentColor')}</g>
</svg>
''')
	marks=importlib.util.module_from_spec(spec)
	import io,contextlib
	with contextlib.redirect_stdout(io.StringIO()):
		spec.loader.exec_module(marks)
	G2=200; gap=60
	group=marks.glyph_group(G2,'currentColor')
	L=pad+G2+gap+w+pad
	(out/f'{name}-lockup.svg').write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {L:.0f} 300" width="{L:.0f}" height="300">
	<!-- onyx lockup: the glyph and the wordmark. Glyph box = 200 units (two x-heights) centred on the x-height; gap = 0.3 of the box. One colour. -->
	<defs>{cdefs}</defs>
	<g transform="translate({pad} {150-G2/2:.0f})">{group}</g>
	<g transform="translate({pad+G2+gap} 0)">{p('currentColor')}</g>
</svg>
''')
	adv,rp=R['o'](0); sc=5.2; tx=512-adv*sc/2; ty=512-150*sc
	ink=tok['onyx']
	(out/f'{name}-monogram.svg').write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
	<!-- onyx monogram: the wordmark's own o in ivory on the onyx body. -->
	<defs><linearGradient id="mono-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{ink['top']}"/><stop offset="1" stop-color="{ink['bottom']}"/></linearGradient></defs>
	<rect x="0" y="0" width="1024" height="1024" rx="224" fill="url(#mono-body)"/>
	<rect x="1.5" y="1.5" width="1021" height="1021" rx="222.5" fill="none" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="3"/>
	<path transform="translate({tx:.1f} {ty:.1f}) scale({sc})" d="{rp}" stroke="{tok['ivory']}" stroke-width="{OSW}" {RSTROKE}/>
</svg>
''')
	print(name,round(w))
	# Social card (1280 x 640), a template: the app icon, the wordmark, the tagline and the descriptor, every letter
	# drawn as strokes from the alphabet above, so the card needs no font. The two lines come from the token file.
	tok_all=json.loads((pathlib.Path(__file__).resolve().parents[1]/'tokens/identity.json').read_text())
	TAGLINE=tok_all['tagline']
	DESCRIPTOR=tok_all['descriptor']
	icon=(pathlib.Path(__file__).resolve().parents[1]/'identity/mark/icon.svg').read_text()
	icon=icon.split('>',1)[1].rsplit('</svg>',1)[0]
	pal=json.loads((pathlib.Path(__file__).resolve().parents[1]/'tokens/identity.json').read_text())['themes']['dark']
	ww,wdefs,wp=onyx_word('c-clip'); tw,tp=rword(TAGLINE,24); dw,dp=rword(DESCRIPTOR,24)
	card=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 640" width="1280" height="640">
	<!-- Onyx social card. Every letter is a stroke from docs/brand/tools/wordmarks.py; no font. -->
	<defs>{wdefs}</defs>
	<rect width="1280" height="640" fill="{pal['recessed']}"/>
	<g transform="translate(76 74) scale(0.24)">{icon}</g>
	<g transform="translate(352 92) scale(0.8)">{wp(pal['fgStrong'])}</g>
	<path transform="translate(104 360) scale(0.29)" d="{tp}" stroke="{pal['fg']}" stroke-width="{RSW:g}" {RSTROKE}/>
	<path transform="translate(104 470) scale(0.24)" d="{dp}" stroke="{pal['fgMuted']}" stroke-width="{RSW*1.1:g}" {RSTROKE}/>
	<g stroke-width="6" stroke-linecap="round"><line x1="104" y1="576" x2="130" y2="576" stroke="{pal['gold']}"/><line x1="152" y1="576" x2="178" y2="576" stroke="{pal['gold']}"/><line x1="200" y1="576" x2="1176" y2="576" stroke="{pal['fg']}"/></g>
</svg>
'''
	(out.parent/'social-card.svg').write_text(card)
	print('card', round(tw*0.29), round(dw*0.24))
