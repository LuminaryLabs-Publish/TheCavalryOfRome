"""Dressed masonry, terracotta, bronze and canvas for the Nexus town recipes.

The Blender importer groups each relief with its source part. Every component
is a closed solid in the recipe's right-handed Y-up frame. Profiles run CCW
on the outside face. Darken contact edges before baking the vertex colours.
"""
from math import cos, sin, hypot, pi, tau

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def _at(p):
    return p['x'], p['y'], p['z']


def _offset(p, u, a, v=Y, b=0):
    return tuple(p[i] + u[i] * a + v[i] * b for i in range(3))


def _frame(angle):
    return (cos(angle), 0, -sin(angle)), (sin(angle), 0, cos(angle))


def architecture(family, variant, tier, parts, emit):
    """Emit one architectural detail pass on a local recipe, before placement."""
    if family not in {'granary', 'market', 'foundry', 'temple', 'villa',
                      'watch', 'fort', 'city'} or tier not in {'hero', 'play'}:
        return
    hero = tier == 'hero'
    gables = sum(p['shape'] == 'gable' for p in parts)
    compound = family in {'city', 'fort'}
    compact = compound or (family == 'temple' and variant == 3)

    def prism(index, origin, u, v, axis, depth, outline, shades=None):
        """Extrude a convex relief. u cross v is the extrusion direction."""
        base = [_offset(origin, u, a, v, b) for a, b in outline]
        verts = base + [_offset(p, axis, depth) for p in base]
        n = len(base)
        faces = [(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)]
        for i in range(1, n-1):
            faces.extend(((0, i+1, i), (n, n+i, n+i+1)))
        shades = shades or [0.88, 0.88] + [1.09]*(n-2)
        emit(index, verts, faces, [x * 0.89 for x in shades] + shades, False)

    def block(index, origin, angle, width, height, depth):
        u, normal = _frame(angle)
        a, b = width * .5, height * .5
        prism(index, _offset(origin, normal, -depth*.5), u, Y, normal, depth,
              [(-a, -b), (a, -b), (a, b), (-a, b)])

    def turn(index, p, profile, n, hollow=False):
        """Turn a (radius, height, value) section, preserving any open throat."""
        verts, faces, shade = [], [], []
        for radius, y, value in profile:
            for j in range(n):
                a = tau*j/n
                verts.append((p['x']+radius*sin(a), y, p['z']+radius*cos(a)))
                shade.append(value)
        end = len(verts) - n
        for a in range(0, len(verts) if hollow else end, n):
            b = (a+n) % len(verts)
            for j in range(n):
                k = (j+1) % n
                faces.append((a+j, a+k, b+k, b+j))
        if not hollow:
            for j in range(1, n-1):
                faces.extend(((0, j+1, j), (end, end+j, end+j+1)))
        emit(index, verts, faces, shade, False)

    def arch(index, center, angle, r, band, depth, count, rise=1):
        """Radially dressed voussoirs with a larger central keystone."""
        u, normal = _frame(angle)
        for j in range(count):
            key = j == count//2
            a, b = pi*(j+.02)/count, pi*(j+.98)/count
            outer = r + band * (1.28 if key else 1)
            outline = [(cos(t)*x, sin(t)*x*rise) for t, x in
                       ((a, r), (a, outer), (b, outer), (b, r))]
            tint = 1.18 if key else 1.06 - .16*(j % 2)
            prism(index, center, u, Y, normal, depth*(1.13 if key else 1),
                  outline, [.72, tint, tint, .76])

    def tile(index, p):
        # Imbrices run parallel to the pitch, over courses of flat tegulae.
        # The shadow is built into each leading lip, without coplanar decals.
        x, y, z = _at(p)
        half, h, d = p['w']*.5, p['h'], p['d']
        length = hypot(half, h)
        c, s = half/length, h/length
        ridge = (x, y+h*.5, z)
        pitch = (.135 if hero else .20) * (1.22 if gables > 1 else 1)
        count = max(3, round(d/pitch))
        if compact and not hero:
            count = 3
        radius = min(.027 if hero else .031, d/count*.22)
        for sign in (-1, 1):
            along, normal = (sign*c, -s, 0), (sign*s, c, 0)
            across = (0, 0, -sign)
            r = radius
            arch = [(-r, -.006), (r, -.006), (0, r)]
            values = [.71, .86, 1.19]
            if hero:
                arch = [(-r, -.006), (r, -.006), (.78*r, .66*r),
                        (0, r), (-.78*r, .66*r)]
                values = [.72, .82, 1.04, 1.24, .97]
            for j in range(count):
                base = _offset(ridge, Z, d*((j+.5)/count-.5), along, .014)
                prism(index, base, across, normal, along, length-.007,
                      arch, values)
            rows = max(2, round(length/(.17 if hero else .30)))
            if compact and not hero:
                rows = 1
            span = length/rows
            for j in range(rows):
                front = (0, 0, sign)
                base = _offset(ridge, along, j*span, front, -.48*d)
                prism(index, base, along, normal, front, d*.96,
                      [(0, -.006), (span-.003, -.006),
                       (span-.003, .014), (0, .002)],
                      [.68, .64, 1.06 + .05*((variant+j) % 2), .81])
        if hero:
            # Small timber dentils under the front cornice.
            timber = max(0, index-1)
            count = max(3, round(half*10)) if not compact else 3
            for j in range(count):
                at = (x + half*1.77*((j+.5)/count-.5), y-h*.5-.048, z+d*.5-.029)
                block(timber, at, 0, half/count*.78, .058, .074)

            if (not compact and family != 'temple' and h > .13
                    and index+2 < len(parts)):
                # Front relief cut from the same stone as the fascia.
                b = h*.25
                origin = (x, y-h*.11, z+d*.5-.009)
                prism(index+2, origin, X, Y, Z, .034,
                      [(-b, 0), (0, -b), (b, 0), (0, b)], [.83, .62, 1.06, 1.21])
                for side in (-1, 1):
                    point = _offset(origin, X, side*b*.89)
                    prism(index+2, point, X, Y, Z, .024,
                          [(-b*.41, 0), (0, -.42*b), (b*.41, 0), (0, .42*b)])

    def dome(index, p):
        # Sweep triangular standing seams over the elliptical copper cupola.
        # Each foot is buried below the shell so no loose ends float above it.
        r, h = p['w']*.5, p['h']*.5
        count, steps = (10, 6) if hero else (6, 4)
        if compound:
            count, steps = (8, 5) if hero else (5, 3)
        for j in range(count):
            u, radial = _frame(tau*j/count)
            points, colors, faces = [], [], [(0, 2, 1)]
            for k in range(steps+1):
                t = .05 + 1.43*k/steps
                foot = _offset(_at(p), radial, r*cos(t), Y, h*sin(t))
                normal = _offset((0, 0, 0), radial, cos(t), Y, sin(t))
                for width, lift, tone in ((-.023, -.034, .68), (0, .019, 1.38),
                                          (.023, -.034, .87)):
                    points.append(_offset(foot, u, width, normal, lift))
                    colors.append(tone)
                if k:
                    for i in range(3):
                        a, b = (k-1)*3+i, (k-1)*3+(i+1)%3
                        faces.append((a, b, b+3, a+3))
            faces.append((steps*3, steps*3+1, steps*3+2))
            emit(index, points, faces, colors, False)
        top = p['y'] + h
        turn(index, p, [(r*.19, top-.023, .61), (r*.21, top, 1.17),
                        (r*.15, top+.025, .97)], 8 if hero else 6)

    def shingle(index, p):
        # Concentric projecting lips on thatch, or the smaller tile caps
        # on round towers. Make the last course taper into the original peak.
        r, h, base = p['w']*.5, p['h'], p['y']-p['h']*.5
        rows = 4 if hero else 2
        profile = []
        for j in range(rows):
            t = j*.87/rows
            profile.extend([(r*(1-t)*.95, base+h*t, .62),
                            (r*(1-t)+.012, base+h*t+.017, 1.13)])
        profile.append((r*.07, base+h*.95, .91))
        turn(index, p, profile, 10 if hero else 7)

    def valance(index, p):
        # Each stripe carries its own colour. Match the canopy's X rotation.
        w, d = p['w']*.49, p['d']
        c, s = cos(p['rx']), sin(p['rx'])
        up, normal = (0, c, s), (0, -s, c)
        start = _offset(_at(p), normal, d*.5-.024, up, -.012)
        h = min(.13, w*1.08)
        edge = [(-w, 0), (-w, -.64*h), (0, -h), (w, -.64*h), (w, 0)]
        values = [.66, .91, 1.12, .96, .72]
        if hero:
            edge = [(-w, 0), (-w, -.55*h), (-.67*w, -.88*h), (0, -h),
                    (.67*w, -.88*h), (w, -.55*h), (w, 0)]
            values = [.66, .91, 1.06, 1.15, 1.04, .93, .72]
            panel = _offset(_at(p), normal, -.48*d, up, .028)
            prism(index, panel, X, up, normal, .96*d,
                  [(-w, 0), (w, 0), (.71*w, .021), (0, .033), (-.71*w, .021)],
                  [.66, .78, .99, 1.15, .98])
        prism(index, start, X, Y, Z, .034, edge, values)

    def column(index, p):
        # The wide, light-catching echinus remains visible above the wall.
        if (compound and not hero) or ((compact or not hero) and p['z'] < 0):
            return
        r, top = p['w']*.5, p['y']+p['h']*.5
        profile = [(r*.95, top-.153, .72), (r*1.24, top-.136, 1.03),
                   (r*1.54, top-.094, 1.13)]
        turn(index, p, profile, 7 if hero else 5)
        if hero:
            b = top-p['h']
            turn(index, p, [(r*1.47, b+.014, .74), (r*1.44, b+.065, 1.12),
                            (r*.98, b+.151, .94)], 6)

    def tower(index, p):
        w = p['w']
        y = p['y'] + p['h']*.5
        if compound and not hero and not (family == 'fort' and variant == 3):
            return
        if p['shape'] == 'pole':
            turn(index, p, [(w*.48, y-.192, .74), (w*.55, y-.134, 1.16),
                            (w*.54, y-.103, .84)], 12 if hero else 7)
        if p['shape'] == 'box' or (hero and not compound):
            count = 8 if p['shape'] == 'pole' else 4
            for j in range(count):
                a = tau*j/count
                u, normal = _frame(a)
                at = _offset((p['x'], y-.155, p['z']), normal, w*.5)
                for f in ([-.28, .28] if count == 4 else [0]):
                    block(index, _offset(at, u, f*w), a, min(.096, w*.17), .119, .074)

    def wall(index, p):
        # The first wall faces the gate. The key projects in front of the
        # arch, never over the brass cross-straps on the timber doors.
        a, w = p['ry'], p['w']
        u, normal = _frame(a)
        at = _offset(_at(p), normal, p['d']*.5)
        if a == 0:
            arch(index, _offset(at, normal, .023, Y, .158), a,
                 .187, .065, .057, 9 if hero else 5, .91)
            for side in [-1, 1]:
                block(index, _offset(at, u, .222*side, Y, -.034), a, .067, .423, .104)
        if hero and not (family == 'city' and variant == 0):
            for f in ([-.42, .42] if w < 1.2 else [-.42, -.23, .23, .42]):
                block(index, _offset(at, u, f*w), a, .069, .514, .064)
        if not (family == 'fort' and variant == 1):
            for f in ([-.33, .33] if hero or a == 0 or w > 1 else [0]):
                origin = _offset(_at(p), u, f*w, Y, .385)
                block(index+1, origin, a, min(w*.19, .186), .10, .138)

    for index, p in enumerate(parts):
        shape, surface = p['shape'], p['finish']
        w, h, d = p['w'], p['h'], p['d']
        x, y, z = _at(p)
        if shape == 'gable':
            tile(index, p)
        elif shape == 'ball' and family in ('temple', 'city') and surface == 'stone':
            dome(index, p)
        elif shape == 'spire' and surface == 'stone' and w > .35 and (hero or not compound):
            shingle(index, p)
        elif surface == 'cloth':
            valance(index, p)
        elif shape == 'pole' and w <= .15 and h > .55 and surface in ('stone', 'plaster'):
            column(index, p)
        elif (shape in ('pole', 'box') and surface == 'stone' and h > .60
              and index+1 < len(parts) and parts[index+1]['h'] == .066):
            tower(index, p)
        elif compound and shape == 'box' and h == .533:
            wall(index, p)
        elif family == 'granary' and variant == 1 and shape == 'taper' and z > 0:
            block(index, (x, .193, z), 0, .274, .071, .274)
        elif family == 'foundry' and shape == 'taper':
            # Open rims keep the dark chimney throats intact.
            r, top = w*.42, y+h*.5
            turn(index+1, p, [(r*.95, top-.051, .76), (r*1.12, top-.026, 1.08),
                              (r*1.12, top+.04, 1.21), (r*.71, top+.04, .88),
                              (r*.71, top-.051, .55)], 10 if hero else 6, True)
        elif family == 'foundry' and p['c'] == '#ef591f':
            arch(index-1, (x, .412, .659), 0, .126, .065, .067, 9 if hero else 5)
            for side in (-1, 1):
                block(index-1, (x+side*.157, .273, .681), 0, .065, .288, .069)
                if hero:
                    block(index-1, (x+side*.087, .269, .7), 0, .018, .252, .021)
        elif family == 'city' and variant == 2 and shape == 'box' and h == 1.004:
            if not hero and cos(p['ry']) < 0:
                continue
            _, normal = _frame(p['ry'])
            at = _offset(_at(p), normal, .109, Y, .365)
            arch(index+1, at, p['ry'], .063, .035, .045, 7 if hero else 3)
            if hero:
                for side in (-1, 1):
                    wing = _offset(at, _frame(p['ry'])[0], .087*side, Y, -.101)
                    block(index, wing, p['ry'], .041, .217, .057)
        elif family == 'villa' and variant == 2 and shape == 'box' and d == .712:
            # Slats span the winery portico, sitting proud of the trellis.
            count = 8 if hero else 5
            for k in range(count):
                at = (x, y+h*.5+.009, z+d*.91*((k+.5)/count-.5))
                block(index, at, 0, w+.035, .035, .046)
            for side in (-1, 1):
                foot = (-.382, .30, z+side*.309)
                prism(index, foot, X, Y, Z, .039,
                      [(0, -.119), (.145, 0), (0, 0)])
        elif family == 'villa' and variant == 2 and shape == 'pole' and h == .274:
            if hero:
                turn(index+1, p, [(w*.48, .042, .73), (w*.533, .055, 1.03),
                                  (w*.534, .087, 1.16), (w*.48, .093, .84)], 9)
        elif family == 'watch' and variant == 1 and surface == 'metal':
            turn(index, p, [(.217, 1.562, .61), (.301, 1.613, 1.06),
                            (.298, 1.677, 1.13), (.203, 1.677, .68),
                            (.203, 1.562, .51)], 14 if hero else 8, True)
            if hero:
                turn(index, p, [(.415, 1.334, .82), (.444, 1.35, 1.12),
                                (.444, 1.38, .96), (.392, 1.388, .72)], 12)
            for n in range(10 if hero else 6):
                angle = tau*n/(10 if hero else 6)
                u, normal = _frame(angle)
                prism(index, _offset((x, 1.612, z), normal, .258), u, Y, normal, .026,
                      [(-.035, 0), (.035, 0), (.026, .085), (0, .137), (-.026, .085)])
        elif family == 'watch' and variant == 2 and shape == 'box' and d == .336:
            arch(index, (x, .726, .034), 0, .136, .058, .047, 9 if hero else 5)
        elif family == 'watch' and variant == 3 and h == .17:
            for j in range(4):
                a = pi*j*.5
                u, normal = _frame(a)
                for f in ([-.31, 0, .31] if hero else [-.31, .31]):
                    block(index-1, _offset(_at(p), normal, .366, u, f), a, .061, .198, .065)
        elif surface == 'wood' and shape == 'box' and d in (.026, .039) and h > .16 and w > .05:
            if not hero and d == .026 and (family == 'market' or compound):
                continue
            # Recessed door jambs and projecting lintel.
            for side in (-1, 1):
                block(index, (x+side*w*.51, y, z+.013), 0, min(.042, w*.17), h, .057)
            if hero:
                block(index, (x, y+h*.49, z+.016), 0, w*1.27, .043, .066)
                for side in (-1, 1):
                    block(index, (x, y+side*h*.31, z+.021), 0, w*.89, .022, .035)
