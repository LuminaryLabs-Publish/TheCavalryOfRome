"""Relief and silhouette work for the campaign's smaller Blender models.

Geometry uses the source recipe's Y-up coordinates, material index and hinge.
All ornaments are closed solids. Flexible surfaces belong to the base pass.
"""

from math import cos, pi, sin, sqrt, tau


def _cross(a, b):
    return (a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2],
            a[0]*b[1] - a[1]*b[0])


def _unit(v):
    length = sqrt(sum(x*x for x in v))
    return tuple(x/length for x in v)


def _offset(origin, axis, length):
    return tuple(p + d*length for p, d in zip(origin, axis))


class _Studio:
    def __init__(self, tier, parts, emit):
        self.hero = tier == 'hero'
        self.parts = parts
        self.emit = emit

    def lathe(self, index, a, b, profile, sides, gain=1, flat=1, smooth=True):
        """Turn an arbitrary section around a→b. U cross V points toward b."""
        delta = tuple(q-p for p, q in zip(a, b))
        axis = _unit(delta)
        ref = (0, 0, 1) if abs(axis[2]) < .96 else (0, 1, 0)
        u = _unit(_cross(ref, axis))
        v = _cross(axis, u)
        points, shades, faces = [a, b], [.73*gain, 1.08*gain], []
        for j, (t, radius, brightness) in enumerate(profile):
            center = _offset(a, delta, t)
            first = len(points)
            for k in range(sides):
                angle = k*tau/sides
                p = _offset(center, u, radius*cos(angle))
                points.append(_offset(p, v, radius*flat*sin(angle)))
                shades.append(gain*brightness)
                i, q = first+k, first+(k+1) % sides
                if j:
                    faces.append((i-sides, q-sides, q, i))
                else:
                    faces.append((0, q, i))
                if j == len(profile)-1:
                    faces.append((1, i, q))
        self.emit(index, points, faces, shades, smooth)

    def rod(self, index, a, b, r, gain=1, sides=5):
        self.lathe(index, a, b, ((0, r, .83), (1, r, 1.05)), sides,
                   gain, smooth=sides > 5)

    def bud(self, index, a, b, r, gain=1, flat=1, sides=5):
        profile = ((.31, r, .91), (.64, r*.91, 1.08)) if self.hero else ((.46, r, 1),)
        self.lathe(index, a, b, profile, sides, gain, flat)

    def slab(self, index, x, depth, shape, gain=1):
        """A cut stone extruded in +X, with its section specified in YZ."""
        count = len(shape)
        points = [(x+d, y, z) for d in (0, depth) for y, z in shape]
        faces = []
        for i in range(count):
            j = (i+1) % count
            faces.append((i, j, j+count, i+count))
        for i in range(1, count-1):
            faces.extend(((0, i+1, i), (count, count+i, count+i+1)))
        self.emit(index, points, faces, [gain*v for v in (.82, 1.06)
                                         for _ in range(count)], False)


def _crops(s, variant):
    for i, p in enumerate(s.parts):
        if p['finish'] != 'foliage':
            continue
        x, z = p['x'], p['z']
        if variant == 0:
            # Staggered seed heads and paired kernels follow each moving row.
            count = 7 if s.hero else 4
            for j in range(count):
                v = -.394 + .788*j/(count-1)
                u = x + .029*sin(4*j+i)
                h = .179 + .012*sin(11*j+4*i)
                s.rod(i, (u-.013, .089, v), (u, h, v+.008), .0075, .89, 3)
                s.bud(i, (u-.005, h-.037, v), (u+.021, h+.047, v+.019),
                      .023, 1.123, sides=4)
                if s.hero:
                    for side in (-1, 1):
                        s.bud(i, (u, h-.045, v), (u+.031*side, h+.017, v+.005),
                              .0103, 1.06, .72, 3)
        elif variant == 1:
            # The fixed guidewire is attached to a stake. Leaves and fruit
            # are bound to the swaying vine instead of to the trellis.
            s.rod(i+1, (x, .252, -.461), (x, .252, .461), .0091, sides=4)
            for j in range(5):
                sign = -1 if j % 2 else 1
                v = (j-2)*.169
                s.bud(i, (x-.021*sign, .168, v-.049),
                      (x+.085*sign, .275, v+.047), .056, 1.13, .74)
                if s.hero:
                    s.bud(i, (x+.015*sign, .212, v),
                          (x-.074*sign, .286, v-.064), .044, .992, .93)
                    for a in (-1, 1):
                        s.bud(i, (x+.068*sign, .127, v),
                              (x+.079*sign, .214, v+.019*a), .021, .736, sides=4)
        else:
            # Small grafted trees, visible forks and individual crown pads.
            for j in range(3 if s.hero else 2):
                a = j*tau/3 + i*.29
                dx, dz = cos(a)*.088, sin(a)*.101
                if s.hero:
                    s.rod(i-1, (x, .084, z), (x+dx, .248, z+dz), .013, sides=4)
                s.bud(i, (x+dx, .197, z+dz), (x+dx*.86, .392+.038*cos(a), z+dz),
                      .082, 1.02+.13*sin(a), sides=7)
            if s.hero:
                s.bud(i, (x, .265, z), (x+.019, .443, z-.04), .094, 1.146, sides=7)


def _rocks(s, variant):
    def shard(i, x, z, height, width, angle, tilt, gain):
        # Offset the fracture planes to produce a broken edge, shoulder
        # and weathered top facet, with a darker contact band near grade.
        n = 7 if s.hero else 5
        points = [(x, .001, z), (x+tilt, height, z)]
        shades, faces = [.72, 1.16*gain], []
        sections = ((.068, .90), (.426, 1), (.836, .647)) if s.hero else (
            (.077, 1), (.776, .731))
        for j, (t, r) in enumerate(sections):
            start = len(points)
            for k in range(n):
                a = k*tau/n + angle
                w = width*r*(1+.105*cos(3*a+angle))
                points.append((x+tilt*t+w*cos(a), height*t*(1+.11*sin(2*a)),
                               z+w*.748*sin(a)))
                shades.append(gain*(.775+.315*t+.063*sin(a)))
                p, q = start+k, start+(k+1) % n
                if j:
                    faces.append((p-n, p, q, q-n))
                else:
                    faces.append((0, p, q))
                if j == len(sections)-1:
                    faces.append((1, q, p))
        s.emit(i, points, faces, shades, False)

    # Distinct geology at the toe of the cleft, table rock and scree pile.
    count = (5, 6, 8)[variant]
    for k in range(count):
        a = k*tau/count + (.91, .18, .35)[variant]
        x = (.421, .54, .547)[variant]*cos(a)
        z = (.389, .366, .436)[variant]*sin(a)
        height = (.381, .278, .241)[variant]*(.82+.32*cos(k*7.541))
        w = (.136, .159, .166)[variant]
        shard(k % (2+variant), x, z, height, w, a, .079*cos(a), 1.023)
        if s.hero:
            for j in (-1, 1):
                shard(k % 2, x+.132*cos(a+j), z+.117*sin(a+j), height*.384,
                      w*.551, a+j, .034*sin(a), .913+.142*j)


def _bridge(s, variant):
    deck = 1
    for side in (-1, 1):
        x = .514*side
        rail = next(i for i, p in enumerate(s.parts)
                    if abs(p['y']-.253) < .001 and p['x']*side > 0)
        if variant == 1:
            # Paired voussoir arches with contrasting keystones. All of the
            # relief sits outside the usable center of the crossing.
            count = 9 if s.hero else 5
            for center in (-.364, .364):
                for j in range(count):
                    a, b = (j+.033)*pi/count, (j+.967)*pi/count
                    key = j == count//2
                    outer = 1.47 if key else 1.291
                    section = [(.011+.134*r*sin(t), center+.251*r*cos(t))
                               for t, r in ((a, 1), (b, 1), (b, outer), (a, outer))]
                    s.slab(deck if key else rail, x-.044, .088, section,
                           1.121 if key else .931+.106*(j % 2))
            if s.hero:
                for k in range(-4, 5):
                    z = k*.19
                    s.slab(deck, x-.054, .108, [(.272, z-.089), (.312, z-.082),
                           (.312, z+.082), (.272, z+.089)], 1.007-.066*(k % 2))
        else:
            for j in range(-2, 3):
                z = j*.289
                s.rod(rail, (x, .105, z), (x, .269, z), .038, 1.04, 4)
                if s.hero:
                    s.rod(deck, (x-side*.016, .247, z), (x+side*.052, .247, z),
                          .021, 1.18, 7)
            if variant == 2:
                roof = next(i for i, p in enumerate(s.parts) if p['shape'] == 'gable')
                for a in (-1, 1):
                    s.rod(rail, (x, .417, a*.782), (x, .688, a*.47), .036, 1.1, 4)
                s.rod(roof, (x, 1.075, -.899), (x, 1.075, .899), .033, 1.18, 6)
                if s.hero:
                    for k in range(-5, 6):
                        z = k*.153
                        for a in (-1, 1):
                            s.rod(roof, (x, 1.079, z), (x+.119*a, .904, z),
                                  .018, .935+.13*(k % 2), 5)
            elif s.hero:
                for j in range(-2, 2):
                    s.rod(rail, (x, .138, .289*j), (x, .241, .289*(j+1)),
                          .026, 1.2, 4)
        for end in (-1, 1):
            z = end*.796
            for h in ((.098, .311) if s.hero else (.311,)):
                s.rod(deck, (x, h-.012, z), (x, h+.017, z), .092, 1.11, 8)
            if s.hero and variant != 2:
                s.bud(rail, (x, .291, z), (x, .402, z), .057, 1.096, sides=7)


def _ship(s, variant):
    length = s.parts[0]['w']
    beam = s.parts[0]['d']
    mast = next(i for i, p in enumerate(s.parts)
                if p['shape'] == 'pole' and p['h'] > 1 and not p['rz'])
    metal = next(i for i, p in enumerate(s.parts) if p['finish'] == 'metal')
    x = s.parts[mast]['x']
    top = s.parts[mast]['y'] + s.parts[mast]['h']*.5
    rope = next(i for i, p in enumerate(s.parts)
                if p['rig'] == 'hull' and p['finish'] == 'cloth' and p['shape'] == 'pole')
    for side in (-1, 1):
        # Sheer line swept up into the high prow and the curled stern.
        n = 10 if s.hero else 5
        path = []
        for j in range(n+1):
            t = 2*j/n-1
            path.append((.448*length*t, .217+.069*t**4,
                         side*(.036+.279*beam*sqrt(1-t*t))))
        for a, b in zip(path, path[1:]):
            s.rod(1, a, b, .026, 1.123, 5)
        s.rod(rope, (x, top-.057, 0), (x-.204, .237, side*beam*.295), .0084, 1, 4)
        eye = (.422*length, .188, side*.213*beam)
        s.bud(metal, (eye[0]-.087, eye[1]-.045, eye[2]+side*.061),
              (eye[0]+.061, eye[1]+.055, eye[2]-side*.061), .057, 1.13)
        if s.hero:
            s.rod(0, eye, (eye[0], eye[1], eye[2]+side*.065), .028, .79, 8)
            if variant == 1:
                for j in range(3):
                    u = -.523+j*.091
                    s.rod(metal, (u, .376, side*.199), (u, .376, side*.234),
                          .034, 1.12, 7)
                # Large merchant amphorae lashed under the sail.
                for u in (.365, .464):
                    v = side*.098
                    s.lathe(1, (u, .195, v), (u, .379, v),
                            ((.13, .027, .833), (.49, .068, 1), (.72, .053, 1.051),
                             (.873, .024, .87), (1, .029, 1.125)), 7)
            else:
                # Each blade inherits its own port or starboard oarlock.
                for i, p in enumerate(s.parts):
                    if p.get('rig') != ('oarL' if side < 0 else 'oarR'):
                        continue
                    u = p['x']-.046
                    s.bud(i, (u+.026, .013, side*.573), (u-.018, -.097, side*.76),
                          .044, 1.15, .539, 5)
    # The forefoot and the raised tail are deliberately different profiles.
    s.bud(metal, (length*.452, .221, 0), (length*.536, .471, 0), .049, 1.086)
    bow = [(-length*.489, .338, 0), (-length*.525, .437, 0),
           (-length*.461, .532, 0), (-length*.412, .504, 0)]
    for a, b in zip(bow, bow[1:]):
        s.rod(1, a, b, .035, 1.06, 6)
    s.bud(metal, bow[-1], (-length*.432, .416, 0), .042, 1.153)
    if s.hero:
        for h in (.286, top-.176, top-.018):
            s.rod(metal, (x, h, 0), (x, h+.036, 0), .044, 1.1, 8)
        for side in (-1, 1):
            for k in range(4):
                u = side*(.397 + k*.045)
                s.rod(rope, (x+u, top-.074, 0), (x+u+.016, top-.074, 0),
                      .031, 1, 6)


def _standard(s, variant, roman):
    # The crossbar and its pendants share the pole hinge. The cloth below the
    # finial is a separate, flexible asset and never carries rigid hardware.
    gilt, bronze = 1, 2
    for y in ((.054, .339, .447, 1.516, 1.594) if s.hero else (.057, 1.584)):
        s.lathe(bronze, (0, y-.044, 0), (0, y+.042, 0),
                ((0, .047, .793), (.37, .058, 1.13), (.69, .048, 1),
                 (1, .046, .947)) if s.hero else ((0, .046, .9), (1, .053, 1.12)),
                9 if s.hero else 6)
    for side in (-1, 1):
        x = .362*side
        s.rod(gilt, (x, 1.446, 0), (x+.024*side, 1.196, 0), .0124, .921, 4)
        s.bud(bronze, (x+.024*side, 1.243, 0), (x+.024*side, 1.101, 0),
              .038, 1.09, sides=7)
        if s.hero:
            for j in (-1, 0, 1):
                s.bud(gilt, (x+.024*side, 1.166, 0),
                      (x+.024*side+j*.026, 1.034-.019*cos(j), 0), .016, 1.067)
            for t in (.252, .315):
                s.rod(bronze, (side*t, 1.443, 0), (side*(t+.019), 1.443, 0),
                      .045, 1.03, 7)
    if roman and variant == 0:
        # Swept primary feathers and a second row of shorter coverts.
        for side in (-1, 1):
            count = 7 if s.hero else 4
            for j in range(count):
                t = j/(count-1)
                s.bud(gilt, (side*(.061+.192*t), 1.719+.096*t, 0),
                      (side*(.069+.262*t), 1.613+.143*t, .021),
                      .033, .91+.209*t, .52)
                if s.hero:
                    s.bud(bronze, (side*(.041+.191*t), 1.736+.098*t, .011),
                          (side*(.075+.197*t), 1.675+.114*t, .045),
                          .024, 1.21, .49)
    elif roman and variant == 1:
        for side in (-1, 1):
            for j in range(5 if s.hero else 3):
                t = j/(4 if s.hero else 2)
                x, y = side*(.062+.092*t), 1.623+.179*t
                s.bud(gilt, (x, y, 0), (x+side*(.08-.057*t), y+.073, .016),
                      .028, 1.089, .67)
    elif not roman and variant == 0:
        # Radiating solar disc, elongated at the cardinal points.
        count = 16 if s.hero else 8
        for j in range(count):
            a = j*tau/count
            r = .252 if j % (count//4) == 0 else .206
            s.bud(5, (.116*cos(a), 1.772+.116*sin(a), 0),
                  (r*cos(a), 1.772+r*sin(a), 0), .026, 1.12, .65)
    elif not roman and variant == 1:
        for side in (-1, 1):
            s.bud(gilt, (.191*side, 1.824, 0), (.148*side, 1.928, 0),
                  .035, 1.06, .677)
            s.bud(bronze, (.043*side, 1.663, .035), (.14*side, 1.733, .039),
                  .033, 1.1, .63)
    else:
        for side in (-1, 1):
            count = 3 if roman else 1
            for k in range(count):
                s.bud(gilt, (side*.024, 1.694+.034*k, 0),
                      (side*(.202-.043*k), 1.599+.087*k, 0), .03, 1.03, .44)
            if not roman:
                s.bud(gilt, (.067*side, 1.742, 0), (.208*side, 1.872, 0),
                      .036, 1.142, .544)
    if s.hero:
        # Raised studs on the gilt bosses catch the rim light when turning.
        for j in range(8):
            a = tau*j/8
            x, z = .051*cos(a), .051*sin(a)
            s.bud(gilt, (x, 1.558, z), (x*1.19, 1.59, z*1.19), .012, 1.175)


def props(family, variant, tier, parts, emit):
    """Add modeled details to a prepared base, skipping the distance mesh."""
    if tier not in ('play', 'hero'):
        return
    studio = _Studio(tier, parts, emit)
    if family == 'field':
        _crops(studio, variant)
    elif family == 'rock':
        _rocks(studio, variant)
    elif family == 'bridge':
        _bridge(studio, variant)
    elif family == 'ship':
        _ship(studio, variant)
    elif family in ('rome', 'enemy'):
        _standard(studio, variant, family == 'rome')
