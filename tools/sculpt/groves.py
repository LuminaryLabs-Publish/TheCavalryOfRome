"""Grove sculptures authored for the miniature campaign.

Coordinates are Y up. A closed profile is one Blender mesh island. The source
part supplies its climate tint and wind hinge, even for small secondary boughs.
LOD changes reduce the number of leaf clusters as well as their ring density.
"""

from math import cos, sin, tau


def _shell(emit, part, n, rows, bottom, top, phase=0.0, smooth=True):
    """Connect a stack of lobed cross sections. Angles run from +X toward +Z.

    Each row gives (x, y, z, X radius, Z radius, shade, fluting, droop).
    Fluting follows the grain of the crown. The underside and shoulder share
    the same contour, so a raised lobe never turns into a hole in the canopy.
    """
    verts, faces, shades = [], [], []
    lobes = max(2, n // 3)
    for j, (x, y, z, rx, rz, light, flute, droop) in enumerate(rows):
        start = len(verts)
        for i in range(n):
            a = tau * i / n + phase
            fold = cos(lobes * (a - phase)) * 0.77 + sin(3 * a + phase) * 0.23
            length = 1 + flute * fold
            verts.append((x + rx * cos(a) * length, y - droop * fold,
                          z + rz * sin(a) * length))
            shades.append(light * (1 + 0.061 * fold + 0.033 * cos(2 * a - phase)))
            if j:
                p = start + i
                q = start + (i + 1) % n
                faces.append((p - n, p, q, q - n))
    for cap, (point, shade) in enumerate((bottom, top)):
        first = 0 if cap == 0 else (len(rows) - 1) * n
        pole = len(verts)
        verts.append(point)
        shades.append(shade)
        for i in range(n):
            p, q = first + i, first + (i + 1) % n
            faces.append((pole, q, p) if cap else (pole, p, q))
    emit(part, verts, faces, shades, smooth=smooth)


def _limb(emit, part, path, n, phase):
    # The broad foot and fluted lower rings form the root collar.
    rows = [(x, y, z, w, w * 0.89, 0.77 + 0.28 * i / (len(path) - 1),
             0.14 if n >= 7 else 0.052, 0)
            for i, (x, y, z, w) in enumerate(path)]
    _shell(emit, part, n, rows, (path[0][:3], 0.74), (path[-1][:3], 1.02),
           phase, smooth=False)


def _stem(emit, wood, lod, width, height, lean, phase):
    levels = ((0, 0.38, 1), (0, 0.14, 0.47, 1),
              (0, 0.057, 0.14, 0.31, 0.51, 0.72, 1))[lod]
    path = []
    for t in levels:
        w = width * (0.92 - 0.56 * t + 0.56 * max(0, 1 - t * 6))
        path.append((lean * t * t + width * 0.39 * sin(6 * t),
                     height * t, width * 0.36 * sin(4 * t), w))
    _limb(emit, wood, path, (4, 6, 11)[lod], phase)
    if lod == 2:
        for k in range(5):
            a = k * tau / 5 + phase
            length = width * (2.12 + 0.41 * cos(3 * a))
            _limb(emit, wood, [
                (cos(a) * length, 0.001, sin(a) * length, width * 0.37),
                (cos(a) * width, height * 0.076, sin(a) * width, width * 0.54),
                (0, height * 0.245, 0, width * 0.42),
            ], 5, a)


def _puff(emit, part, center, radii, phase, n, rings, gain=1.0):
    """Asymmetric crown pad with a hanging lip and a sunlit shoulder."""
    x, y, z = center
    w, h, d = radii
    section = (
        (-0.79, 0.54, 0.73),
        (-0.43, 0.93, 0.87),
        (0.02, 1.00, 0.96),
        (0.48, 0.89, 1.049),
        (0.81, 0.57, 1.127),
    )
    keep = {2: (1, 3), 3: (1, 2, 3), 4: (0, 1, 3, 4), 5: range(5)}
    rows = []
    for j in keep[rings]:
        t, r, light = section[j]
        rows.append((x + w * t * 0.091 * cos(phase), y + h * t,
                     z + d * t * 0.096 * sin(phase), w * r, d * r, gain * light,
                     0.109, h * 0.108))
    _shell(emit, part, n, rows, ((x, y - h, z), 0.675 * gain),
           ((x, y + h, z), 1.19 * gain), phase)


def _broadleaf(emit, wood, leaf, lod, variant, parasol):
    # Crown oak, forked oak and low orchard oak have different branch heights,
    # negative space and spread. The stone pine has its own raised umbrella.
    if parasol:
        h, offset, spread, rise = 1.19, 0.31, 0.37, 0.235
        branch, main = 0.628, 1.126
        palette = (1, 2, 1, 2)
    else:
        h = (1.134, 1.046, 0.728)[variant]
        offset = (0.313, 0.407, 0.346)[variant]
        spread = (0.369, 0.336, 0.401)[variant]
        rise = (0.302, 0.391, 0.258)[variant]
        branch = (0.414, 0.312, 0.219)[variant]
        main = (1.142, 0.793, 0.631)[variant]
        palette = (1, 2, 3, 4)
    _stem(emit, wood[0], lod, 0.064 if parasol else 0.082,
          main, (0.036, -0.025, 0.052)[variant], 0.342)
    pads = [(0, h - rise * 0.38, 0, 0.465, rise, 0.392, 0)]
    for k in range(4):
        a = tau * k / 4 + (0.226 if parasol else -0.138)
        x, z = cos(a) * offset, sin(a) * (0.249 if not parasol else 0.222)
        y = h + (0.055 if parasol else 0.105) * cos(a + 0.73)
        if variant == 1 and not parasol:
            y += 0.037 if k % 2 == 0 else -0.052
        pads.append((x, y, z, spread, rise, spread * 0.892, palette[k]))
        if lod or (len(wood) > 1 and k % 2 == 0):
            bark = wood[1 + k // 2] if len(wood) > 1 and k % 2 == 0 else wood[0]
            foot = branch + 0.028 * k
            path = [(0, foot, 0, 0.063)]
            if lod == 2:
                path.extend([(x * 0.35, foot + (y - foot) * 0.31, z * 0.37, 0.052),
                             (x * 0.88, foot + (y - foot) * 0.58, z * 0.85, 0.037)])
            path.append((x, y, z, 0.024))
            _limb(emit, bark, path, (3, 5, 7)[lod], a)
            if lod == 2:
                _limb(emit, bark, [path[-2],
                      (x * 1.12 - 0.062 * sin(a), y - rise * 0.61,
                       z * 1.11 + 0.061 * cos(a), 0.021),
                      (x * 1.35 - 0.101 * sin(a), y, z * 1.29 + 0.096 * cos(a),
                       0.012)], 5, a)
    if parasol or variant == 0:
        pads.append((0.056, 1.331 if parasol else 1.439, -0.027, 0.352,
                     0.212 if parasol else 0.311, 0.331, 2 if parasol else 5))
    for j, (x, y, z, w, r, d, tint) in enumerate(pads):
        phase = j * 2.39996 + variant * 0.681
        _puff(emit, leaf[tint], (x, y, z), (w, r, d), phase,
              (6, 8, 12)[lod], (2, 4, 5)[lod])
        # Raised sprays are clustered toward the daylight side, leaving
        # dark pockets between adjacent pads. They move with the same hinge.
        for i in range((0, 1, 5)[lod]):
            a = phase + tau * i / 5
            s = 0.321 + 0.072 * cos(a * 3)
            center = (x + cos(a) * w * 0.676, y + r * (0.45 + sin(a) * 0.18),
                      z + sin(a) * d * 0.663)
            _puff(emit, leaf[tint], center, (w * s, r * 0.514, d * s),
                  a, 5 if lod == 1 else 8, lod + 1, 1.058)


def _fir(emit, wood, leaf, lod, wind):
    lean = 0.406 if wind else 0.033
    height = 1.602 if wind else 1.951
    _stem(emit, wood[0], lod, 0.067, height * 0.81, lean * 0.705, 0.581)
    layers = len(leaf)
    for i, tint in enumerate(leaf):
        phase = 2.39996 * i
        y = 0.216 + i * 0.306
        span = (0.401 if wind else 0.489) - 0.077 * i
        x = (i * 0.129 if wind else -0.013 * i)
        tip = height if i == layers - 1 else y + 0.812
        axis = lean if i == layers - 1 else x + (0.176 if wind else 0.014)
        # Scalloped hem, rounded change of pitch and a spear-shaped leader.
        profile = ((0.02, 0.73, 0.67), (0.098, 1, 0.90), (0.244, 0.812, 0.956),
                   (0.437, 0.588, 1.041), (0.716, 0.223, 1.118))
        rows = []
        for j in ((1, 3), (1, 2, 3), range(5))[lod]:
            t, w, light = profile[j]
            rows.append((x + t * (axis - x), y + t * (tip - y), 0, w * span,
                         w * span * 0.923, light, 0.147, w * 0.057))
        _shell(emit, tint, (9, 13, 20)[lod], rows, ((x, y, 0), 0.68),
               ((axis, tip, 0), 1.214), phase)
        # Pendulous tips hang outward beneath a common whorl of needles.
        count = (0, 4, 7)[lod]
        for k in range(count):
            a = phase + k * tau / count
            dx, dz = cos(a) * span, sin(a) * span * 0.936
            t = 0.029 * sin(3 * a + phase)
            if lod == 2 and k % 2 == 0:
                _limb(emit, wood[0], [(x + dx * 0.79, y + 0.055 + t, dz * 0.79, 0.014),
                      (x + dx * 0.36, y + 0.091, dz * 0.36, 0.025),
                      (x, y + 0.157, 0, 0.037)], 4, a)
            rows = []
            for j in ((0, 2), range(4))[lod - 1]:
                lift, reach, size = ((0.031, 0.951, 0.159), (0.096, 0.808, 0.281),
                                     (0.207, 0.657, 0.235), (0.32, 0.413, 0.167))[j]
                rows.append((x + dx * reach, y + lift + t, dz * reach,
                             span * size, span * size, 0.88 + 0.084 * j, 0.092, 0.013))
            _shell(emit, tint, 5 if lod == 1 else 8, rows,
                   ((x + dx * 1.021, y - 0.013 + t, dz * 1.021), 0.799),
                   ((x + dx * 0.297, y + 0.411, dz * 0.297), 1.145), a)


def _cypress(emit, wood, leaf, lod, variant):
    twin = variant == 1
    _stem(emit, wood[0], lod, 0.055, 0.75, 0.085 if variant == 2 else 0, 0.387)
    stems = [(0, 0.193, 0, 0.224 if twin else 0.24,
              1.666 if twin else 1.835, 0.265 if variant == 2 else 0.037,
              leaf[0], leaf[1])]
    if twin:
        _limb(emit, wood[1], [(0, 0.15, 0, 0.054), (-0.175, 0.311, 0.05, 0.038),
                              (-0.23, 0.657, 0.07, 0.026)], (3, 5, 7)[lod], 0.763)
        stems.append((-0.201, 0.315, 0.064, 0.165, 1.293, -0.102, leaf[2], leaf[2]))
    for stem, (x, y, z, w, apex, lean, low, high) in enumerate(stems):
        height = apex - y
        n = ((6, 9, 15) if twin else (9, 11, 16))[lod]
        steps = ((6, 7, 10) if twin else (6, 8, 11))[lod]

        def spine(t):
            return x + lean * t + 0.018 * sin(5 * t + stem)

        def width(t):
            return w * (0.47 + 0.573 * sin(min(1, t * 2.691) * tau / 4)) * (1 - t * t * 0.984)

        # Two overlapping spires put the high tint on the actual leader.
        for tip, color in enumerate((low, high)):
            base, end, rings = ((0, 0.772, steps - 2), (0.508, 1, 2))[tip]
            rows = []
            for k in range(rings):
                t = base + (end - base) * (k + 0.431) / rings
                r = width(t) * (0.943 if tip else 1.0)
                rows.append((spine(t), y + t * height, z, r, r * 0.912,
                             0.771 + 0.373 * t, 0.149, 0.038 * height))
            _shell(emit, color, n, rows,
                   ((spine(base), y + base * height, z), 0.708),
                   ((spine(end), y + end * height, z), 1.172), 0.24 + 0.51 * tip)
        # Ascending sprays follow a golden-angle spiral around the trunk.
        count = ((0, 5, 16) if twin else (0, 10, 28))[lod]
        for k in range(count):
            t = 0.133 + 0.66 * k / count
            a = k * 2.39996 + stem
            r = width(t) * 0.775
            dx, dz = cos(a) * r, sin(a) * r * 0.94
            top = min(0.948, t + 0.17)
            sections = []
            for j in ((0, 2, 3), range(5))[lod - 1]:
                tt = t + (j - 2) * 0.053
                extension = 0.845 + 0.104 * j
                radius = r * (0.292, 0.436, 0.451, 0.314, 0.181)[j]
                sections.append((spine(tt) + dx * extension, y + tt * height,
                                 z + dz * extension, radius, radius, 0.84 + 0.082 * j,
                                 0.126, 0.011))
            _shell(emit, high if t > 0.53 or k % 5 == 1 else low,
                   6 if lod == 1 else 8, sections,
                   ((spine(t - 0.124) + dx * 0.59, y + (t - 0.124) * height,
                     z + dz * 0.59), 0.756),
                   ((spine(top) + dx * 1.282, y + top * height, z + dz * 1.282),
                    1.199), a)


def grove(family, variant, tier, parts, emit):
    """Build a complete tree from the matching Nexus registry recipe."""
    lod = {"far": 0, "play": 1, "hero": 2}[tier]
    wood = [i for i, p in enumerate(parts) if p["finish"] == "wood"]
    leaf = [i for i, p in enumerate(parts) if p["finish"] == "foliage"]
    if family == "oak" or (family == "pine" and variant == 1):
        _broadleaf(emit, wood, leaf, lod, variant, family == "pine")
    elif family == "pine":
        _fir(emit, wood, leaf, lod, variant == 2)
    elif family == "cypress":
        _cypress(emit, wood, leaf, lod, variant)
    else:
        raise ValueError("Unknown grove family " + str(family))
