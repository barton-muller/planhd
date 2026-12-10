import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'round3'))
from generate import mix, HUES, CREAM, ANIM

# board: a diamond about 1.5 : 1, as in the sketch
BL, BT, BR, BB = (12, 48), (60, 16), (108, 48), (60, 80)
SLOPE = 32 / 48
BODY = {'a': (30, 90, 9), 'b': (33, 90, 9), 'c': (36, 90, 9)}   # half width, bottom of the sides, curve depth (b = between cap and wide)

def mark(animal='mouse', style='outline', hue='blue', body='b', anim=False, with_style=True, tile=None, size=240, feat=None):
    c = HUES.get(hue, hue)
    if style == 'outline':
        fill = mix(c, CREAM, .82); feat = feat or c
        sw = f'stroke="{c}" stroke-width="5" stroke-linejoin="miter" stroke-miterlimit="10"'
        rsw = f'stroke="{c}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"'
    else:
        fill = c; feat = feat or mix(c, '#100F0F', .55)
        sw = 'stroke="none"'; rsw = 'stroke="none"'
    w, yb, ry = BODY[body]
    x1, x2 = 60 - w, 60 + w
    if style == 'outline':
        bodyp = f'<path d="M{x1} 56 V{yb} A{w} {ry} 0 0 0 {x2} {yb} V56 Z" fill="{fill}" {sw}/>'
    else:
        yb2 = yb + 6; g = 6
        yl = BL[1] + (x1 - BL[0]) * SLOPE + g
        bodyp = f'<path d="M{x1} {yl:.1f} L60 {BB[1]+g} L{x2} {yl:.1f} V{yb2} A{w} {ry} 0 0 1 {x1} {yb2} Z" fill="{fill}"/>'
    board = f'<path d="M{BT[0]} {BT[1]} L{BR[0]} {BR[1]} L60 {BB[1]} L{BL[0]} {BL[1]} Z" fill="{fill}" {sw}/>'
    eyes = f'<circle class="eye" cx="46" cy="46" r="4" fill="{feat}"/><circle class="eye" cx="74" cy="46" r="4" fill="{feat}"/>'
    # a bigger nose across the front corner; its two sides need not match
    nose = f'<path d="M46.5 70.6 L74 69.4 L60 {BB[1]} Z" fill="{feat}"/>'
    yt = yb + (6 if style == 'solid' else 0)
    if animal == 'mouse':
        ears = (f'<g class="ear-l"><circle cx="30" cy="27" r="11" fill="{fill}" {rsw}/></g><g class="ear-r"><circle cx="90" cy="27" r="11" fill="{fill}" {rsw}/></g>')
        tail = (f'<g class="tail"><path d="M{x2-1} {yt-5} C108 {yt-4} 112 {yt+4} 106 {yt+11}" fill="none" stroke="{c}" stroke-width="3.4" stroke-linecap="round"/>'
                f'<circle cx="106" cy="{yt+12}" r="3.4" fill="{c}"/><path d="M103 {yt+14} L109 {yt+14} L112 {yt+22} Q106 {yt+24} 100 {yt+22} Z" fill="{c}"/></g>')
    else:
        ears = (f'<path class="ear-l" d="M17 45 L22 14 L48 26 Z" fill="{fill}" {sw}/><path class="ear-r" d="M103 45 L98 14 L72 26 Z" fill="{fill}" {sw}/>')
        td = f"M{x2} {yt-22} C112 {yt-28} 124 {yt-14} 118 {yt} C113 {yt+7} 101 {yt+1} {x2} {yt-8} Z"
        tail = (f'<g class="tail"><clipPath id="pl-tc"><path d="{td}"/></clipPath><path d="{td}" fill="{fill}" {rsw}/>'
                f'<path d="M108 {yt-34} L128 {yt-34} L128 {yt+10} L110 {yt+10} C113 {yt} 114 {yt-14} 108 {yt-34} Z" fill="{CREAM}" clip-path="url(#pl-tc)"/></g>')
    g = f'<g class="all">{tail}{bodyp}{ears}{board}{eyes}{nose}</g>'
    cls = ' class="anim" style="overflow:visible"' if anim else ''
    st = f'<style>{ANIM}</style>' if (anim and with_style) else ''
    if tile:
        bg = {'light': CREAM, 'dark': '#1C1B1A'}.get(tile, tile)
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="{size}" height="{size}"{cls} role="img" aria-label="planhd">{st}'
                f'<rect width="120" height="120" rx="28" fill="{bg}"/><g transform="translate(9 7) scale(.85)">{g}</g></svg>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="{size}" height="{size}"{cls} role="img" aria-label="planhd">{st}{g}</svg>'

def core(kind='angle', bg='#205EA6', fg=CREAM, line=CREAM, size=240):
    """Nose on the corner of an angle, two dots clear of the lines."""
    if kind == 'angle':
        body = (f'<path d="M14 40 L60 74 L106 40" fill="none" stroke="{line}" stroke-width="8" stroke-linejoin="miter" stroke-miterlimit="10"/>'
                f'<path d="M40 63 L82 61 L60 76 Z" fill="{fg}"/><circle cx="44" cy="36" r="6" fill="{fg}"/><circle cx="76" cy="36" r="6" fill="{fg}"/>')
    else:
        body = (f'<path d="M60 16 L106 46 L60 76 L14 46 Z" fill="none" stroke="{line}" stroke-width="7" stroke-linejoin="miter" stroke-miterlimit="10"/>'
                f'<path d="M42 64 L78 62 L60 77 Z" fill="{fg}"/><circle cx="46" cy="44" r="5" fill="{fg}"/><circle cx="74" cy="44" r="5" fill="{fg}"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="{size}" height="{size}" role="img" aria-label="planhd"><rect width="120" height="120" rx="28" fill="{bg}"/><g transform="translate(0 6)">{body}</g></svg>'

def view(kind, size=96, color='#205EA6'):
    """Tab icons; eyes keep clear of the lines, noses are a little bigger and not symmetrical."""
    s = f'fill="none" stroke="{color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"'
    dot = lambda x, y, r=2.1: f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color}"/>'
    if kind == 'inbox':
        g = f'<rect x="5" y="9" width="38" height="29" rx="3" {s}/><path d="M6 11 L24 27 L42 11" {s}/>{dot(17.5,15)}{dot(30.5,15)}<path d="M18.5 22 L30 21.5 L24 28.5 Z" fill="{color}"/>'
    elif kind == 'tasks':
        g = f'<path d="M6 21 L19 38 L42 8" {s}/>{dot(15,25)}{dot(22.5,25)}<path d="M14.6 32.8 L23.4 32.2 L19 39.4 Z" fill="{color}"/>'
    elif kind == 'day':
        g = (f'<rect x="7" y="9" width="34" height="32" rx="4" {s}/><path d="M16 5 V13 M32 5 V13 M7 18 H41" {s}/>'
             f'<text x="22" y="35" font-family="ui-sans-serif,system-ui,sans-serif" font-weight="700" font-size="12" text-anchor="middle" fill="{color}">10</text><path d="M41 28 V41 H28 Z" fill="{color}"/>')
    elif kind == 'stats':   # pie with its top quarter pulled out: that wedge is the nose; the eyes sit in the body, clear of the cut
        g = (f'<path d="M24 28 L12.7 16.7 A16 16 0 1 0 35.3 16.7 Z" {s}/>'
             f'<path d="M24 24.5 L12.7 13.2 A16 16 0 0 1 35.3 13.2 Z" fill="{color}"/>{dot(16.5,30.5)}{dot(31.5,30.5)}')
    else:
        g = (f'<path d="M5 12 H43 M5 23 H43 M5 34 H43" {s}/><circle cx="31" cy="12" r="4.6" fill="{color}"/><circle cx="16" cy="23" r="4.6" fill="{color}"/>'
             f'<path d="M16 28.5 L33 27.5 L24 40 Z" fill="{color}"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="{size}" height="{size}" role="img" aria-label="{kind}">{g}</svg>'

if __name__ == '__main__':
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'files'); os.makedirs(out, exist_ok=True)
    F = {}
    for b in BODY:
        F[f'mouse-outline-{b}.svg'] = mark('mouse', 'outline', 'blue', b); F[f'mouse-solid-{b}.svg'] = mark('mouse', 'solid', 'blue', b)
    F['fox-outline.svg'] = mark('fox', 'outline', 'orange'); F['fox-solid.svg'] = mark('fox', 'solid', 'orange')
    for k in ['inbox', 'tasks', 'day', 'stats', 'settings']: F[f'view-{k}.svg'] = view(k, 160)
    F['core-angle.svg'] = core('angle'); F['core-board.svg'] = core('board')
    for n, s in F.items(): open(os.path.join(out, n), 'w').write(s)
    print(len(F))
