"""The room on the landing page. python room.py out.png width samples tall(0/1) night(0/1). Metres; the desk top is z = 0, the laptop's front edge
stands at the origin, the camera looks along +Y. The laptop itself is a photo laid over the picture by the page: here it is
a stand-in the camera can't see, so that its shadow falls on the real desk."""
import sys, os, random, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
out, W, SPP, TALL, NIGHT = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4] == '1', sys.argv[5] == '1'
reset(); sc = bpy.context.scene; rnd = random.Random(5); FL = -.74; WY = 2.6
VW, ASP, F, D, EYE = (.58, .6, .1, 1.3, .23) if TALL else (.98, 1.6, .16, 1.3, .23)

# room shell
wall = mat('wall', (.80, .785, .755), .85); _n = wall.node_tree; _t = _n.nodes.new('ShaderNodeTexNoise'); _t.inputs['Scale'].default_value = 26; _t.inputs['Detail'].default_value = 9; _b = _n.nodes.new('ShaderNodeBump'); _b.inputs['Strength'].default_value = .16; _b.inputs['Distance'].default_value = .004; _n.links.new(_t.outputs[0], _b.inputs['Height']); _n.links.new(_b.outputs[0], _n.nodes['Principled BSDF'].inputs['Normal']); wood = mat('desk', tex='oak_veneer_01', scale=(.9, .9, .9), bump=.35); white = mat('white', (.86, .85, .83), .45); floor = mat('floor', (.34, .24, .16), .4)
box('back', (-3, WY, FL), (3.4, WY + .1, 2), wall); box('right', (3.3, -3.6, FL), (3.4, WY, 2), wall); box('ceil', (-3, -3.6, 1.9), (3.4, WY, 2), white); box('floor', (-3, -3.6, FL - .1), (3.4, WY, FL), floor); box('front', (-3, -3.7, FL), (3.4, -3.6, 2), wall); box('skirt', (-2.9, WY - .015, FL), (3.3, WY, FL + .09), white, .004)
# left wall with a tall window
wx = -2.6; y0, y1, z0, z1 = -.9, 1.3, -.1, 1.65
for a, b in (((wx - .1, -3.6, FL), (wx, y0, 2)), ((wx - .1, y1, FL), (wx, WY, 2)), ((wx - .1, y0, FL), (wx, y1, z0)), ((wx - .1, y0, z1), (wx, y1, 2))): box('left', a, b, wall)
for y in (y0, (y0 + y1) / 2, y1): box('bar', (wx - .08, y - .025, z0), (wx - .02, y + .025, z1), white)
for z in (z0, .95, z1): box('bar', (wx - .08, y0, z - .02), (wx - .02, y1, z + .02), white)

# desk and the laptop's stand-in
box('desk', (-1.6, -.42 if TALL else -.36, -.036), (1.6, .56, 0), wood, .004)
dark = mat('lap', (.05, .05, .05), .4); u = .36 / 1100 * 1
def unseen(o): o.visible_camera = False; return o
unseen(box('deck', (-.145, .035, .001), (.145, .2, .012), dark, .003)); lid = unseen(box('lid', (-.13, .2, .012), (.13, .206, .19), dark))

# left: the bookcase
sx = (-1.02 if TALL else -1.16); sy = WY - .2; shelf = put(group(load('wooden_display_shelves_01')), sx, sy, FL)
books = load('decorative_book_set_01'); saturation(books, .32); books.sort(key=lambda o: bbox([o])[0].x)
enc = load('book_encyclopedia_set_01', lambda n: 'book2' in n or 'book1' in n); saturation(enc, .55)
red = mat('red', (.42, .012, .012), .5); cols = (-.35, 0, .352); rows = (.408, .79, 1.172)
def row(col, r, x_from, x_to, src, start):
    x = sx + cols[col] - .158 + x_from; z = FL + rows[r]; i = start
    while True:
        o = src[i % len(src)]; lo, hi = bbox([o]); w = hi.x - lo.x
        if x + w > sx + cols[col] - .158 + x_to: return i
        d = o.copy(); sc.collection.objects.link(d); d.parent = None; d.matrix_world = o.matrix_world.copy(); d.location += V((x - lo.x, sy - .1 - lo.y + rnd.uniform(-.012, .008), z - lo.z + .002))
        if rnd.random() < .2:
            d.data = d.data.copy()
            for k, s in enumerate(d.data.materials):
                if s and 'pap' not in s.name.lower(): d.data.materials[k] = red
        x += w + .0015; i += 1
i = 0
v1, v2, v4 = (group(load(n)) for n in ('ceramic_vase_01', 'ceramic_vase_02', 'ceramic_vase_04')); f1, f2 = group(load('standing_picture_frame_01')), group(load('standing_picture_frame_02')); clock = group(load('alarm_clock_01', lambda n: n.startswith('alarm'))); saturation([o for o in sc.objects if o.name.startswith('alarm')], .1); small = group(load('potted_plant_04'))
def at(e, col, r, dx=0, dy=-.05, rot=0, s=1): return put(e, sx + cols[col] + dx, sy + dy, FL + rows[r] + .002, rot, s)
i = row(0, 2, 0, .3, books, 3); i = row(1, 2, 0, .2, books, i); at(v4, 1, 2, .09, s=.8); i = row(2, 2, 0, .17, books, i); at(f1, 2, 2, .08, rot=-14)
i = row(0, 1, 0, .31, enc, 0); at(small, 1, 1, -.07, s=.95); at(f2, 1, 1, .08, -.02, 10); i = row(2, 1, 0, .3, books, i + 5)
i = row(0, 0, 0, .3, books, i); i = row(1, 0, 0, .3, books, i); at(clock, 2, 0, -.06, rot=12); i = row(2, 0, .17, .316, books, i)
bpy.data.objects.remove(v1.children[0])
for o in list(books) + list(enc): bpy.data.objects.remove(o)

# right: cabinet, lamp, plant, pictures
cx = 1.42 if TALL else 1.6; cab = put(group(load('modern_wooden_cabinet')), cx, WY - .3, FL); top = FL + .682; lx = .63 if TALL else .66; up_ = .102 if TALL else 0; ly = WY - .33
base = put(v2, lx, ly, top, s=1.05 if TALL else .72); neck = mat('metal', (.05, .05, .052), .35, 1)
def cyl(r1, r2, z, h, m, x, y, cap=True, v=64):
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r1, radius2=r2, depth=h, location=(x, y, z + h / 2), end_fill_type='NGON' if cap else 'NOTHING'); o = bpy.context.object; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
cyl(.009, .009, top + .2 + up_, .13, neck, lx, ly)
sh = mat('shade', (.86, .81, .72), .9); nt = sh.node_tree; tr = nt.nodes.new('ShaderNodeBsdfTranslucent'); tr.inputs['Color'].default_value = (.95, .82, .62, 1); mx = nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .55; pr = nt.nodes['Principled BSDF']; o_ = nt.nodes['Material Output']; nt.links.new(pr.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o_.inputs[0])
wv = nt.nodes.new('ShaderNodeTexNoise'); wv.inputs['Scale'].default_value = 420; bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .25; bp.inputs['Distance'].default_value = .001; nt.links.new(wv.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], pr.inputs['Normal'])
shade = cyl(.17, .125, top + .27 + up_, .24, sh, lx, ly, False); so = shade.modifiers.new('s', 'SOLIDIFY'); so.thickness = .0015
for zz, rr_ in ((top + .27 + up_, .17), (top + .507 + up_, .1255)):
    bpy.ops.mesh.primitive_torus_add(major_radius=rr_, minor_radius=.0022, major_segments=96, location=(lx, ly, zz)); bpy.context.object.data.materials.append(sh)
bulb = bpy.data.lights.new('bulb', 'POINT'); bulb.energy = 30 if NIGHT else 2.5; bulb.color = (1, .62, .3); bulb.shadow_soft_size = .032; bo = bpy.data.objects.new('bulb', bulb); bo.location = (lx, ly, top + .37 + up_); sc.collection.objects.link(bo)
px = lx + (.36 if TALL else .37); plant = put(group(load('potted_plant_02')), px, WY - .3, top, 150, .62); pot = mat('pot', (.8, .79, .77), .55)
for o in sc.objects:
    if o.name.startswith('potted_plant_02_pot'): o.data.materials.clear(); o.data.materials.append(pot)
if not TALL: fr = group(load('hanging_picture_frame_02')); saturation([o for o in sc.objects if o.name.startswith('hanging')], 0); put(fr, .99, WY - .022, .30, s=.6)
big = load('pachira_aquatica_01', lambda n: n.endswith('_c')); g = put(group(big), (-.5 if TALL else -.5), WY - .42, FL + .2, 40, .6 if TALL else .67); cp = group(load('planter_pot_clay')); put(cp, g.location.x, WY - .42, FL, s=1.1)
for o in cp.children: o.data.materials.clear(); o.data.materials.append(pot)

# on the desk beside the laptop
if not TALL:
    cup = group(load('tea_set_01', lambda n: n.endswith('cup_small_01') or n.endswith('saucer_circular_04'))); ch = list(cup.children); W_ = {o: o.matrix_world.copy() for o in ch}
    for o in ch:
        if 'saucer' in o.name: s_ = o
    cu = [o for o in ch if o is not s_][0]; a, b = bbox([s_]); c, d = bbox([cu]); rad = (d.x - c.x) / 2; cu.parent = s_.parent = None; cu.matrix_parent_inverse.identity(); s_.matrix_parent_inverse.identity(); cu.matrix_world = W_[cu]; s_.matrix_world = W_[s_]; cu.location += V(((a + b) / 2 - (c + d) / 2).x * V((1, 0, 0)) + ((a + b).y / 2 - (c.y + rad)) * V((0, 1, 0)) + V((0, 0, .004))); bpy.data.objects.remove(cup); bpy.context.view_layer.update()
    e = group([s_, cu]); put(e, .345, .1, .0005, -115)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=.043, depth=.001, location=(.345, .1, .058)); bpy.context.object.data.materials.append(mat('tea', (.10, .022, .006), .06))
    nb = group(load('binder_notebook', lambda n: n.endswith('closed'))); put(nb, -.33, .09, .0005, 14); black = mat('cover', (.03, .03, .032), .55)
    pen = group(load('stationery_supplies', lambda n: n.endswith('pen_fancy'))); put(pen, -.325, .085, .0265, 62)
    cupp = group(load('stationery_supplies', lambda n: n.endswith('pencilcup'))); put(cupp, .5, .32, .0005)
    for k, (n, r) in enumerate((('pencil_new_a', 8), ('pen_red', -10), ('pencil_new_b', 13), ('pencil_old', -5))):
        q = group(load('stationery_supplies', lambda s, n=n: s.endswith(n))); q.location = (.5 + (k - 1.5) * .013, .32 + (-1) ** k * .01, .085 + k * .004); q.rotation_euler = (math.radians(4 * (-1) ** k), math.radians(90 + r), math.radians(k * 40)); 
    saturation([o for o in sc.objects if o.name.startswith('stationery')], .35, ()); sp = copy(small); put(sp, -.44, .36, .0005, 70, .72)

# light
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.62, .76, 1, 1) if not NIGHT else (.05, .08, .16, 1); bg.inputs[1].default_value = 1.1 if not NIGHT else .25
def area(name, loc, look, sx_, sy_, e, col):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y, l.energy, l.color = sx_, sy_, e, col; o = bpy.data.objects.new(name, l); o.location = loc; o.rotation_euler = (V(look) - V(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; sc.collection.objects.link(o); return o
if NIGHT:
    area('fill', (.3, -2.6, 1.6), (0, 2, 0), 2.6, 1.4, 17, (1, .78, .6)); area('moon', (wx + .05, .2, .8), (0, 1.6, .2), 2.1, 1.7, 5, (.55, .68, 1)); area('glow', (0, .2, .16), (0, -1, .1), .3, .19, .1, (.9, .95, 1))
else:
    s = bpy.data.lights.new('sun', 'SUN'); s.energy = 5.2; s.angle = math.radians(1.4); s.color = (1, .87, .7); o = bpy.data.objects.new('sun', s); o.rotation_euler = V((.78, .66, -.36)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    area('sky', (wx + .06, .2, .8), (0, 1.4, .1), 2.1, 1.7, 62, (.86, .93, 1)); area('fill', (.4, -2.9, 1.5), (0, 2, .3), 3.4, 1.8, 46, (1, .97, .93))

# camera
VH = VW / ASP; cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; co.location = (0, -D, EYE); co.rotation_euler = (math.pi / 2, 0, 0); cam.sensor_fit = 'HORIZONTAL'; cam.sensor_width = 36; cam.lens = 36 * D / VW; cam.shift_y = ((-F * VH + VH / 2) - EYE) / VW
cam.dof.use_dof = True; cam.dof.focus_distance = 1.42; cam.dof.aperture_fstop = 9 if not TALL else 14
r = sc.render; r.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .015; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 8; c.diffuse_bounces = 5; c.glossy_bounces = 3; c.transmission_bounces = 6; c.sample_clamp_indirect = 4; c.caustics_reflective = c.caustics_refractive = False
r.resolution_x = W; r.resolution_y = round(W / ASP); r.resolution_percentage = 100; r.use_persistent_data = False; c.use_auto_tile = True; c.tile_size = 1024; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .78 if not NIGHT else .5
r.image_settings.file_format = 'PNG'; r.filepath = os.path.abspath(out); t = time.time(); bpy.ops.render.render(write_still=True); print('render', round(time.time() - t), 's')
