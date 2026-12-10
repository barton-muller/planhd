import os, json
INK = '#100F0F'
CREAM = '#FFFCF0'
PAPER2 = '#F2F0E5'

ANIM = """
.anim .all{transform-origin:60px 104px;animation:pl-hop 2.4s cubic-bezier(.3,.7,.4,1) infinite}
@keyframes pl-hop{0%,100%{transform:none}10%{transform:scale(1.07,.9)}34%{transform:translateY(-15px) scale(.95,1.07)}60%{transform:translateY(0) scale(1.08,.9)}72%{transform:scale(.98,1.03)}86%{transform:none}}
.anim .eye{transform-box:fill-box;transform-origin:center;animation:pl-blink 4.4s infinite}
@keyframes pl-blink{0%,90%,100%{transform:scaleY(1)}94%{transform:scaleY(.08)}}
.anim .tail{transform-origin:88px 90px;animation:pl-wag 1.2s ease-in-out infinite alternate}
@keyframes pl-wag{from{transform:rotate(-5deg)}to{transform:rotate(8deg)}}
.anim .ear-l,.anim .ear-r{transform-box:fill-box;transform-origin:50% 100%;animation:pl-twitch 6s infinite}
.anim .ear-r{animation-delay:1.3s}
@keyframes pl-twitch{0%,92%,100%{transform:none}95%{transform:rotate(-9deg)}98%{transform:rotate(4deg)}}
@media (prefers-reduced-motion:reduce){.anim *{animation:none!important}}
"""
BASE = ".ink{stroke:%s;stroke-width:5;stroke-linecap:round;stroke-linejoin:round}" % INK

def mark(animal='fox', fill='line', accent='#DA702C', accent2='#BC5215', anim=False, tile=None, size=240, mono=False, with_style=True):
    """The planhd mascot: a mortarboard that is also a face. Eyes on the board, a triangle nose on its front corner,
    the cap's body below, and a tail that comes out of the base."""
    if mono:
        board_f = body_f = ear_f = tail_f = 'none'; tip = 'none'
    elif fill == 'line':
        board_f, body_f, ear_f, tail_f, tip = PAPER2, CREAM, PAPER2, PAPER2, CREAM
    else:
        board_f, body_f, ear_f, tail_f, tip = accent, CREAM, accent2, accent, CREAM
    ink = 'currentColor' if mono else INK
    st = f'stroke="{ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"'
    ears = {
        'fox': (f'<path class="ear-l" d="M19 37 L21 17 L41 29 Z" fill="{ear_f}" {st}/>', f'<path class="ear-r" d="M101 37 L99 17 L79 29 Z" fill="{ear_f}" {st}/>'),
        'pup': (f'<path class="ear-l" d="M17 40 Q4 50 9 66 Q24 66 32 48 Z" fill="{ear_f}" {st}/>', f'<path class="ear-r" d="M103 40 Q116 50 111 66 Q96 66 88 48 Z" fill="{ear_f}" {st}/>'),
        'cat': (f'<path class="ear-l" d="M30 29 L33 10 L52 22 Z" fill="{ear_f}" {st}/>', f'<path class="ear-r" d="M90 29 L87 10 L68 22 Z" fill="{ear_f}" {st}/>'),
        'bear': (f'<circle class="ear-l" cx="25" cy="29" r="10" fill="{ear_f}" {st}/>', f'<circle class="ear-r" cx="95" cy="29" r="10" fill="{ear_f}" {st}/>'),
    }[animal]
    extra = ''
    if animal == 'cat':
        extra = f'<path d="M38 60 L21 56 M38 66 L21 69 M82 60 L99 56 M82 66 L99 69" fill="none" stroke="{ink}" stroke-width="3" stroke-linecap="round"/>'
    tail_d = "M86 95 C113 101 118 70 99 55 C101 70 93 78 86 82 Z"
    tail = (f'<g class="tail"><clipPath id="pl-tailclip"><path d="{tail_d}"/></clipPath>'
            f'<path d="{tail_d}" fill="{tail_f}" {st}/>'
            + ('' if mono else f'<path d="M92 46 L116 46 L116 70 C108 68 101 64 96 62 Z" fill="{tip}" clip-path="url(#pl-tailclip)"/>')
            + '</g>')
    tail_tip = ''
    body = f'<path d="M32 52 V84 Q32 101 60 101 Q88 101 88 84 V52 Z" fill="{body_f}" {st}/>'
    board = f'<path d="M60 15 L108 41 L60 67 L12 41 Z" fill="{board_f}" {st}/>'
    eyes = f'<circle class="eye" cx="46" cy="38" r="3.6" fill="{ink}"/><circle class="eye" cx="74" cy="38" r="3.6" fill="{ink}"/>'
    nose = f'<path d="M51 58 L69 58 L60 70 Z" fill="{ink}" stroke="{ink}" stroke-width="3" stroke-linejoin="round"/>'
    inner = f'<g class="all">{tail}{tail_tip}{body}{ears[0]}{ears[1]}{board}{eyes}{nose}{extra}</g>'
    cls = ' class="anim" style="overflow:visible"' if anim else ''
    style = f'<style>{BASE}{ANIM}</style>' if (anim and with_style) else ''
    if tile:
        bg = {'light': CREAM, 'dark': '#1C1B1A', 'colour': accent}[tile]
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="{size}" height="{size}"{cls} role="img" aria-label="planhd">{style}'
                f'<rect width="120" height="120" rx="28" fill="{bg}"/><g transform="translate(15 17) scale(.75)">{inner}</g></svg>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="{size}" height="{size}"{cls} role="img" aria-label="planhd">{style}{inner}</svg>'

def view(kind, size=96, color=INK, nose=INK):
    """Tab icons in the same language: a stroke icon with two dot eyes and a triangle nose."""
    s = f'fill="none" stroke="{color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"'
    dot = lambda x, y: f'<circle cx="{x}" cy="{y}" r="1.9" fill="{color}"/>'
    tri = lambda x, y, w=4.2: f'<path d="M{x-w} {y} L{x+w} {y} L{x} {y+w*1.15} Z" fill="{nose}" stroke="{nose}" stroke-width="1.6" stroke-linejoin="round"/>'
    g = {
        'inbox': f'<rect x="6" y="11" width="36" height="26" rx="4" {s}/><path d="M7 13 L24 27 L41 13" {s}/>{dot(18,16)}{dot(30,16)}{tri(24,21,3.6)}',
        'tasks': f'<path d="M7 27 L19 39 L41 10" {s}/>{dot(14,28)}{dot(22,28)}{tri(18,33,3.2)}',
        'day': f'<rect x="7" y="9" width="34" height="32" rx="5" {s}/><path d="M16 5 V13 M32 5 V13 M7 18 H41" {s}/><text x="21" y="35" font-family="ui-sans-serif,system-ui,sans-serif" font-weight="700" font-size="12" text-anchor="middle" fill="{color}">10</text><path d="M41 31 V38 Q41 41 38 41 H31 Z" fill="{nose}" stroke="{nose}" stroke-width="1.6" stroke-linejoin="round"/>',
        'stats': f'<path d="M6 41 H42" {s}/><rect x="8" y="26" width="9" height="15" rx="2" {s}/><rect x="19" y="8" width="11" height="33" rx="2.5" {s}/><rect x="32" y="19" width="9" height="22" rx="2" {s}/>{dot(22.4,15)}{dot(26.6,15)}{tri(24.5,19.5,2.6)}',
        'settings': f'<path d="M6 14 H42 M6 24 H42 M6 34 H42" {s}/><circle cx="16" cy="14" r="4.8" fill="{CREAM}" stroke="{color}" stroke-width="3.2"/><circle cx="20" cy="34" r="4.8" fill="{CREAM}" stroke="{color}" stroke-width="3.2"/><path d="M26 19.5 L38 19.5 L32 29.5 Z" fill="{nose}" stroke="{nose}" stroke-width="2.4" stroke-linejoin="round"/>',
    }[kind]
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="{size}" height="{size}" role="img" aria-label="{kind}">{g}</svg>'

if __name__ == '__main__':
    out = 'files'
    os.makedirs(out, exist_ok=True)
    files = {
        'mark-fox-line.svg': mark('fox', 'line'),
        'mark-fox-colour.svg': mark('fox', 'colour'),
        'mark-fox-animated.svg': mark('fox', 'colour', anim=True),
        'mark-pup-colour.svg': mark('pup', 'colour', '#4385BE', '#205EA6'),
        'mark-cat-colour.svg': mark('cat', 'colour', '#8B7EC8', '#5E409D'),
        'mark-bear-colour.svg': mark('bear', 'colour', '#879A39', '#66800B'),
        'mark-mono.svg': mark('fox', 'line', mono=True),
        'app-icon-light.svg': mark('fox', 'colour', tile='light'),
        'app-icon-dark.svg': mark('fox', 'colour', tile='dark'),
        'app-icon-colour.svg': mark('fox', 'line', tile='colour', accent='#DA702C'),
    }
    for k in ['inbox', 'tasks', 'day', 'stats', 'settings']:
        files[f'view-{k}.svg'] = view(k)
    for n, c in files.items():
        open(f'{out}/{n}', 'w').write(c)
    print(len(files), 'files')
