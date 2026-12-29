def car(fr, sx, sy, w_ft, l_ft, name, sub, entity, color='#34d399'):
    """Top-down car silhouette centered at source (sx, sy), nose toward the back (top). w_ft/l_ft in feet.
    Scale: ~7.55 pt per foot."""
    PPF = 7.55
    w = w_ft * PPF * 3.0
    l = l_ft * PPF * 3.0
    x, y = fr(sx, sy)
    hw = w / 2
    hl = l / 2
    # body outline, nose at top (negative y)
    d = (f"M {-hw*0.62:.1f} {-hl:.1f} "
         f"Q 0 {-hl*1.06:.1f} {hw*0.62:.1f} {-hl:.1f} "
         f"Q {hw*0.98:.1f} {-hl*0.86:.1f} {hw:.1f} {-hl*0.55:.1f} "
         f"L {hw:.1f} {hl*0.62:.1f} "
         f"Q {hw*0.96:.1f} {hl*0.98:.1f} {hw*0.55:.1f} {hl:.1f} "
         f"L {-hw*0.55:.1f} {hl:.1f} "
         f"Q {-hw*0.96:.1f} {hl*0.98:.1f} {-hw:.1f} {hl*0.62:.1f} "
         f"L {-hw:.1f} {-hl*0.55:.1f} "
         f"Q {-hw*0.98:.1f} {-hl*0.86:.1f} {-hw*0.62:.1f} {-hl:.1f} Z")
    g = [f'<g class="device car" data-entity="{entity}" transform="translate({x:.1f} {y:.1f})">']
    g.append(f'<path d="{d}" fill="{color}" fill-opacity="0.10" stroke="{color}" stroke-width="2"/>')
    # windshield
    g.append(f'<path d="M {-hw*0.62:.1f} {-hl*0.50:.1f} Q 0 {-hl*0.62:.1f} {hw*0.62:.1f} {-hl*0.50:.1f} L {hw*0.55:.1f} {-hl*0.30:.1f} Q 0 {-hl*0.38:.1f} {-hw*0.55:.1f} {-hl*0.30:.1f} Z" fill="{color}" fill-opacity="0.22" stroke="{color}" stroke-opacity="0.7" stroke-width="1.2"/>')
    # rear glass
    g.append(f'<path d="M {-hw*0.55:.1f} {hl*0.55:.1f} Q 0 {hl*0.62:.1f} {hw*0.55:.1f} {hl*0.55:.1f} L {hw*0.5:.1f} {hl*0.72:.1f} Q 0 {hl*0.80:.1f} {-hw*0.5:.1f} {hl*0.72:.1f} Z" fill="{color}" fill-opacity="0.16" stroke="{color}" stroke-opacity="0.6" stroke-width="1.1"/>')
    # mirrors
    g.append(f'<path d="M {-hw:.1f} {-hl*0.42:.1f} l -5 -2 M {hw:.1f} {-hl*0.42:.1f} l 5 -2" stroke="{color}" stroke-width="2" stroke-linecap="round"/>')
    # wheels
    for wx in (-hw - 1.5, hw - 3):
        for wy in (-hl * 0.62, hl * 0.42):
            g.append(f'<rect x="{wx:.1f}" y="{wy:.1f}" width="4.5" height="{l*0.16:.1f}" rx="1.5" fill="{color}" fill-opacity="0.55"/>')
    g.append(f'<text x="0" y="{hl*0.10:.1f}" text-anchor="middle" class="dl" style="font-size:16px; font-weight:600; fill:#e6fff6">{name}</text>')
    g.append(f'<text x="0" y="{hl*0.10+17:.1f}" text-anchor="middle" class="dl" style="font-size:12px; fill:#9fd8c4">{sub}</text>')
    g.append('</g>')
    return '\n'.join(g)
