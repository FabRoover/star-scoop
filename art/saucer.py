"""Build the Star Scoop player. Run blender -b --factory-startup -P art/saucer.py."""

from math import cos, sin, pi, tau, copysign
from pathlib import Path
import bpy
from mathutils import Vector, Matrix


bpy.ops.wm.read_factory_settings(use_empty=True)
output = Path(__file__).resolve().parents[1] / 'public' / 'saucer.glb'
output.parent.mkdir(parents=True, exist_ok=True)


def paint(name, hex_rgb, glow=0.0, roughness=0.35):
    def linear(byte):
        s = int(byte, 16) / 255.0
        return s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4

    rgb = tuple(linear(hex_rgb[i:i+2]) for i in (0, 2, 4)) + (1,)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = rgb
    bsdf = mat.node_tree.nodes['Principled BSDF'].inputs
    bsdf['Base Color'].default_value = rgb
    bsdf['Roughness'].default_value = roughness
    bsdf['Emission Color'].default_value = rgb
    bsdf['Emission Strength'].default_value = glow
    return mat


ink = paint('Midnight', '24184F', .22)
indigo = paint('Iris', '6044AF', .25)
turquoise = paint('Lagoon', '03D4C6', .13)
mint = paint('Sea foam', '73FFE6', .19)
blue = paint('Ocean', '1875C5', .32)
sky = paint('Ice', '61EAFF', .5)
white = paint('Gleam', 'EDFFFF', .9)
gold = paint('Tangerine', 'FF8614', .6)
butter = paint('Starlight', 'FFE96A', 1.)
pear = paint('Pistachio', 'B8F849', .21)
pink = paint('Blush', 'FF7895', .31)
black = paint('Licorice', '160F35', .08, .5)


# Craft in Blender's XY plane, slightly tipped towards the player to reveal the deck.
tilt = Matrix.Rotation(.142, 3, 'X')
geometry = {'Ship': [], 'Eyes': []}


def patch(material, points, faces, part='Ship'):
    geometry[part].append((material, [tilt @ Vector(p) for p in points], faces))


def lathe(material, profile, segments=48):
    """Spin a clockwise (radius, height) profile, top first."""
    points = []
    faces = []
    rings = []
    for radius, z in profile:
        count = segments if radius > 0 else 1
        rings.append([len(points) + i for i in range(count)])
        for i in range(count):
            a = tau * i / segments
            points.append((radius * cos(a), radius * sin(a), z))
    for upper, lower in zip(rings, rings[1:]):
        for i in range(segments):
            face = [upper[i % len(upper)], lower[i % len(lower)],
                    lower[(i + 1) % len(lower)], upper[(i + 1) % len(upper)]]
            faces.append(tuple(dict.fromkeys(face)))
    patch(material, points, faces)


def oval(material, position, size, segments=16, rows=10, angle=0, power=1, part='Ship'):
    def soft(x):
        return copysign(abs(x) ** power, x)

    center = Vector(position)
    orient = Matrix.Rotation(angle, 3, 'Z')
    points = [center + Vector((0, 0, size[2]))]
    for i in range(1, rows):
        lat = pi * i / rows
        for j in range(segments):
            a = tau * j / segments
            v = Vector((size[0] * soft(sin(lat) * cos(a)), size[1] * soft(sin(lat) * sin(a)),
                        size[2] * soft(cos(lat))))
            points.append(center + orient @ v)
    points.append(center - Vector((0, 0, size[2])))
    faces = []
    for i in range(segments):
        j = (i + 1) % segments
        faces.append((0, 1+i, 1+j))
        for k in range(rows - 2):
            start = 1 + k * segments
            faces.append((start+i, start+segments+i, start+segments+j, start+j))
        base = len(points) - 1 - segments
        faces.append((base+i, len(points)-1, base+j))
    patch(material, points, faces, part)


def strand(material, centers, radii, sides=8):
    points, faces = [], []
    path = list(map(Vector, centers))
    for i, p in enumerate(path):
        direction = (path[min(i+1, len(path)-1)] - path[max(0, i-1)]).normalized()
        u = direction.cross(Vector((0, 1, 0))).normalized()
        v = direction.cross(u)
        for j in range(sides):
            a = tau * j / sides
            points.append(p + radii[i] * (cos(a) * u + sin(a) * v))
            if i:
                k = (i-1) * sides
                t = (j+1) % sides
                faces.append((k+j, k+t, k+t+sides, k+j+sides))
    patch(material, points, faces)


# The upper deck, porthole belt, recessed bumper and drive.
lathe(turquoise, [(0, .11), (1.11, .11), (1.25, .099), (1.44, .064),
                  (1.68, -.008), (1.89, -.108), (1.973, -.182), (2, -.25),
                  (1.985, -.29), (1.94, -.309), (0, -.32)], 64)
lathe(mint, [(1.7, -.015), (1.872, -.09), (1.948, -.145), (1.978, -.19),
             (1.97, -.19)], 64)
lathe(ink, [(0, -.222), (1.81, -.26), (1.937, -.309), (1.972, -.364),
            (1.975, -.46), (1.955, -.524), (1.88, -.566), (0, -.57)], 64)
lathe(turquoise, [(1.74, -.5), (1.91, -.528), (1.948, -.567), (1.934, -.614),
                  (1.884, -.66), (1.76, -.71), (1.5, -.745), (0, -.77)], 64)
lathe(indigo, [(1.7, -.66), (1.7, -.705), (1.54, -.813), (1.21, -.948),
               (.95, -1.015), (0, -1.018)])
lathe(ink, [(1.25, -.93), (1.18, -.98), (1.01, -1.038), (.81, -1.06),
            (.775, -1.154), (.69, -1.17), (0, -1.17)])
lathe(sky, [(.813, -1.064), (.836, -1.08), (.828, -1.14), (.777, -1.184),
            (.68, -1.202), (0, -1.202)])
lathe(white, [(.676, -1.185), (.65, -1.21), (.566, -1.234), (0, -1.234)])

for i in range(12):
    theta = i * tau / 12
    def lamp(material, radius, width, depth, height):
        oval(material, (sin(theta)*radius, -cos(theta)*radius, -.413),
             (width, depth, height), 14, 8, theta)
    lamp(ink, 1.928, .223, .089, .196)
    lamp(gold, 1.978, .169, .075, .148)
    lamp(butter, 2.015, .146, .069, .124)

# Back half of the canopy. An open front and modelled glints keep the pilot
# readable at small sizes and avoid transparent draw order dependencies.
def dome(material, radius, start, end, h=1.315):
    cols, rows = 32, 14
    points, faces = [], []
    for j in range(rows + 1):
        t = (.5 - .4999 * j / rows) * pi
        for i in range(cols + 1):
            a = start + (end - start) * i / cols
            points.append((radius * cos(a) * cos(t), radius * sin(a) * cos(t), h * sin(t) + .05))
            if i and j:
                k = (j - 1) * (cols + 1) + i - 1
                faces.append((k, k+cols+1, k+cols+2, k+1))
    patch(material, points, faces)


dome(blue, 1.15, -.32, pi+.32)
lathe(ink, [(0, .172), (1.12, .17), (1.214, .144), (1.256, .085), (1.25, .051)])
lathe(mint, [(1.11, .191), (1.178, .181), (1.22, .14), (1.19, .14)])
for side in (-1, 1):
    for radius, depth, t0, t1, width, mat in [
        (1.12, -.28, .061, 1.60, .061, sky),
        (1.057, -.41, .51 if side < 0 else .17, 1.025 if side < 0 else .39,
         .056 if side < 0 else .034, white),
    ]:
        centers, sizes = [], []
        for i in range(19):
            a = t0 + (t1 - t0) * i / 18
            centers.append((side*radius*cos(a), depth*cos(a), .05 + (radius+.161)*sin(a)))
            sizes.append(width if mat is sky else width * sin(pi*i/18)**.42)
        strand(mat, centers, sizes)
oval(white, (-.96, -.492, .448), (.052, .042, .057), 10, 6)

# Peeking pilot, antennae and little hands around the controls.
for side in (-1, 1):
    strand(pear, [(side*.326, -.08, .87), (side*.412, -.08, 1.028)], [.05, .034])
    oval(pear, (side*.415, -.081, 1.037), (.079, .077, .077))
oval(pear, (0, -.084, .479), (.803, .652, .519), 36, 22, power=.885)
for side in (-1, 1):
    oval(black, (side*.342, -.687, .609), (.127, .083, .172), 20, 12,
         angle=side*.277, part='Eyes')
    oval(white, (side*.342-.031, -.769, .675), (.041, .022, .05), 12, 8, part='Eyes')
    oval(pink, (side*.543, -.59, .441), (.11, .043, .055), 16, 8, angle=side*.537)
    oval(pear, (side*.59, -1.017, .194), (.133, .15, .114), 16, 10)
smile = [(x, -.741 + x*x*.385, .467 + 5.3*x*x) for x in [(i-6)*.022 for i in range(13)]]
strand(black, smile, [.03] * len(smile))
for p in (smile[0], smile[-1]):
    oval(black, p, (.03,)*3, 10, 6)


# One static mesh and a second mesh around the eye pivot for a blink.
for name, patches in geometry.items():
    materials, indices, vertices, faces = [], [], [], []
    for material, coords, polys in patches:
        if material not in materials:
            materials.append(material)
        indices.extend([materials.index(material)] * len(polys))
        faces.extend([tuple(len(vertices) + i for i in p) for p in polys])
        vertices.extend(coords)
    pivot = tilt @ Vector((0, -.69, .609)) if name == 'Eyes' else Vector((0, 0, 0))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([p - pivot for p in vertices], [], faces)
    for mat in materials:
        mesh.materials.append(mat)
    for poly, slot in zip(mesh.polygons, indices):
        poly.material_index = slot
        poly.use_smooth = True
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = pivot - Vector((0, 0, .059))

bpy.ops.export_scene.gltf(filepath=str(output), export_format='GLB', export_yup=True,
                          export_animations=False, export_texcoords=False)
