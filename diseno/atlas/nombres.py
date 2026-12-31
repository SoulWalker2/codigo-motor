# El nombre escrito, con cada letra, pasado a dibujo: así se ve igual aunque el teléfono no tenga la letra.
import io, json, os
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.varLib.instancer import instantiateVariableFont
os.makedirs('salida/nombres',exist_ok=True)
B='node_modules/@fontsource/'
def abre(ruta, ejes=None):
    f=TTFont(ruta); f.flavor=None
    if ejes: f=instantiateVariableFont(f, ejes)
    b=io.BytesIO(); f.save(b); d=b.getvalue(); return TTFont(io.BytesIO(d)), hb.Font(hb.Face(d))
def texto(fuente, t, alto, x=0, y=0, sep=0, inclina=0):
    """Devuelve (dibujo, ancho). `alto` es el tamaño de letra y `sep` el aire entre letras, en milésimas."""
    f,h=fuente; upm=f['head'].unitsPerEm; e=alto/upm; g=f.getGlyphSet(); orden=f.getGlyphOrder()
    b=hb.Buffer(); b.add_str(t); b.guess_segment_properties(); hb.shape(h,b,{'kern':True,'liga':False})
    d=[]; cx=x
    for i,p in zip(b.glyph_infos,b.glyph_positions):
        pen=SVGPathPen(g, ntos=lambda v: ('%.2f'%v).rstrip('0').rstrip('.')); g[orden[i.codepoint]].draw(TransformPen(pen,(e,0,-inclina*-e if inclina else 0,-e,cx+p.x_offset*e,y-p.y_offset*e))); d.append(pen.getCommands()); cx+=p.x_advance*e+sep*alto/1000
    return ''.join(d), cx-x-sep*alto/1000
F={
 'barlow':abre('../../node_modules/@fontsource/barlow/files/barlow-latin-600-normal.woff2'),
 'saira':abre(B+'saira-condensed/files/saira-condensed-latin-700-normal.woff2'),
 'b612':abre(B+'b612-mono/files/b612-mono-latin-700-normal.woff2'),
 'plex':abre(B+'ibm-plex-sans-condensed/files/ibm-plex-sans-condensed-latin-500-normal.woff2'),
 'zilla':abre(B+'zilla-slab/files/zilla-slab-latin-700-normal.woff2'),
 'archivo':abre('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2',{'wght':900,'wdth':112}),
 'park':abre(B+'national-park/files/national-park-latin-800-normal.woff2'),
 'fig5':abre(B+'figtree/files/figtree-latin-500-normal.woff2'),
 'fig8':abre(B+'figtree/files/figtree-latin-800-normal.woff2'),
 'stencil':abre(B+'big-shoulders-stencil/files/big-shoulders-stencil-latin-800-normal.woff2'),
}
W,H=760,300; N=[]
def pieza(id,nombre,fondo,cuerpo,extra=''):
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">{extra}<rect width="{W}" height="{H}" fill="{fondo}"/>{cuerpo}</svg>'
    open(f'salida/nombres/{id}.svg','w').write(svg); N.append(id)
def centrado(f,t,alto,y,sep=0,**k):
    _,a=texto(F[f],t,alto,sep=sep); return texto(F[f],t,alto,(W-a)/2,y,sep,**k)[0], (W-a)/2, a
P=lambda d,c: f'<path d="{d}" fill="{c}"/>'
d,x,a=centrado('barlow','Código Motor',118,190); pieza('N1','',' #FFFFFF'.strip(),P(d,'#10161A'))
d,x,a=centrado('saira','CÓDIGO MOTOR',112,186,sep=34,inclina=.16); pieza('N2','','#060A13',f'<path d="M{x-6:.0f} 214H{x+a-16:.0f}" stroke="#5B9BFF" stroke-width="5" stroke-linecap="round"/>'+P(d,'#EDF3FF'))
d,x,a=centrado('b612','código motor',82,176); pieza('N3','','#2B2F33',f'<rect x="44" y="62" width="672" height="176" rx="18" fill="url(#lcd)"/>'+P(d,'#17200F'),'<linearGradient id="lcd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#AEBD96"/><stop offset=".12" stop-color="#BDCBA6"/><stop offset="1" stop-color="#CBD8B6"/></linearGradient>')
d,x,a=centrado('plex','Código Motor',120,182); y=226; pieza('N4','','#0F4678',f'<g stroke="#7FB0DC" stroke-width="1.5" opacity=".35">'+''.join(f'<path d="M{i*38} 0V{H}"/>' for i in range(1,20))+''.join(f'<path d="M0 {i*37.5}H{W}"/>' for i in range(1,8))+'</g>'+P(d,'#FFFFFF')+f'<path d="M{x:.0f} {y}H{x+a:.0f}M{x:.0f} {y-14}V{y+14}M{x+a:.0f} {y-14}V{y+14}" stroke="#fff" stroke-width="3"/><path d="M{x:.0f} {y}l16-6v12zM{x+a:.0f} {y}l-16-6v12z" fill="#fff"/>')
d1,a1=texto(F['zilla'],'Código ',106); d2,a2=texto(F['zilla'],'Motor',106); x=(W-a1-a2)/2; pieza('N5','','#FFFFFF',f'<path d="M{x+a1-12:.0f} 133L{x+a1+a2+10:.0f} 127L{x+a1+a2+15:.0f} 187L{x+a1-7:.0f} 194Z" fill="#E4FA1E"/>'+P(texto(F['zilla'],'Código ',106,x,184)[0],'#101315')+P(texto(F['zilla'],'Motor',106,x+a1,184)[0],'#101315'))
d1,x1,a1=centrado('archivo','CÓDIGO',118,132); d2,x2,a2=centrado('archivo','MOTOR',126,254); pieza('N6','','#FFC414',P(d1,'#111')+f'<rect x="92" y="152" width="576" height="120" fill="#111"/>'+P(centrado('archivo','MOTOR',122,255)[0],'#FFC414'))
d,x,a=centrado('park','CÓDIGO MOTOR',73,177,sep=40); rem=''.join(f'<circle cx="{cx}" cy="{cy}" r="9" fill="#7B868C"/><circle cx="{cx-2}" cy="{cy-3}" r="5" fill="#F2F5F6"/>' for cx in (62,698) for cy in (74,226)); pieza('N7','','#343B40',f'<rect x="34" y="46" width="692" height="208" rx="16" fill="url(#ch)"/>{rem}'+f'<g transform="translate(0 2.5)">{P(d,"#FFFFFF")}</g>'.replace('fill="#FFFFFF"','fill="#FFFFFF" opacity=".7"')+P(d,'#1B2124'),'<linearGradient id="ch" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E4E8EA"/><stop offset=".5" stop-color="#B9C2C7"/><stop offset=".62" stop-color="#D3D9DC"/><stop offset="1" stop-color="#AEB8BE"/></linearGradient>')
d1,a1=texto(F['fig5'],'código',116,sep=-22); d2,a2=texto(F['fig8'],'motor',116,sep=-26); x=(W-a1-a2-4)/2; pieza('N8','','#EFF3F2',P(texto(F['fig5'],'código',116,x,186,-22)[0],'#13211F')+P(texto(F['fig8'],'motor',116,x+a1+4,186,-26)[0],'#00756A'))
d,x,a=centrado('stencil','CÓDIGO MOTOR',112,188,sep=26); pieza('N9','','#5C6B4A',P(d,'#F3F1E4'))
# N10: las letras o son bornes
def bornes(t,alto,y,c,c2):
    fu=F['barlow']; partes=[]; x=0; r=alto*.198; g=alto*.112
    for ch in t:
        if ch in 'oó':
            x+=r+g/2+alto*.02; partes.append(('o',x,ch)); x+=r+g/2+alto*.02
        else:
            d,a=texto(fu,ch,alto,0,y); partes.append((ch,x,a)); x+=a if ch!=' ' else a*1.05
    x0=(W-x)/2; s=''
    for p in partes:
        if p[0]=='o':
            cx=x0+p[1]; cy=y-alto*.253; s+=f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.1f}" fill="none" stroke="{c2}" stroke-width="{g:.1f}"/>'
            if p[2]=='ó': s+=f'<path d="M{cx-3:.1f} {cy-r-g*.95:.1f}L{cx+r*.62:.1f} {cy-r-g*2.5:.1f}" stroke="{c}" stroke-width="{g*.9:.1f}" stroke-linecap="round"/>'
        elif p[0]!=' ': s+=P(texto(fu,p[0],alto,x0+p[1],y)[0],c)
    return s
pieza('N10','','#10161A',bornes('Código Motor',116,190,'#EEF3F5','#F5C800'))
print(N)
