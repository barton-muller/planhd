import os, sys
sys.path.insert(0, '/tmp/claude-0/s/953980562678/scratchpad/logo3')
from gen3 import mix, HUES, CREAM, ANIM

HUES.update({'clay': '#C0764C', 'rust': '#A9623F', 'sand': '#D69A62'})   # fox: calmer than Flexoki orange
# board: a diamond about 1.5 : 1, as in the sketch
BL, BT, BR, BB = (12, 48), (60, 16), (108, 48), (60, 80)
SLOPE = 32 / 48
BODY = {'a': (30, 90, 9), 'b': (33, 90, 9), 'c': (36, 90, 9)}   # half width, bottom of the sides, curve depth (b = between cap and wide)

def mark(animal='mouse', style='outline', hue='blue', body='b', anim=False, with_style=True, tile=None, size=240, feat=None, gap=None):
    c = HUES.get(hue, hue)
    if style == 'outline':
        fill = mix(c, CREAM, .82); feat = feat or c
        sw = f'stroke="{c}" stroke-width="5" stroke-linejoin="miter" stroke-miterlimit="10"'
        rsw = f'stroke="{c}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"'
    else:
        fill = c; feat = feat or mix(c, '#100F0F', .55)
        sw = 'stroke="none"'; rsw = 'stroke="none"'
    w, yb, ry = BODY[body]
    gapc = gap or ({'light': CREAM, 'dark': '#1C1B1A'}.get(tile, tile) if tile else CREAM)
    x1, x2 = 60 - w, 60 + w
    if style == 'outline':
        bodyp = f'<path d="M{x1} 56 V{yb} A{w} {ry} 0 0 0 {x2} {yb} V56 Z" fill="{fill}" {sw}/>'
    else:
        yb2 = yb + 6; g = 6
        yl = BL[1] + (x1 - BL[0]) * SLOPE + g
        bodyp = f'<path d="M{x1} {yl:.1f} L60 {BB[1]+g} L{x2} {yl:.1f} V{yb2} A{w} {ry} 0 0 1 {x1} {yb2} Z" fill="{fill}"/>'
    bd = f"M{BT[0]} {BT[1]} L{BR[0]} {BR[1]} L60 {BB[1]} L{BL[0]} {BL[1]} Z"
    board = (f'<path d="{bd}" fill="{fill}" {sw}/>' if style == 'outline'
             else f'<path d="{bd}" fill="{fill}" stroke="{gapc}" stroke-width="9" stroke-linejoin="miter" paint-order="stroke"/>')
    eyes = f'<circle class="eye" cx="46" cy="46" r="4" fill="{feat}"/><circle class="eye" cx="74" cy="46" r="4" fill="{feat}"/>'
    # a bigger, symmetric nose across the front corner
    nose = f'<path d="M46.5 71 L73.5 71 L60 {BB[1]} Z" fill="{feat}"/>'
    yt = yb + (6 if style == 'solid' else 0)
    if animal == 'mouse':
        inner = (lambda x: '') if style == 'outline' else (lambda x: f'<circle cx="{x}" cy="27" r="6.2" fill="{mix(c, CREAM, .6)}"/>')
        ears = (f'<g class="ear-l"><circle cx="30" cy="27" r="11.5" fill="{fill}" {rsw}/>{inner(30)}</g><g class="ear-r"><circle cx="90" cy="27" r="11.5" fill="{fill}" {rsw}/>{inner(90)}</g>')
        tail = (f'<g class="tail"><path d="M{x2-1} {yt-5} C108 {yt-4} 112 {yt+4} 106 {yt+11}" fill="none" stroke="{c}" stroke-width="3.4" stroke-linecap="round"/>'
                f'<circle cx="106" cy="{yt+12}" r="3.4" fill="{c}"/><path d="M103 {yt+14} L109 {yt+14} L112 {yt+22} Q106 {yt+24} 100 {yt+22} Z" fill="{c}"/></g>')
    else:
        ears = (f'<path class="ear-l" d="M17 45 L22 14 L48 26 Z" fill="{fill}" {sw}/><path class="ear-r" d="M103 45 L98 14 L72 26 Z" fill="{fill}" {sw}/>')
        tail = f'<g class="tail"><path d="M{x2-1} {yt-18} C109 {yt-28} 120 {yt-10} 113 {yt+2} C107 {yt+8} 100 {yt+2} {x2-1} {yt-6} Z" fill="{fill}" {rsw}/></g>'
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
                f'<path d="M40 62 L80 62 L60 76 Z" fill="{fg}"/><circle cx="44" cy="36" r="6" fill="{fg}"/><circle cx="76" cy="36" r="6" fill="{fg}"/>')
    else:
        body = (f'<path d="M60 16 L106 46 L60 76 L14 46 Z" fill="none" stroke="{line}" stroke-width="7" stroke-linejoin="miter" stroke-miterlimit="10"/>'
                f'<path d="M42 63 L78 63 L60 77 Z" fill="{fg}"/><circle cx="46" cy="44" r="5" fill="{fg}"/><circle cx="74" cy="44" r="5" fill="{fg}"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="{size}" height="{size}" role="img" aria-label="planhd"><rect width="120" height="120" rx="28" fill="{bg}"/><g transform="translate(0 6)">{body}</g></svg>'

def view(kind, size=96, color='#205EA6'):
    """Tab icons; eyes keep clear of the lines. Everything is left-right symmetric except tick, calendar and settings. Eyes are round dots."""
    s = f'fill="none" stroke="{color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"'
    dot = lambda x, y, r=2.1: f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color}"/>'
    if kind == 'inbox':
        g = f'<rect x="5" y="9" width="38" height="29" rx="3" {s}/><path d="M6 11 L24 27 L42 11" {s}/>{dot(17.5,15)}{dot(30.5,15)}<path d="M18.5 21.8 L29.5 21.8 L24 28.5 Z" fill="{color}"/>'
    elif kind == 'tasks':
        g = f'<path d="M6.4 25.6 L18 38 L42.5 11.7" {s}/>{dot(14.2,26.2)}{dot(21.8,26.2)}<path d="M13.6 33 L22.4 33 L18 39.8 Z" fill="{color}"/>'
    elif kind == 'day':
        g = (f'<rect x="7" y="9" width="34" height="32" rx="4" {s}/><path d="M16 5 V13 M32 5 V13 M7 18 H41" {s}/>'
             f'<text x="17" y="35" font-family="ui-sans-serif,system-ui,sans-serif" font-weight="700" font-size="11" text-anchor="middle" fill="{color}">10</text>'
             f'{dot(29.5,25.5)}{dot(36,25.5)}<path d="M41 31 V41 H31 Z" fill="{color}"/>')
    elif kind == 'stats':   # Pac-Man facing up: the face sits in his open mouth, two eyes and a nose on the point of the mouth
        g = (f'<path d="M24 27 L12.7 15.7 A16 16 0 1 0 35.3 15.7 Z" {s}/>'
             f'{dot(19,13.8,2.2)}{dot(29,13.8,2.2)}<path d="M19.4 22 L28.6 22 L24 27 Z" fill="{color}"/>')
    else:
        g = (f'<path d="M5 12 H43 M5 23 H43 M5 34 H43" {s}/><circle cx="31" cy="12" r="4.6" fill="{color}"/><circle cx="16" cy="23" r="4.6" fill="{color}"/>'
             f'<path d="M16 28.5 L32 28.5 L24 40.5 Z" fill="{color}"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="{size}" height="{size}" role="img" aria-label="{kind}">{g}</svg>'

def maskable(hue='blue', size=512):
    # full-bleed square with the mark inside the safe zone, for Android adaptive icons
    c = HUES.get(hue, hue)
    g = mark('mouse', 'solid', CREAM, 'b', feat=c, gap=c, size=120)
    inner = g[g.index('<g class="all">'): g.rindex('</svg>')]
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="{size}" height="{size}"><rect width="120" height="120" fill="{c}"/><g transform="translate(21 19) scale(.65)">{inner}</g></svg>'

if __name__ == '__main__':
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'files'); os.makedirs(out, exist_ok=True)
    blue = HUES['blue']; orange = HUES['orange']
    F = {
      'mouse-paper.svg': mark('mouse', 'outline', 'blue', 'b'),
      'mouse-colour.svg': mark('mouse', 'solid', CREAM, 'b', feat=blue, gap=blue, tile=blue),
      'mouse-animated.svg': mark('mouse', 'outline', 'blue', 'b', anim=True),
      'fox-paper.svg': mark('fox', 'solid', 'orange', 'b'),
      'fox-colour.svg': mark('fox', 'solid', CREAM, 'b', feat=orange, gap=orange, tile=orange),
      'fox-animated.svg': mark('fox', 'solid', 'orange', 'b', anim=True),
      'icon-maskable.svg': maskable('blue'),
    }
    for k in ['inbox', 'tasks', 'day', 'stats', 'settings']: F[f'view-{k}.svg'] = view(k, 96)
    for n, s in F.items(): open(os.path.join(out, n), 'w').write(s)
    print(len(F))
