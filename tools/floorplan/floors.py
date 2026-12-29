from build import *
from geom import collect, drawings_to_svg

OUT_DIR = None

def svg_doc(W, H, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">\n{defs()}\n{body}\n</svg>'

def walls_group(parts):
    return '<g filter="url(#glow)">' + '\n'.join(parts) + '</g>'

def write_svg(name, W, H, body):
    path = name if OUT_DIR is None else f'{OUT_DIR}/{name}'
    open(path, 'w').write(svg_doc(W, H, '\n'.join(body)))

def build_main():
    W, H = 1600, 1640
    AX = 171.53 + 455.4
    ox, oy = 250, 300
    fr = Frame(AX, 455.4, 269.8, ox, oy)
    body = [background(W, H)]

    # room fills
    body.append(poly(fr, [(173.8,272.1),(319.8,272.1),(319.8,400.6),(173.8,400.6)], CYAN, 0.05))
    body.append(poly(fr, [(319.8,272.1),(453.3,272.1),(453.3,349.8),(319.8,349.8)], CYAN, 0.04))
    body.append(poly(fr, [(319.8,349.8),(400.7,349.8),(400.7,451.5),(319.8,451.5)], CYAN, 0.04))
    body.append(poly(fr, [(173.8,458.5),(261.1,458.5),(261.1,543.8),(173.8,543.8)], CYAN, 0.05))
    body.append(poly(fr, [(261.1,453.8),(298.2,453.8),(298.2,543.8),(261.1,543.8)], CYAN, 0.035))
    body.append(poly(fr, [(301.7,453.8),(453.3,453.8),(453.3,620.6),(301.7,620.6)], CYAN, 0.03))
    body.append(poly(fr, [(173.8,546.1),(298.2,546.1),(298.2,607.5),(173.8,607.5)], CYAN, 0.025))

    main = collect(0, main_keep)
    study = collect(0, study_keep)
    def tf_study(x, y):
        return fr(x + 110.25, y + 0.38)
    body.append(walls_group([
        drawings_to_svg(main, fr, CYAN, CYAN, sw_scale=1.15),
        drawings_to_svg(study, tf_study, CYAN, CYAN, sw_scale=1.15),
    ]))

    # room labels — single names, no dimensions or subtitles
    body.append(room_label(fr, 246, 292, 'LIVING ROOM'))
    body.append(room_label(fr, 386, 292, 'DINING ROOM'))
    body.append(room_label(fr, 352, 404, 'KITCHEN'))
    body.append(room_label(fr, 216, 484, 'OFFICE'))
    body.append(room_label(fr, 280, 470, 'FOYER'))
    body.append(room_label(fr, 377, 466, 'GARAGE'))
    body.append(room_label(fr, 222, 572, 'FRONT PORCH', size=16))
    # passage beside the powder room, between kitchen, powder, and garage entry
    body.append(room_label(fr, 420, 410, 'HALLWAY', size=14))
    body.append(small_label(fr, 262, 414, 'STAIRS'))
    body.append(small_label(fr, 424, 364, 'POWDER'))

    body.append(compass(W/2, H - 110))
    write_svg('main.svg', W, H, body)
    return W, H

def build_upper():
    W, H = 1600, 1320
    AX = 236.6 + 520.5
    ox, oy = 330, 190
    fr = Frame(AX, 520.5, 267.3, ox, oy)
    body = [background(W, H)]

    up = collect(1, up_keep)
    body.append(walls_group([drawings_to_svg(up, fr, CYAN, CYAN, sw_scale=1.15)]))

    body.append(room_label(fr, 464, 292, 'MASTER BEDROOM'))
    body.append(room_label(fr, 487, 470, 'CLOSET', size=15))
    body.append(room_label(fr, 290, 300, 'BEDROOM #3'))
    body.append(room_label(fr, 290, 500, 'BEDROOM #4'))
    body.append(room_label(fr, 404, 505, 'BEDROOM #2'))
    body.append(room_label(fr, 376, 292, "OWNER'S BATH", size=14))
    body.append(room_label(fr, 376, 404, 'LAUNDRY', size=15))
    body.append(room_label(fr, 276, 372, 'BATH #1', size=14))
    body.append(room_label(fr, 300, 440, 'STAIRWAY', size=16))

    body.append(compass(W/2, H - 105))
    write_svg('upper.svg', W, H, body)
    return W, H

def build_basement():
    W, H = 1600, 1360
    AX = 95.2 + 379.0
    ox, oy = 360, 200
    fr = Frame(AX, 379.0, 251.2, ox, oy)
    body = [background(W, H)]

    bs = collect(2, bs_keep)
    body.append(walls_group([drawings_to_svg(bs, fr, CYAN, CYAN, sw_scale=1.15)]))

    body.append(room_label(fr, 236, 300, 'BASEMENT'))
    body.append(room_label(fr, 250, 404, 'MECHANICAL', size=16))
    body.append(room_label(fr, 160, 490, 'GYM', size=16))
    body.append(small_label(fr, 150, 404, 'STAIRS'))

    body.append(compass(W/2, H - 105))
    write_svg('basement.svg', W, H, body)
    return W, H
