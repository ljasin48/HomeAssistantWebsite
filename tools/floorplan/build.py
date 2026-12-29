from geom import collect, drawings_to_svg

def cx(r): return (r.x0 + r.x1) / 2
def cy(r): return (r.y0 + r.y1) / 2

S = 3.0  # px per PDF pt

CYAN = '#22d3ee'
AMBER = '#f5a623'
GREEN = '#34d399'
SLATE = '#8fb8c9'
DIM = '#5f8a9c'

FONT = "Rajdhani, 'Barlow', 'Inter', sans-serif"
FONT2 = "Inter, 'Noto Sans', sans-serif"

# ---------- geometry filters ----------
def main_keep(r):
    x, y = cx(r), cy(r)
    if y > 650 or y < 160: return False
    if x < 166: return False
    if x > 458: return False
    if y < 262: return False
    return True

def study_keep(r):
    x, y = cx(r), cy(r)
    return 58 < x < 158 and 448 < y < 550

def up_keep(r):
    x, y = cx(r), cy(r)
    return x > 222 and 250 < y < 560

def bs_keep(r):
    x, y = cx(r), cy(r)
    return x < 390 and 246 < y < 540

class Frame:
    """Maps brochure PDF coords to canvas px, mirrored left-right."""
    def __init__(self, ax, x_left_src, y_top_src, ox, oy):
        self.ax = ax  # x_left + x_right of the mirrored span
        self.ox = ox
        self.oy = oy
        self.x_left_src = x_left_src
        self.y_top_src = y_top_src
    def __call__(self, x, y):
        # mirrored source x
        mx = self.ax - x
        return (self.ox + (mx - (self.ax - self.x_left_src)) * S + 0, self.oy + (y - self.y_top_src) * S)
    def pt(self, x, y):
        return self(x, y)

def esc(s):
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')

# ---------- glyphs (drawn in 24x24 box centered at 0,0 via translate) ----------
def glyph(kind, color):
    c = color
    if kind == 'bulb':
        return f'<path d="M0 -7.5 C-4.2 -7.5 -6.6 -4.4 -6.6 -1.2 C-6.6 1.4 -5 3 -3.6 4.4 L-3.6 6 L3.6 6 L3.6 4.4 C5 3 6.6 1.4 6.6 -1.2 C6.6 -4.4 4.2 -7.5 0 -7.5 Z" fill="none" stroke="{c}" stroke-width="1.7"/><path d="M-2.6 8 L2.6 8 M-1.8 10 L1.8 10" stroke="{c}" stroke-width="1.6" stroke-linecap="round"/><path d="M-1.6 -1.5 L0 1.2 L1.6 -1.5" fill="none" stroke="{c}" stroke-width="1.3"/>'
    if kind == 'pendant':
        return f'<path d="M0 -9 L0 -3" stroke="{c}" stroke-width="1.6"/><path d="M-6.5 4 L-3.2 -3 L3.2 -3 L6.5 4 Z" fill="none" stroke="{c}" stroke-width="1.7" stroke-linejoin="round"/><path d="M-2.5 6.5 Q0 9.5 2.5 6.5" fill="none" stroke="{c}" stroke-width="1.5"/>'
    if kind == 'cabinet':
        return f'<rect x="-8" y="-5" width="16" height="4" rx="1" fill="none" stroke="{c}" stroke-width="1.6"/><path d="M-5.5 2 L-6.5 6 M-2 2 L-2.3 6.5 M2 2 L2.3 6.5 M5.5 2 L6.5 6" stroke="{c}" stroke-width="1.4" stroke-linecap="round"/>'
    if kind == 'switch':
        return f'<rect x="-5.5" y="-8" width="11" height="16" rx="2" fill="none" stroke="{c}" stroke-width="1.7"/><rect x="-2.2" y="-5" width="4.4" height="6" rx="1" fill="{c}"/>'
    if kind == 'motion':
        return f'<rect x="-7.5" y="-8" width="9" height="16" rx="2" fill="none" stroke="{c}" stroke-width="1.6"/><rect x="-5.2" y="-5.2" width="4.4" height="5" rx="1" fill="{c}"/><path d="M4 -4.5 Q7 -1 4 2.5 M6.5 -7 Q11 -1 6.5 5" fill="none" stroke="{c}" stroke-width="1.4" stroke-linecap="round"/>'
    if kind == 'tree':
        return f'<path d="M0 -9 L4.5 -3 L2.4 -3 L6 -2.2 L3.2 2.2 L7 2.2 L8 5.5 L-8 5.5 L-7 2.2 L-3.2 2.2 L-6 -2.2 L-2.4 -3 L-4.5 -3 Z" fill="none" stroke="{c}" stroke-width="1.5" stroke-linejoin="round"/><path d="M-1.5 5.5 L-1.5 9 L1.5 9 L1.5 5.5" fill="none" stroke="{c}" stroke-width="1.5"/><circle cx="-2.5" cy="0" r="0.9" fill="{c}"/><circle cx="2.8" cy="3.4" r="0.9" fill="{c}"/>'
    if kind == 'tv':
        return f'<rect x="-8.5" y="-6.5" width="17" height="11" rx="1.2" fill="none" stroke="{c}" stroke-width="1.7"/><path d="M-3.5 7.5 L3.5 7.5 M0 4.5 L0 7.5" stroke="{c}" stroke-width="1.6" stroke-linecap="round"/>'
    if kind == 'receiver':
        return f'<rect x="-9" y="-5" width="18" height="10" rx="1.2" fill="none" stroke="{c}" stroke-width="1.6"/><circle cx="5.5" cy="0" r="2.4" fill="none" stroke="{c}" stroke-width="1.4"/><path d="M-6.5 -1.8 L0.5 -1.8 M-6.5 1.6 L-1 1.6" stroke="{c}" stroke-width="1.3" stroke-linecap="round"/>'
    if kind == 'thermo':
        return f'<circle cx="0" cy="0" r="8" fill="none" stroke="{c}" stroke-width="1.7"/><path d="M-4.5 2.5 A5 5 0 1 1 4.5 2.5" fill="none" stroke="{c}" stroke-width="1.4"/><path d="M0 0 L3 -3" stroke="{c}" stroke-width="1.5" stroke-linecap="round"/><circle cx="0" cy="0" r="1.1" fill="{c}"/>'
    if kind == 'fan':
        return f'<circle cx="0" cy="0" r="2" fill="{c}"/><path d="M0 -2 C-1 -5 -4.5 -8 -1.5 -9.2 C1.5 -10 2.2 -5.5 0.8 -2.4 Z" fill="{c}" opacity="0.9"/><path d="M1.8 1 C4.6 2.4 9 2.2 8.6 5.2 C8.2 8 3.8 6.2 1.4 3.4 Z" fill="{c}" opacity="0.9"/><path d="M-1.8 1 C-3.6 3.6 -8.4 5.6 -7.2 8.2 C-6 10.6 -2.6 6.6 -0.6 3.6 Z" fill="{c}" opacity="0.9"/>'
    if kind == 'lamp':
        return f'<path d="M-5.5 -1.5 L-3.2 -8 L3.2 -8 L5.5 -1.5 Z" fill="none" stroke="{c}" stroke-width="1.6" stroke-linejoin="round"/><path d="M0 -1.5 L0 6.5 M-4 7.5 L4 7.5" stroke="{c}" stroke-width="1.6" stroke-linecap="round"/>'
    if kind == 'plug':
        return f'<path d="M-3 -9 L-3 -4.5 M3 -9 L3 -4.5" stroke="{c}" stroke-width="1.7" stroke-linecap="round"/><path d="M-6 -4.5 L6 -4.5 L6 -1 A6 6 0 0 1 -6 -1 Z" fill="none" stroke="{c}" stroke-width="1.6"/><path d="M0 5 L0 9.5" stroke="{c}" stroke-width="1.7" stroke-linecap="round"/>'
    if kind == 'fire':
        return f'<path d="M0 -9 C1 -5.5 5.5 -4.5 5.5 0.5 C5.5 4.8 3 8 0 8 C-3 8 -5.5 4.8 -5.5 0.5 C-5.5 -2 -4 -3.5 -3.2 -5.5 C-2.4 -3.6 -1.2 -3.2 -0.8 -4.6 C-0.5 -6 -0.4 -7.5 0 -9 Z" fill="none" stroke="{c}" stroke-width="1.6" stroke-linejoin="round"/><path d="M0 -1 C1.6 0.6 2.4 2 2.4 3.6 C2.4 5.4 1.3 6.4 0 6.4 C-1.3 6.4 -2.4 5.4 -2.4 3.6 C-2.4 2.2 -1.2 1 0 -1 Z" fill="{c}" opacity="0.85"/>'
    if kind == 'lights':
        return f'<path d="M-9 -5 Q-4.5 1 0 -4 Q4.5 1 9 -5" fill="none" stroke="{c}" stroke-width="1.5"/><circle cx="-6.6" cy="-0.6" r="1.5" fill="{c}"/><circle cx="-2.2" cy="-1.4" r="1.5" fill="{c}"/><circle cx="2.2" cy="-1.4" r="1.5" fill="{c}"/><circle cx="6.6" cy="-0.6" r="1.5" fill="{c}"/><path d="M-6.6 2.4 L-6.6 4 M-2.2 1.6 L-2.2 3.2 M2.2 1.6 L2.2 3.2 M6.6 2.4 L6.6 4" stroke="{c}" stroke-width="1.2"/>'
    if kind == 'charger':
        return f'<rect x="-5" y="-8.5" width="10" height="13" rx="2" fill="none" stroke="{c}" stroke-width="1.6"/><path d="M1 -6.5 L-2.2 -1 L0.2 -1 L-1 2.8 L2.6 -2.4 L0.2 -2.4 Z" fill="{c}"/><path d="M0 4.5 Q0 8 4 8.5" fill="none" stroke="{c}" stroke-width="1.5"/>'
    if kind == 'strip':
        return f'<rect x="-9" y="-3.5" width="18" height="7" rx="1.6" fill="none" stroke="{c}" stroke-width="1.6"/><circle cx="-5" cy="0" r="1.3" fill="{c}"/><circle cx="0" cy="0" r="1.3" fill="{c}"/><circle cx="5" cy="0" r="1.3" fill="{c}"/>'
    if kind == 'solar':
        return f'<circle cx="0" cy="-1" r="3.4" fill="none" stroke="{c}" stroke-width="1.5"/><path d="M0 -8 L0 -6.2 M0 4.2 L0 5.6 M-7 -1 L-5.2 -1 M5.2 -1 L7 -1 M-5 -6 L-3.8 -4.8 M5 -6 L3.8 -4.8" stroke="{c}" stroke-width="1.4" stroke-linecap="round"/><path d="M-7 8 L7 8" stroke="{c}" stroke-width="1.4"/>'
    return ''

def marker(fr, sx, sy, kind, color, lines, entities, label_pos='right', gap=None, name=None):
    """lines: list of label lines. entities: list of entity ids."""
    x, y = fr(sx, sy)
    R = 15
    ent = ' '.join(entities)
    out = [f'<g class="device" data-entity="{esc(ent)}"' + (f' data-entities="{esc(ent)}"' if len(entities) > 1 else '') + f' transform="translate({x:.1f} {y:.1f})">']
    out.append(f'<circle r="{R+5}" fill="{color}" opacity="0.10"/>')
    out.append(f'<circle r="{R}" fill="#0b1219" stroke="{color}" stroke-width="2"/>')
    out.append(f'<g transform="scale(1.05)">{glyph(kind, color)}</g>')
    # label
    fs = 15
    lh = 17
    n = len(lines)
    if label_pos == 'right':
        tx = R + 8; anchor = 'start'
        ty0 = -(n - 1) * lh / 2 + 5
        for i, ln in enumerate(lines):
            out.append(f'<text x="{tx}" y="{ty0 + i*lh:.1f}" text-anchor="{anchor}" class="dl">{esc(ln)}</text>')
    elif label_pos == 'left':
        tx = -(R + 8); anchor = 'end'
        ty0 = -(n - 1) * lh / 2 + 5
        for i, ln in enumerate(lines):
            out.append(f'<text x="{tx}" y="{ty0 + i*lh:.1f}" text-anchor="{anchor}" class="dl">{esc(ln)}</text>')
    elif label_pos == 'below':
        ty0 = R + 18
        for i, ln in enumerate(lines):
            out.append(f'<text x="0" y="{ty0 + i*lh:.1f}" text-anchor="middle" class="dl">{esc(ln)}</text>')
    elif label_pos == 'above':
        ty0 = -(R + 10) - (n - 1) * lh
        for i, ln in enumerate(lines):
            out.append(f'<text x="0" y="{ty0 + i*lh:.1f}" text-anchor="middle" class="dl">{esc(ln)}</text>')
    out.append('</g>')
    return '\n'.join(out)

def room_label(fr, sx, sy, name, dims=None, sub=None, anchor='middle', size=19):
    # Step 2 maps use a single room name. Subtitles and dimensions are ignored.
    x, y = fr(sx, sy)
    return f'<text x="{x:.1f}" y="{y:.1f}" text-anchor="{anchor}" class="rn" style="font-size:{size}px">{esc(name)}</text>'

def small_label(fr, sx, sy, text, anchor='middle', cls='rs'):
    x, y = fr(sx, sy)
    return f'<text x="{x:.1f}" y="{y:.1f}" text-anchor="{anchor}" class="{cls}">{esc(text)}</text>'

def poly(fr, pts, fill, opacity, stroke=None, dash=None, sw=1.5):
    q = [fr(x, y) for x, y in pts]
    d = 'M ' + ' L '.join(f'{x:.1f} {y:.1f}' for x, y in q) + ' Z'
    s = f'<path d="{d}" fill="{fill}" fill-opacity="{opacity}"' 
    if stroke:
        s += f' stroke="{stroke}" stroke-width="{sw}"'
        if dash:
            s += f' stroke-dasharray="{dash}"'
    else:
        s += ' stroke="none"'
    return s + '/>'

def defs():
    return f'''<defs>
<filter id="glow" x="-5%" y="-5%" width="110%" height="110%">
  <feGaussianBlur stdDeviation="2.2" result="b"/>
  <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter>
<pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
  <path d="M32 0 H0 V32" fill="none" stroke="#22d3ee" stroke-opacity="0.055" stroke-width="1"/>
</pattern>
<pattern id="gridbig" width="160" height="160" patternUnits="userSpaceOnUse">
  <path d="M160 0 H0 V160" fill="none" stroke="#22d3ee" stroke-opacity="0.07" stroke-width="1"/>
</pattern>
<radialGradient id="bg" cx="50%" cy="42%" r="75%">
  <stop offset="0" stop-color="#0b1219"/>
  <stop offset="1" stop-color="#060b10"/>
</radialGradient>
<style>
  .rn {{ font-family: {FONT}; font-weight: 600; letter-spacing: 3.2px; fill: #9fd3e3; }}
  .rs {{ font-family: {FONT}; font-weight: 500; letter-spacing: 2px; fill: {SLATE}; font-size: 13px; }}
  .rd {{ font-family: {FONT2}; font-weight: 400; letter-spacing: 0.6px; fill: {DIM}; font-size: 12.5px; }}
  .dl {{ font-family: {FONT2}; font-weight: 500; fill: #d7e6ee; font-size: 14px; paint-order: stroke; stroke: #060b10; stroke-width: 4px; stroke-linejoin: round; }}
  .tt {{ font-family: {FONT}; font-weight: 600; letter-spacing: 6px; fill: #67e8f9; }}
  .ts {{ font-family: {FONT}; font-weight: 500; letter-spacing: 3px; fill: {SLATE}; }}
</style>
</defs>'''

def background(W, H):
    return (f'<rect width="{W}" height="{H}" fill="url(#bg)"/>'
            f'<rect width="{W}" height="{H}" fill="url(#grid)"/>'
            f'<rect width="{W}" height="{H}" fill="url(#gridbig)"/>')

def header(W, title, subtitle):
    return (f'<g><rect x="48" y="40" width="6" height="46" fill="{CYAN}"/>'
            f'<text x="70" y="66" class="tt" style="font-size:32px">{esc(title)}</text>'
            f'<text x="72" y="90" class="ts" style="font-size:15px">{esc(subtitle)}</text></g>')

def compass(cx_, cy_):
    # front is at the bottom of the drawing
    return f'''<g transform="translate({cx_} {cy_})">
  <circle r="30" fill="#0b1219" stroke="{CYAN}" stroke-opacity="0.6" stroke-width="1.5"/>
  <path d="M0 -22 L7 4 L0 0 L-7 4 Z" fill="#1e4a5a"/>
  <path d="M0 24 L7 -2 L0 2 L-7 -2 Z" fill="{CYAN}"/>
  <text x="0" y="-36" text-anchor="middle" class="rs" style="font-size:12px">BACK</text>
  <text x="0" y="50" text-anchor="middle" class="rn" style="font-size:15px; fill:{CYAN}">FRONT</text>
</g>'''

def legend(x, y):
    items = [(AMBER, 'Lights / switches'), (CYAN, 'Media / climate / sensors'), (GREEN, 'Tesla energy')]
    out = [f'<g transform="translate({x} {y})">']
    xx = 0
    for col, lab in items:
        out.append(f'<circle cx="{xx+8}" cy="0" r="8" fill="#0b1219" stroke="{col}" stroke-width="2"/>')
        out.append(f'<text x="{xx+24}" y="5" class="dl" style="font-size:13px; fill:#b9cfda">{lab}</text>')
        xx += 24 + len(lab) * 7.2 + 30
    out.append('</g>')
    return '\n'.join(out)
