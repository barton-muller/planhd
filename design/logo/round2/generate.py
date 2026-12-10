import os, math
INK = '#100F0F'; CREAM = '#FFFCF0'; PAPER2 = '#F2F0E5'; GOLD = '#D0A215'; PINK = '#E8A0BF'

ANIM = """
.anim .all{transform-origin:60px 100px;animation:pl-hop 2.4s cubic-bezier(.3,.7,.4,1) infinite}
@keyframes pl-hop{0%,100%{transform:none}10%{transform:scale(1.07,.9)}34%{transform:translateY(-15px) scale(.95,1.07)}60%{transform:translateY(0) scale(1.08,.9)}72%{transform:scale(.98,1.03)}86%{transform:none}}
.anim .eye{transform-box:fill-box;transform-origin:center;animation:pl-blink 4.4s infinite}
@keyframes pl-blink{0%,90%,100%{transform:scaleY(1)}94%{transform:scaleY(.08)}}
.anim .tail{transform-origin:96px 82px;animation:pl-wag 1.4s ease-in-out infinite alternate}
@keyframes pl-wag{from{transform:rotate(-6deg)}to{transform:rotate(9deg)}}
.anim .ear-l,.anim .ear-r{transform-box:fill-box;transform-origin:50% 100%;animation:pl-twitch 6s infinite}
.anim .ear-r{animation-delay:1.3s}
@keyframes pl-twitch{0%,92%,100%{transform:none}95%{transform:rotate(-9deg)}98%{transform:rotate(4deg)}}
@media (prefers-reduced-motion:reduce){.anim *{animation:none!important}}
"""
SHARP = f'stroke="{INK}" stroke-width="5" stroke-linejoin="miter" stroke-miterlimit="10" stroke-linecap="butt"'
ROUND = f'stroke="{INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"'

BODIES = {   # drawn behind the board; tops sit under it
    'wide':  'M24 44 V86 H96 V44 Z',
    'flare': 'M30 44 L19 86 H101 L90 44 Z',
    'bowl':  'M21 44 L31 86 H89 L99 44 Z',
}

def mark(animal='mouse', body='wide', hat='#8B7EC8', anim=False, with_style=True, tile=None, size=240, mono=False):
    ink = 'currentColor' if mono else INK
    fill = 'none' if mono else hat
    sharp = SHARP.replace(INK, ink); rnd = ROUND.replace(INK, ink)
    board = f'<path d="M60 15 L108 41 L60 67 L12 41 Z" fill="{fill}" {sharp}/>'
    bodyp = f'<path d="{BODIES[body]}" fill="{fill}" {sharp}/>'
    eyes = f'<circle class="eye" cx="46" cy="38" r="3.7" fill="{ink}"/><circle class="eye" cx="74" cy="38" r="3.7" fill="{ink}"/>'
    nose = f'<path d="M47 60 L73 60 L60 67 Z" fill="{ink}"/>'      # flat triangle across the front corner
    if animal == 'mouse':
        inner = '' if mono else f'<circle cx="25" cy="30" r="5.2" fill="{PINK}"/><circle cx="95" cy="30" r="5.2" fill="{PINK}"/>'
        ears = (f'<g class="ear-l"><circle cx="25" cy="30" r="12" fill="{fill}" {rnd}/>' + ('' if mono else f'<circle cx="25" cy="30" r="5.4" fill="{PINK}"/>') + '</g>'
                f'<g class="ear-r"><circle cx="95" cy="30" r="12" fill="{fill}" {rnd}/>' + ('' if mono else f'<circle cx="95" cy="30" r="5.4" fill="{PINK}"/>') + '</g>')
        gold = ink if mono else GOLD
        tail = (f'<g class="tail"><path d="M96 82 C113 83 118 95 111 103" fill="none" stroke="{ink}" stroke-width="3.4" stroke-linecap="round"/>'
                f'<path d="M108.6 102.5 L113.6 102.5 L113.6 107.5 L108.6 107.5 Z" fill="{gold}" stroke="{ink}" stroke-width="2.4" stroke-linejoin="miter"/>'
                f'<path d="M109 108 L106.5 118 M111 108 L111 119 M113 108 L115.5 118" fill="none" stroke="{gold}" stroke-width="3" stroke-linecap="round"/></g>')
    else:  # fox
        ears = (f'<path class="ear-l" d="M19 38 L21 16 L42 29 Z" fill="{fill}" {sharp}/><path class="ear-r" d="M101 38 L99 16 L78 29 Z" fill="{fill}" {sharp}/>')
        tipc = CREAM
        td = "M96 88 C118 94 122 66 102 52 C104 68 98 76 96 80 Z"
        tail = (f'<g class="tail"><clipPath id="pl-tc"><path d="{td}"/></clipPath><path d="{td}" fill="{fill}" {rnd}/>'
                + ('' if mono else f'<path d="M95 44 L124 44 L124 68 C112 66 106 62 100 58 Z" fill="{tipc}" clip-path="url(#pl-tc)"/>') + '</g>')
    g = f'<g class="all">{tail}{bodyp}{ears}{board}{eyes}{nose}</g>'
    cls = ' class="anim" style="overflow:visible"' if anim else ''
    style = f'<style>{ANIM}</style>' if (anim and with_style) else ''
    if tile:
        bg = {'light': CREAM, 'dark': '#1C1B1A', 'colour': hat}[tile]
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="{size}" height="{size}"{cls} role="img" aria-label="planhd">{style}'
                f'<rect width="120" height="120" rx="28" fill="{bg}"/><g transform="translate(9 6) scale(.84)">{g}</g></svg>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="{size}" height="{size}"{cls} role="img" aria-label="planhd">{style}{g}</svg>'

def core(kind='angle', bg='#DA702C', fg=INK, line=CREAM, size=240):
    """The identity: a flat triangle nose across the corner of an angle, two dots for eyes."""
    if kind == 'angle':       # open angle, the board's front corner
        body = (f'<path d="M16 44 L60 70 L104 44" fill="none" stroke="{line}" stroke-width="8" stroke-linejoin="miter" stroke-miterlimit="10"/>'
                f'<path d="M43 57.5 L77 57.5 L60 70 Z" fill="{fg}"/><circle cx="45" cy="38" r="6" fill="{fg}"/><circle cx="75" cy="38" r="6" fill="{fg}"/>')
    elif kind == 'diamond':   # the board alone with the face
        body = (f'<path d="M60 20 L102 45 L60 70 L18 45 Z" fill="none" stroke="{line}" stroke-width="7" stroke-linejoin="miter" stroke-miterlimit="10"/>'
                f'<path d="M46 62 L74 62 L60 70 Z" fill="{fg}"/><circle cx="47" cy="43" r="5" fill="{fg}"/><circle cx="73" cy="43" r="5" fill="{fg}"/>')
    else:                     # nose and eyes only, big
        body = (f'<path d="M34 56 L86 56 L60 76 Z" fill="{fg}"/><circle cx="42" cy="38" r="7" fill="{fg}"/><circle cx="78" cy="38" r="7" fill="{fg}"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="{size}" height="{size}" role="img" aria-label="planhd"><rect width="120" height="120" rx="28" fill="{bg}"/><g transform="translate(0 8)">{body}</g></svg>'

def view(kind, size=96, color=INK, nose=INK, paper=CREAM):
    s = f'fill="none" stroke="{color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"'
    dot = lambda x, y, r=1.9: f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color}"/>'
    def nz(x, apex, w):   # flat triangle with its point on the corner
        h = w * 0.7
        return f'<path d="M{x-w} {apex-h} L{x+w} {apex-h} L{x} {apex} Z" fill="{nose}"/>'
    if kind == 'inbox':
        g = f'<rect x="6" y="11" width="36" height="26" rx="3" {s}/><path d="M7 13 L24 28 L41 13" {s}/>{dot(17.5,17)}{dot(30.5,17)}{nz(24,28,4.6)}'
    elif kind == 'tasks':
        g = f'<path d="M7 27 L19 39 L41 10" {s}/>{dot(13.6,29.5)}{dot(23,29.5)}{nz(19,39.2,3.4)}'
    elif kind == 'day':
        g = f'<rect x="7" y="9" width="34" height="32" rx="4" {s}/><path d="M16 5 V13 M32 5 V13 M7 18 H41" {s}/><text x="21" y="35" font-family="ui-sans-serif,system-ui,sans-serif" font-weight="700" font-size="12" text-anchor="middle" fill="{color}">10</text><path d="M41 30 V41 H30 Z" fill="{nose}"/>'
    elif kind == 'stats':   # pie: the top quarter is pulled out and is the nose
        g = (f'<path d="M24 27 L12.7 15.7 A16 16 0 1 0 35.3 15.7 Z" {s}/>'
             f'<path d="M24 23.5 L12.7 12.2 A16 16 0 0 1 35.3 12.2 Z" fill="{nose}" stroke="{nose}" stroke-width="1.4" stroke-linejoin="round"/>'
             f'{dot(17,29,2.1)}{dot(31,29,2.1)}')
    else:                   # settings: eyes ride the top two lines, nose sits on the bottom line
        g = (f'<path d="M6 13 H42 M6 24 H42 M6 35 H42" {s}/>'
             f'<circle cx="16" cy="13" r="4.4" fill="{color}"/><circle cx="32" cy="24" r="4.4" fill="{color}"/>'
             f'<path d="M17 29.5 L31 29.5 L24 38.5 Z" fill="{nose}"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="{size}" height="{size}" role="img" aria-label="{kind}">{g}</svg>'

if __name__ == '__main__':
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'files')
    os.makedirs(out, exist_ok=True)
    F = {}
    for b in BODIES:
        F[f'mouse-{b}.svg'] = mark('mouse', b, '#8B7EC8')
        F[f'fox-{b}.svg'] = mark('fox', b, '#DA702C')
    F['mouse-animated.svg'] = mark('mouse', 'wide', '#8B7EC8', anim=True)
    F['fox-animated.svg'] = mark('fox', 'wide', '#DA702C', anim=True)
    F['mouse-mono.svg'] = mark('mouse', 'wide', mono=True)
    F['app-icon-mouse-colour.svg'] = mark('mouse', 'wide', '#8B7EC8', tile='light')
    F['app-icon-mouse-dark.svg'] = mark('mouse', 'wide', '#8B7EC8', tile='dark')
    F['core-angle.svg'] = core('angle'); F['core-diamond.svg'] = core('diamond'); F['core-face.svg'] = core('face', line=INK)
    for k in ['inbox', 'tasks', 'day', 'stats', 'settings']:
        F[f'view-{k}.svg'] = view(k)
    for n, c in F.items():
        open(os.path.join(out, n), 'w').write(c)
    print(len(F), 'files')
