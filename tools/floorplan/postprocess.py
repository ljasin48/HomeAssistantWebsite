"""Clean generated floor SVGs: solid porch, basement mechanical door, no room labels or rear-patio dashes."""
import re
from pathlib import Path

CYAN = '#22d3ee'
PATH_RE = re.compile(r'<path d="([^"]+)"([^>]*)/>')


def path_bbox(d):
    nums = [float(x) for x in re.findall(r'-?\d+\.?\d*', d)]
    if len(nums) < 2:
        return None
    xs = nums[0::2]
    ys = nums[1::2]
    return min(xs), min(ys), max(xs), max(ys)


def stroke_line(x1, y1, x2, y2, width=2.2, dash=None):
    dash_attr = f' stroke-dasharray="{dash}"' if dash else ''
    return (
        f'<path d="M {x1:.2f} {y1:.2f} L {x2:.2f} {y2:.2f}" fill="none" '
        f'stroke="{CYAN}" stroke-width="{width}" stroke-linecap="round"{dash_attr}/>'
    )


def strip_room_labels(svg):
    return '\n'.join(
        line for line in svg.splitlines()
        if not re.search(r'<text\b[^>]*class="(?:rn|rs)"', line)
    )


def is_rear_patio_dash(d, box):
    minx, miny, maxx, maxy = box
    # Short dashed ticks that stick out of the dining-room rear wall.
    if maxx - minx > 2 or maxy - miny < 6:
        return False
    if miny < 270 or maxy > 300:
        return False
    return (310 <= minx <= 314) or (634 <= minx <= 638)


def edit_main(svg):
    kept = []
    for raw in svg.splitlines():
        m = PATH_RE.search(raw)
        if not m:
            kept.append(raw)
            continue
        d = m.group(1)
        box = path_bbox(d)
        if not box:
            kept.append(raw)
            continue
        minx, miny, maxx, maxy = box
        w, h = maxx - minx, maxy - miny

        if is_rear_patio_dash(d, box):
            continue
        # Vertical divider that currently cuts through the front porch.
        if abs(minx - 867.64) < 0.2 and abs(maxx - 867.64) < 0.2 and miny > 1120 and maxy > 1300:
            continue
        # Porch column sitting on that divider.
        if minx >= 845 and maxx <= 866 and miny >= 1290 and maxy <= 1312:
            continue
        # Dashed porch outline pieces on the right and front edges.
        if miny >= 1312.4 and maxy <= 1313.6 and minx >= 860 and maxx <= 1105 and w < 20:
            continue
        if abs(minx - 1101.62) < 0.3 and abs(maxx - 1101.62) < 0.3 and miny >= 1140 and maxy <= 1314 and h < 20:
            continue
        if minx >= 1088 and maxx <= 1102.2 and miny >= 1125 and maxy <= 1140:
            continue
        if minx >= 1089 and maxx <= 1102 and miny >= 1299 and maxy <= 1314:
            continue
        # Front edge of the left porch half.
        if '867.64 1313.04' in d and '717.95 1311.90' in d:
            continue
        kept.append(raw)

    porch = [
        '<g class="porch-outline" filter="url(#glow)">',
        stroke_line(717.95, 1128.95, 717.95, 1313.04, 2.4),
        stroke_line(717.95, 1313.04, 1101.62, 1313.04, 2.4),
        stroke_line(1101.62, 1128.95, 1101.62, 1313.04, 2.4),
        '</g>',
    ]
    text = strip_room_labels('\n'.join(kept))
    if 'class="porch-outline"' not in text:
        text = text.replace('</svg>', '\n'.join(porch) + '\n</svg>', 1)
    return text


def edit_basement(svg):
    kept = []
    for raw in svg.splitlines():
        m = PATH_RE.search(raw)
        if not m:
            kept.append(raw)
            continue
        d = m.group(1)
        box = path_bbox(d)
        if not box:
            kept.append(raw)
            continue
        minx, miny, maxx, maxy = box

        # Existing mechanical door swing and leaf, on the dashed wall toward the stairs.
        if minx >= 792 and maxx <= 885 and miny >= 562 and maxy <= 688:
            # Keep long dashed wall runs; drop the short swing/leaf pieces.
            w, h = maxx - minx, maxy - miny
            if w < 28 and h < 28:
                continue
        # Horizontal dashed wall immediately left of the stairs, where the new door goes.
        if miny >= 591.8 and maxy <= 599.4 and minx >= 879 and maxx <= 968 and (maxx - minx) < 20:
            continue
        kept.append(raw)

    door = [
        '<g class="mechanical-door">',
        # Close the old opening in the dashed partition beside the stairs.
        stroke_line(798.4, 592.25, 879.3, 592.25, 1.3, dash='7 5'),
        stroke_line(798.4, 599.06, 879.3, 599.06, 1.3, dash='7 5'),
        stroke_line(872.4, 599.06, 872.4, 675.79, 1.3, dash='7 5'),
        stroke_line(879.3, 599.06, 879.3, 682.60, 1.3, dash='7 5'),
        stroke_line(872.4, 675.79, 881.5, 675.79, 1.3, dash='7 5'),
        stroke_line(879.3, 682.60, 878.9, 682.60, 1.3, dash='7 5'),
        # Restore the horizontal wall up to the new door hinge, then leave a door gap.
        stroke_line(879.3, 592.25, 898.0, 592.25, 1.3, dash='7 5'),
        stroke_line(879.3, 599.06, 898.0, 599.06, 1.3, dash='7 5'),
        stroke_line(946.0, 592.25, 969.6, 592.25, 1.3, dash='7 5'),
        stroke_line(946.0, 599.06, 969.6, 599.06, 1.3, dash='7 5'),
        # Door leaf and swing into the mechanical room.
        stroke_line(898.0, 595.6, 898.0, 640.0, 1.8),
        '<path d="M 898.0 640.0 A 44.4 44.4 0 0 0 942.4 595.6" fill="none" '
        f'stroke="{CYAN}" stroke-width="1.6" stroke-linecap="round"/>',
        '</g>',
    ]
    text = strip_room_labels('\n'.join(kept))
    if 'class="mechanical-door"' not in text:
        text = text.replace('</svg>', '\n'.join(door) + '\n</svg>', 1)
    return text


# Tight crops around the house drawing. Compass chrome and room labels are omitted.
VIEWBOXES = {
    'main.svg': '222 256 896 1120',
    'upper.svg': '314 171 884 864',
    'basement.svg': '344 184 884 861',
}


def crop_viewbox(svg, viewbox):
    svg = re.sub(r'viewBox="[^"]+"', f'viewBox="{viewbox}"', svg, count=1)
    parts = viewbox.split()
    svg = re.sub(r'width="[^"]+"', f'width="{parts[2]}"', svg, count=1)
    svg = re.sub(r'height="[^"]+"', f'height="{parts[3]}"', svg, count=1)
    return svg


def process(directory):
    directory = Path(directory)
    main = directory / 'main.svg'
    basement = directory / 'basement.svg'
    upper = directory / 'upper.svg'
    main.write_text(crop_viewbox(edit_main(main.read_text()), VIEWBOXES['main.svg']))
    basement.write_text(crop_viewbox(edit_basement(basement.read_text()), VIEWBOXES['basement.svg']))
    upper.write_text(crop_viewbox(strip_room_labels(upper.read_text()), VIEWBOXES['upper.svg']))


if __name__ == '__main__':
    process(Path(__file__).resolve().parent)
