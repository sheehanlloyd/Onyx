import sys,math,pathlib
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
G=dict(o=o,l=l,d=d,a=a,v=v,n=n,e=e,y=y,s=s,t=t)
# Side bearings by letter shape: round letters sit closer, straight stems need more air.
BEAR={'o':10,'d':10,'a':10,'e':10,'l':18,'v':4,'y':4,'n':16,'s':8,'t':4}
def word(text):
	x=SW/2; parts=[]
	for i,ch in enumerate(text):
		if i: x+=BEAR[ch]
		adv,p=G[ch](x); parts.append(p); x+=adv+BEAR[ch]+22
	return x-22+SW/2, ' '.join(parts)
for name in ['lodvane','lydstone']:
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
