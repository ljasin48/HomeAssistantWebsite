import pymupdf

SRC = '/cursor/stores/bot/floorplans/columbia_2019.pdf'
# Brochure PDF used to trace the walls. Override with COLUMBIA_PDF if needed.
import os
SRC = os.environ.get('COLUMBIA_PDF', SRC)

def _items_to_d(items, tf):
    d = []
    def P(p):
        x, y = tf(p.x, p.y)
        return f"{x:.2f} {y:.2f}"
    cur = None
    for it in items:
        if it[0] == 'l':
            if cur is None or abs(cur.x-it[1].x) > 1e-3 or abs(cur.y-it[1].y) > 1e-3:
                d.append('M ' + P(it[1]))
            d.append('L ' + P(it[2]))
            cur = it[2]
        elif it[0] == 'c':
            if cur is None or abs(cur.x-it[1].x) > 1e-3 or abs(cur.y-it[1].y) > 1e-3:
                d.append('M ' + P(it[1]))
            d.append('C ' + P(it[2]) + ' ' + P(it[3]) + ' ' + P(it[4]))
            cur = it[4]
        elif it[0] == 're':
            r = it[1]
            pts = [(r.x0, r.y0), (r.x1, r.y0), (r.x1, r.y1), (r.x0, r.y1)]
            q = [tf(*p) for p in pts]
            d.append('M ' + ' L '.join(f"{x:.2f} {y:.2f}" for x, y in q) + ' Z')
            cur = None
        elif it[0] == 'qu':
            q = it[1]
            pts = [q.ul, q.ur, q.lr, q.ll]
            d.append('M ' + ' L '.join(P(p) for p in pts) + ' Z')
            cur = None
    return ' '.join(d)

def collect(page_index, keep):
    doc = pymupdf.open(SRC)
    p = doc[page_index]
    out = []
    for x in p.get_drawings():
        r = x['rect']
        if keep(r):
            out.append(x)
    return out

def drawings_to_svg(drawings, tf, stroke, fill, sw_scale=1.0, min_sw=0.0, cls=''):
    parts = []
    for x in drawings:
        d = _items_to_d(x['items'], tf)
        if not d:
            continue
        attrs = [f'd="{d}"']
        if x['fill'] is not None:
            attrs.append(f'fill="{fill}"')
            if x.get('even_odd'):
                attrs.append('fill-rule="evenodd"')
        else:
            attrs.append('fill="none"')
        if x['color'] is not None:
            w = max((x['width'] or 0.3) * sw_scale, min_sw)
            attrs.append(f'stroke="{stroke}" stroke-width="{w:.2f}" stroke-linecap="round" stroke-linejoin="round"')
        else:
            attrs.append('stroke="none"')
        if cls:
            attrs.append(f'class="{cls}"')
        parts.append('<path ' + ' '.join(attrs) + '/>')
    return '\n'.join(parts)
