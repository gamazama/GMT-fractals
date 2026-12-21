"""
PT Lab — the Mitsuba 3 side (debug/pt-lab). Called by run.mts; not run by hand.

  python mitsuba.py skies <cache_dir>
      Bake the lab skies, each twice: <name>.hdr for GMT (RGBE, encoded for three.js's
      RGBELoader, which decodes byte * 2^(e-128) / 255) and <name>.pfm for Mitsuba holding
      exactly the values that decoder produces, so both renderers light with identical skies.
        uniform  radiance 1.0 everywhere
        sunsky   Mitsuba's sun + sky at the lab's sun direction, over a grey ground lit by it

  python mitsuba.py refs <scenes.json> <out_dir>
      (scenes.json sits in the sky cache dir.) Render each lab scene's reference (<id>.ref.pfm) and its object mask (<id>.mask.pfm),
      skipping any whose spec hash is unchanged (<id>.ref.json).

Conventions shared with GMT (verified against the code, 2026-12-17):
  equirect  GMT u = atan2(z, x)/2pi + 0.5, v = acos(y)/pi from the top row
            (chunks/lighting/env.ts); Mitsuba's envmap needs the ENV_TO_WORLD turn below.
  camera    pinhole, vertical FOV, box pixel filter (chunks/ray.ts).
  metal     GMT F0 = albedo, GGX alpha = roughness^2 = Mitsuba principled metallic 1.
  matte     Mitsuba 'diffuse'. GMT's Specular 0 still has Schlick's grazing term; the
            lab reports that difference rather than copying it.
  sun       GMT directional light: irradiance = intensity = Mitsuba 'directional'.
"""
import hashlib, json, os, sys, time
import numpy as np
import mitsuba as mi

mi.set_variant('cuda_ad_rgb')
import drjit as dr

REF_SPP = 8192
SKY_W, SKY_H = 2048, 1024
SUN_PEAK = 60000.0           # GMT keeps skies as half floats (max 65504)
GROUND_ALBEDO = 0.25
# Mitsuba envmap local (x', y', z') = (-z, y, x) of GMT's world direction.
ENV_TO_WORLD = mi.ScalarTransform4f([[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0], [0, 0, 0, 1]])


# ── image files ───────────────────────────────────────────────────────
def write_pfm(path, img):
    """img: H x W x 3 (or H x W) float, top row first. PFM stores the bottom row first."""
    img = np.asarray(img, dtype=np.float32)
    color = img.ndim == 3
    h, w = img.shape[:2]
    with open(path, 'wb') as f:
        f.write(b'PF\n' if color else b'Pf\n')
        f.write(b'%d %d\n-1.0\n' % (w, h))
        f.write(np.ascontiguousarray(np.flipud(img)).astype('<f4').tobytes())


def encode_rgbe_three(img):
    """RGBE bytes for three.js's RGBELoader (value = byte * 2^(e-128) / 255), and the
    float image that decoder will produce from them."""
    m = img.max(axis=2)
    e = np.where(m > 1e-30, np.ceil(np.log2(np.maximum(m, 1e-30))), 0)
    scale = np.exp2(e)                                  # m / scale <= 1
    rgb = np.clip(np.round(img / scale[..., None] * 255.0), 0, 255).astype(np.uint8)
    ebyte = np.where(m > 1e-30, e + 128, 0).astype(np.int32)
    zero = ebyte <= 0
    ebyte = np.clip(ebyte, 0, 255).astype(np.uint8)
    rgb[zero] = 0
    decoded = rgb.astype(np.float64) * (np.exp2(ebyte.astype(np.float64) - 128.0) / 255.0)[..., None]
    decoded[zero] = 0
    return np.concatenate([rgb, ebyte[..., None]], axis=2), decoded


def write_sky(cache, name, img):
    rgbe, decoded = encode_rgbe_three(img)
    h, w = img.shape[:2]
    with open(os.path.join(cache, name + '.hdr'), 'wb') as f:
        f.write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y %d +X %d\n' % (h, w))
        f.write(rgbe.tobytes())          # flat scanlines (RGBELoader reads them)
    write_pfm(os.path.join(cache, name + '.pfm'), decoded)
    return decoded


# ── skies ─────────────────────────────────────────────────────────────
def equirect_dirs(w, h):
    """World direction of every texel centre in GMT's equirect convention, top row first."""
    u = (np.arange(w) + 0.5) / w
    v = (np.arange(h) + 0.5) / h
    phi = (u - 0.5) * 2 * np.pi                  # atan2(z, x)
    theta = v * np.pi                            # from +Y
    st = np.sin(theta)[:, None]
    return np.stack([np.cos(phi)[None, :] * st, np.cos(theta)[:, None] * np.ones((1, w)), np.sin(phi)[None, :] * st], axis=2)


def bake_skies(cache, sun_dir):
    os.makedirs(cache, exist_ok=True)
    write_sky(cache, 'uniform', np.ones((32, 64, 3)))

    d = equirect_dirs(SKY_W, SKY_H).reshape(-1, 3)
    # Mitsuba's sky dome is Z-up; turn its +Z onto GMT's +Y (sun_direction stays in world space).
    em = mi.load_dict({'type': 'sunsky', 'sun_direction': list(sun_dir), 'turbidity': 3.0, 'albedo': GROUND_ALBEDO,
                       'to_world': mi.ScalarTransform4f().rotate(axis=[1, 0, 0], angle=-90)})
    si = dr.zeros(mi.SurfaceInteraction3f, d.shape[0])
    si.wi = mi.Vector3f(-d[:, 0], -d[:, 1], -d[:, 2])
    val = em.eval(si)
    img = np.stack([np.array(val.x), np.array(val.y), np.array(val.z)], axis=1).reshape(SKY_H, SKY_W, 3)
    img = np.nan_to_num(np.maximum(img, 0))
    img *= SUN_PEAK / img.max()

    # Ground: a grey Lambertian floor lit by this sky (and sun): L = albedo / pi * E_horizontal.
    dirs = d.reshape(SKY_H, SKY_W, 3)
    theta = (np.arange(SKY_H) + 0.5) / SKY_H * np.pi
    d_omega = (2 * np.pi / SKY_W) * (np.pi / SKY_H) * np.sin(theta)[:, None]
    up = dirs[..., 1] > 0
    e_h = (img * (np.maximum(dirs[..., 1], 0) * d_omega * up)[..., None]).sum(axis=(0, 1))
    img[~up] = GROUND_ALBEDO / np.pi * e_h
    decoded = write_sky(cache, 'sunsky', img)
    print(f'[mitsuba] sunsky: peak {decoded.max():.0f}, zenith {decoded[0].mean(axis=0).round(3)}, '
          f'ground {decoded[-1, 0].round(3)}, horizontal irradiance {e_h.round(2)}')


# ── reference scenes ──────────────────────────────────────────────────
def bsdf_for(m):
    if m['metal']:
        return {'type': 'principled', 'base_color': {'type': 'rgb', 'value': m['albedoEff']},
                'metallic': 1.0, 'roughness': m['roughness']}
    if m['specular'] != 0:
        raise ValueError('lab: a dielectric with specular > 0 has no Mitsuba equivalent yet')
    return {'type': 'diffuse', 'reflectance': {'type': 'rgb', 'value': m['albedoEff']}}


def scene_dict(s, cache):
    w, h = s['size']
    cam = s['camera']
    d = {
        'type': 'scene',
        'integrator': {'type': 'path', 'max_depth': 9},   # GMT: 8 surface bounces
        'sensor': {
            'type': 'perspective', 'fov_axis': 'y', 'fov': cam['fovY'],
            'to_world': mi.ScalarTransform4f().look_at(origin=cam['pos'], target=cam['target'], up=[0, 1, 0]),
            'film': {'type': 'hdrfilm', 'width': w, 'height': h, 'rfilter': {'type': 'box'}, 'pixel_format': 'rgb'},
            'sampler': {'type': 'independent', 'sample_count': REF_SPP},
        },
        'ball': {'type': 'sphere', 'center': [0, 0, 0], 'radius': s['sphere']['radius'], 'bsdf': bsdf_for(s['material'])},
    }
    if s.get('sky'):
        d['sky'] = {'type': 'envmap', 'filename': os.path.join(cache, s['sky']['file'].replace('.hdr', '.pfm')),
                    'scale': s['sky']['strength'], 'to_world': ENV_TO_WORLD}
    if s.get('sun'):
        sd = s['sun']['dir']
        e = s['sun']['irradiance']
        d['sun'] = {'type': 'directional', 'direction': [-sd[0], -sd[1], -sd[2]], 'irradiance': {'type': 'rgb', 'value': [e, e, e]}}
    if s.get('sphereLight'):
        # GMT's sized light (ADR-0153): a sphere emitter of uniform radiance, black, so a ray that hits it
        # ends there as GMT's does (a shape with an emitter and no BSDF would reflect half the light).
        sl = s['sphereLight']
        L = sl['radiance']
        d['sphere_light'] = {'type': 'sphere', 'center': sl['pos'], 'radius': sl['radius'],
                             'bsdf': {'type': 'diffuse', 'reflectance': {'type': 'rgb', 'value': [0, 0, 0]}},
                             'emitter': {'type': 'area', 'radiance': {'type': 'rgb', 'value': [L, L, L]}}}
    if s.get('medium'):
        # GMT's fog (ADR-0151): a homogeneous medium filling the ball of radius `reach` around the
        # camera. A null-BSDF sphere bounds it, the sensor sits in it, and the ball's outside is in it.
        m = s['medium']
        a = m['albedoEff']
        d['integrator'] = {'type': 'volpath', 'max_depth': 9}   # medium interactions count as depth, as GMT's bounces do
        d['fog'] = {'type': 'homogeneous', 'sigma_t': m['density'], 'albedo': {'type': 'rgb', 'value': [a, a, a]},
                    'phase': {'type': 'hg', 'g': m['g']}}
        d['sensor']['medium'] = {'type': 'ref', 'id': 'fog'}
        d['fog_bounds'] = {'type': 'sphere', 'center': cam['pos'], 'radius': m['reach'], 'bsdf': {'type': 'null'},
                           'interior': {'type': 'ref', 'id': 'fog'}}
        d['ball']['exterior'] = {'type': 'ref', 'id': 'fog'}
    return d


def sphere_mask(s):
    """1 where the pixel centre's camera ray hits the sphere, top row first."""
    w, h = s['size']
    cam = s['camera']
    pos, tgt = np.array(cam['pos'], float), np.array(cam['target'], float)
    f = tgt - pos; f /= np.linalg.norm(f)
    r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r)
    u = np.cross(r, f)
    t = np.tan(np.radians(cam['fovY']) / 2)
    x = ((np.arange(w) + 0.5) / w * 2 - 1) * t * w / h
    y = (1 - (np.arange(h) + 0.5) / h * 2) * t
    rd = f[None, None, :] + x[None, :, None] * r[None, None, :] + y[:, None, None] * u[None, None, :]
    rd /= np.linalg.norm(rd, axis=2, keepdims=True)
    b = rd @ pos
    c = pos @ pos - s['sphere']['radius'] ** 2
    return ((b * b - c) > 0).astype(np.float32) * (b < 0)


def render_refs(scenes_path, out):
    os.makedirs(out, exist_ok=True)
    cache = os.path.dirname(os.path.abspath(scenes_path))
    for s in json.load(open(scenes_path)):
        key = hashlib.sha1((json.dumps(s, sort_keys=True) + mi.__version__ + str(REF_SPP)).encode()).hexdigest()[:12]
        meta_path = os.path.join(out, s['id'] + '.ref.json')
        if os.path.exists(meta_path) and json.load(open(meta_path)).get('key') == key:
            print(f'[mitsuba] {s["id"]}: cached')
            continue
        t0 = time.time()
        img = np.array(mi.render(mi.load_dict(scene_dict(s, cache))))
        write_pfm(os.path.join(out, s['id'] + '.ref.pfm'), img)
        write_pfm(os.path.join(out, s['id'] + '.mask.pfm'), sphere_mask(s))
        json.dump({'key': key, 'spp': REF_SPP, 'seconds': round(time.time() - t0, 1), 'mitsuba': mi.__version__}, open(meta_path, 'w'))
        print(f'[mitsuba] {s["id"]}: {REF_SPP} spp in {time.time() - t0:.1f}s')


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'skies':
        bake_skies(sys.argv[2], json.loads(sys.argv[3]))
    elif cmd == 'refs':
        render_refs(sys.argv[2], sys.argv[3])
    else:
        raise SystemExit('usage: mitsuba.py skies <cache> <sun_dir_json> | refs <scenes.json> <out>')
