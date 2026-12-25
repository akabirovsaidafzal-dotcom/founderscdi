"""Helpers for the landing page's room (Blender 4.5 as a Python module). Models and textures: polyhaven.com, CC0."""
import bpy, math, os, mathutils
V = mathutils.Vector
PH = os.path.abspath('.data/ph')

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def load(name, only=None):
    """Append a model; returns its top-level mesh objects (transforms applied to world space)."""
    p = f'{PH}/{name}/{name}.blend'
    with bpy.data.libraries.load(p, link=False) as (src, dst):
        dst.objects = [o for o in src.objects if only is None or only(o)]
    obs = [o for o in dst.objects if o]
    for o in obs: bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    return [o for o in obs if o.type == 'MESH']

def bbox(obs):
    pts = [o.matrix_world @ V(c) for o in obs for c in o.bound_box]
    return V([min(p[i] for p in pts) for i in range(3)]), V([max(p[i] for p in pts) for i in range(3)])

def group(obs):
    """Parent to an empty at the middle of the group's foot, so it can be placed by its base."""
    lo, hi = bbox(obs); e = bpy.data.objects.new('grp', None); bpy.context.scene.collection.objects.link(e)
    e.location = ((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z); bpy.context.view_layer.update(); inv = e.matrix_world.inverted()
    worlds = [o.matrix_world.copy() for o in obs]
    for o, m in zip(obs, worlds):
        o.constraints.clear(); o.animation_data_clear(); o.parent = e; o.matrix_parent_inverse = inv; o.matrix_basis = m
    e['size'] = list(hi - lo); return e

def put(e, x, y, z, rot=0, s=1):
    e.location = (x, y, z); e.rotation_euler = (0, 0, math.radians(rot)); e.scale = (s, s, s); return e

def copy(e):
    """Linked duplicate of a group."""
    n = bpy.data.objects.new('grp', None); bpy.context.scene.collection.objects.link(n); n['size'] = list(e['size'])
    def rec(src, par):
        for c in src.children:
            d = c.copy(); bpy.context.scene.collection.objects.link(d); d.parent = par; d.matrix_parent_inverse = c.matrix_parent_inverse.copy(); rec(c, d)
    rec(e, n); return n

def mat(name, color=(.8, .8, .8), rough=.5, metal=0, emit=None, strength=0, trans=0, tex=None, scale=1, bump=.3, tint=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    if tex:
        co = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale if isinstance(scale, tuple) else (scale,) * 3); nt.links.new(co.outputs['Object'], mp.inputs['Vector'])
        def im(k, cs):
            f = f'{PH}/tex/{tex}_{k}.jpg'
            if not os.path.exists(f): return None
            n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(f, check_existing=True); n.image.colorspace_settings.name = cs; n.projection = 'BOX'; n.projection_blend = .1; nt.links.new(mp.outputs['Vector'], n.inputs['Vector']); return n
        d, r, g = im('Diffuse', 'sRGB'), im('Rough', 'Non-Color'), im('nor_gl', 'Non-Color')
        if d:
            out = d.outputs['Color']
            if tint: mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; nt.links.new(out, mx.inputs[6]); mx.inputs[7].default_value = (*tint, 1); out = mx.outputs[2]
            nt.links.new(out, b.inputs['Base Color'])
        if r: nt.links.new(r.outputs['Color'], b.inputs['Roughness'])
        if g: nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = bump; nt.links.new(g.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    return m

def box(name, lo, hi, m, bevel=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=[(a + b) / 2 for a, b in zip(lo, hi)]); o = bpy.context.object; o.name = name; o.scale = [b - a for a, b in zip(lo, hi)]
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); o.data.materials.append(m)
    if bevel: w = o.modifiers.new('b', 'BEVEL'); w.width = bevel; w.segments = 4
    return o

def saturation(obs, f, keep=()):
    """Mute the colours of a model (the page is red, black and white); `keep` = material-name parts left alone."""
    done = set()
    for o in obs:
        for sl in o.material_slots:
            m = sl.material
            if not m or m.name in done or any(k in m.name for k in keep) or not m.use_nodes: continue
            done.add(m.name); nt = m.node_tree
            for b in [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED']:
                i = b.inputs['Base Color']
                if not i.links: continue
                src = i.links[0].from_socket; h = nt.nodes.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = f; nt.links.new(src, h.inputs['Color']); nt.links.new(h.outputs['Color'], i)
