import os
CREAM = '#FFFCF0'

def mix(a, b, t):
    pa = [int(a[i:i+2], 16) for i in (1, 3, 5)]; pb = [int(b[i:i+2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{round(x*(1-t)+y*t):02x}' for x, y in zip(pa, pb))

HUES = {'blue': '#205EA6', 'purple': '#5E409D', 'orange': '#BC5215', 'green': '#66800B', 'magenta': '#A02F6F', 'cyan': '#24837B'}
# board: wide flat diamond, like the reference caps
BL, BT, BR, BB = (6, 48), (60, 24), (114, 48), (60, 72)
SLOPE = 24 / 54
BODY = {   # half width, bottom of the straight sides, curve depth
    'cap':   (29, 88, 9),    # like the references: narrower than the board, straight sides, curved bottom
    'wide':  (37, 82, 9),
    'short': (44, 76, 8),
}
ANIM = """
.anim .all{transform-origin:60px 100px;animation:pl-hop 2.4s cubic-bezier(.3,.7,.4,1) infinite}
@keyframes pl-hop{0%,100%{transform:none}10%{transform:scale(1.07,.9)}34%{transform:translateY(-15px) scale(.95,1.07)}60%{transform:translateY(0) scale(1.08,.9)}72%{transform:scale(.98,1.03)}86%{transform:none}}
.anim .eye{transform-box:fill-box;transform-origin:center;animation:pl-blink 4.4s infinite}
@keyframes pl-blink{0%,90%,100%{transform:scaleY(1)}94%{transform:scaleY(.08)}}
.anim .tail{transform-origin:90px 84px;animation:pl-wag 1.4s ease-in-out infinite alternate}
@keyframes pl-wag{from{transform:rotate(-6deg)}to{transform:rotate(9deg)}}
.anim .ear-l,.anim .ear-r{transform-box:fill-box;transform-origin:50% 100%;animation:pl-twitch 6s infinite}
.anim .ear-r{animation-delay:1.3s}
@keyframes pl-twitch{0%,92%,100%{transform:none}95%{transform:rotate(-9deg)}98%{transform:rotate(4deg)}}
@media (prefers-reduced-motion:reduce){.anim *{animation:none!important}}
"""

def mark(animal='mouse', style='outline', hue='blue', body='cap', anim=False, with_style=True, tile=None, size=240, feat=None):
    c = HUES.get(hue, hue)
    if style == 'outline':
        ink, fill, tail_fill = c, mix(c, CREAM, .82), mix(c, CREAM, .82)
        feat = feat or c
        sw = f'stroke="{ink}" stroke-width="5" stroke-linejoin="miter" stroke-miterlimit="10"'
        rsw = f'stroke="{ink}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"'
    else:   # solid: no outline, a gap between board and body, features knocked out in paper
        ink, fill, tail_fill = c, c, c
        feat = feat or mix(c, '#100F0F', .55)
        sw = 'stroke="none"'; rsw = 'stroke="none"'
    w, yb, ry = BODY[body]
    x1, x2 = 60 - w, 60 + w
    if style == 'outline':
        bodyp = f'<path d="M{x1} 50 V{yb} A{w} {ry} 0 0 0 {x2} {yb} V50 Z" fill="{fill}" {sw}/>'
    else:
        g = 6
        yl = BL[1] + (x1 - BL[0]) * SLOPE + g           # body top edge, a gap below the board's lower edges
        ym = BB[1] + g
        bodyp = f'<path d="M{x1} {yl:.1f} L60 {ym} L{x2} {yl:.1f} V{yb} A{w} {ry} 0 0 1 {x1} {yb} Z" fill="{fill}"/>'.replace(f'A{w} {ry} 0 0 1 {x1} {yb}', f'A{w} {ry} 0 0 1 {x1} {yb}')
        # sides go down, then the curved bottom runs back from right to left
    board = f'<path d="M{BT[0]} {BT[1]} L{BR[0]} {BR[1]} L60 {BB[1]} L{BL[0]} {BL[1]} Z" fill="{fill}" {sw}/>'
    eyes = f'<circle class="eye" cx="44" cy="45" r="3.8" fill="{feat}"/><circle class="eye" cx="76" cy="45" r="3.8" fill="{feat}"/>'
    d = 6.5; hw = d / SLOPE
    nose = f'<path d="M{60-hw:.1f} {BB[1]-d} L{60+hw:.1f} {BB[1]-d} L60 {BB[1]} Z" fill="{feat}"/>'
    if animal == 'mouse':
        ec = (f'<circle cx="28" cy="31" r="11" fill="{fill}" {rsw}/>', f'<circle cx="92" cy="31" r="11" fill="{fill}" {rsw}/>')
        pinks = ('' if style == 'solid' else '')
        ears = f'<g class="ear-l">{ec[0]}</g><g class="ear-r">{ec[1]}</g>'
        tail = (f'<g class="tail"><path d="M{x2-1} {yb-4} C108 {yb-2} 112 98 106 106" fill="none" stroke="{c}" stroke-width="3.4" stroke-linecap="round"/>'
                f'<circle cx="106" cy="107" r="3.6" fill="{c}"/><path d="M103 109 L109 109 L112.5 119 Q106 121.5 99.5 119 Z" fill="{c}"/></g>')
    else:
        ears = (f'<path class="ear-l" d="M17 43 L21 18 L44 31 Z" fill="{fill}" {sw}/><path class="ear-r" d="M103 43 L99 18 L76 31 Z" fill="{fill}" {sw}/>')
        td = f"M{x2} 70 C112 64 124 78 118 94 C113 101 101 95 {x2} 86 Z"
        tail = (f'<g class="tail"><clipPath id="pl-tc"><path d="{td}"/></clipPath><path d="{td}" fill="{tail_fill}" {rsw}/>'
                f'<path d="M108 60 L128 60 L128 104 L110 104 C113 94 114 78 108 60 Z" fill="{CREAM}" clip-path="url(#pl-tc)"/></g>')
    g = f'<g class="all">{tail}{bodyp}{ears}{board}{eyes}{nose}</g>'
    cls = ' class="anim" style="overflow:visible"' if anim else ''
    st = f'<style>{ANIM}</style>' if (anim and with_style) else ''
    if tile:
        bg = {'light': CREAM, 'dark': '#1C1B1A', 'colour': c}.get(tile, tile)
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="{size}" height="{size}"{cls} role="img" aria-label="planhd">{st}'
                f'<rect width="120" height="120" rx="28" fill="{bg}"/><g transform="translate(8 8) scale(.87)">{g}</g></svg>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="{size}" height="{size}"{cls} role="img" aria-label="planhd">{st}{g}</svg>'

if __name__ == '__main__':
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'files'); os.makedirs(out, exist_ok=True)
    F = {}
    for b in BODY:
        F[f'mouse-outline-{b}.svg'] = mark('mouse', 'outline', 'blue', b)
        F[f'mouse-solid-{b}.svg'] = mark('mouse', 'solid', 'blue', b)
    F['fox-outline-cap.svg'] = mark('fox', 'outline', 'orange', 'cap'); F['fox-solid-cap.svg'] = mark('fox', 'solid', 'orange', 'cap')
    for n, b in F.items(): open(os.path.join(out, n), 'w').write(b)
    print(len(F))
