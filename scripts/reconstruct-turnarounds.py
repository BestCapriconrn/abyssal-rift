"""Reconstruct colored, articulated voxel meshes from four turnaround images.

Usage: python reconstruct-turnarounds.py <turnaround-folder> <output-folder>
Requires Pillow and NumPy. The source PNGs stay outside the shipped game.
"""
import argparse
import gzip
import json
from collections import deque
from pathlib import Path
import struct

import numpy as np
from PIL import Image, ImageFilter

VOXEL = 1 / 16
FACES = (
    ((1, 0, 0), ((1, 0, 0), (1, 1, 0), (1, 1, 1), (1, 0, 1))),
    ((-1, 0, 0), ((0, 0, 1), (0, 1, 1), (0, 1, 0), (0, 0, 0))),
    ((0, 1, 0), ((0, 1, 1), (1, 1, 1), (1, 1, 0), (0, 1, 0))),
    ((0, -1, 0), ((0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1))),
    ((0, 0, 1), ((1, 0, 1), (1, 1, 1), (0, 1, 1), (0, 0, 1))),
    ((0, 0, -1), ((0, 0, 0), (0, 1, 0), (1, 1, 0), (1, 0, 0))),
)


def silhouette(image):
    rgb = np.asarray(image)
    return (rgb.min(axis=2) < 231) & ((rgb.max(axis=2) - rgb.min(axis=2) > 9) | (rgb.max(axis=2) < 224))


def source_views(path):
    page = Image.open(path).convert('RGB')
    views = []
    for idx in range(4):
        shot = page.crop((idx * page.width // 4, 0, (idx + 1) * page.width // 4, page.height))
        binary = silhouette(shot)
        ys = np.flatnonzero(binary.sum(axis=1) > 5)
        if not len(ys):
            raise ValueError(f'No foreground found in {path.name}, panel {idx + 1}')
        lo, hi = int(ys[0]), int(ys[-1] + 1)
        # Match the torso center across views even when an accessory changes the silhouette width.
        rows = binary[lo + (hi-lo)//5:hi-(hi-lo)//5]
        centers = [(cols[0] + cols[-1]) / 2 for row in rows if len(cols := np.flatnonzero(row))]
        center = float(np.median(centers)) if centers else shot.width / 2
        core_center = .82 * center + .18 * (shot.width-1)/2
        views.append((shot, lo, hi, core_center))
    return views


def sample_view(view, width, height, flip=False):
    shot, lo, hi, center = view
    scale = (hi-lo) / height
    direction = -1 if flip else 1
    left = center - direction * width * scale / 2
    sampled = shot.transform((width, height), Image.Transform.AFFINE,
                             (direction*scale, 0, left, 0, scale, lo),
                             Image.Resampling.BICUBIC, fillcolor=(255, 255, 255))
    mask = silhouette(sampled)[::-1].T.copy()
    rgb = np.asarray(sampled)[::-1].transpose(1, 0, 2).copy()
    # The background can peek through a side profile at a reconstructed joint.
    # Extend the nearest paint into that seam without extending the silhouette.
    painted = mask.copy()
    for _ in range(4):
        for axis in (0, 1):
            for shift in (-1, 1):
                open_edge = [slice(None), slice(None)]
                open_edge[axis] = 0 if shift == 1 else -1
                neighboring = np.roll(painted, shift, axis=axis)
                neighboring[tuple(open_edge)] = False
                missing = ~painted & neighboring
                rgb[missing] = np.roll(rgb, shift, axis=axis)[missing]
                painted[missing] = True
    margin = np.asarray(Image.fromarray(mask).filter(ImageFilter.MaxFilter(3)))
    for offset in range(1, width-1):
        mask_row = ~mask[offset] & mask[offset-1] & mask[offset+1]
        mask[offset, mask_row] = True
    return rgb, mask, margin, painted


def components(occupied):
    remaining = set(map(tuple, np.argwhere(occupied)))
    groups = []
    while remaining:
        start = remaining.pop()
        group = [start]
        queue = deque([start])
        while queue:
            x, y, z = queue.popleft()
            for point in ((x+1,y,z),(x-1,y,z),(x,y+1,z),(x,y-1,z),(x,y,z+1),(x,y,z-1)):
                if point in remaining:
                    remaining.remove(point)
                    group.append(point)
                    queue.append(point)
        groups.append(group)
    return sorted(groups, key=len, reverse=True)


def reconstruct(path):
    name = path.stem.removesuffix('_4view')
    kind = name.split('_')[0]
    animal = kind == 'pet'
    floating = name.startswith(('summon_01','mob_05'))
    height = {'boss': 42, 'hero': 34, 'npc': 31, 'pet': 23, 'mob': 32, 'summon': 32}[kind]
    views = source_views(path)
    ratio = [v[0].width / (v[2]-v[1]) for v in views]
    width = max(17, min(60, int(max(ratio[0],ratio[3]) * height + 4)))
    depth = max(15, min(56, int(max(ratio[1:3]) * height + 4)))
    front, back = sample_view(views[0], width, height), sample_view(views[3], width, height, True)
    right, left = sample_view(views[1], depth, height, True), sample_view(views[2], depth, height)
    x, y, z = np.indices((width, height, depth))
    f, b = front[1][x,y], back[1][x,y]
    r, l = right[1][z,y], left[1][z,y]
    # Both orthogonal axes must agree. The opposing view can disagree by one voxel.
    occ = ((f & back[2][x,y]) | (b & front[2][x,y])) & ((r & left[2][z,y]) | (l & right[2][z,y]))
    for row in range(height):
        # Independent props can appear from a single direction, so admit only a thin extension.
        silhouette_x = np.where(f[:,row,0] | b[:,row,0])[0]
        silhouette_z = np.where(r[0,row,:] | l[0,row,:])[0]
        if not len(silhouette_x) or not len(silhouette_z):
            continue
        cx, cz = (min(silhouette_x)+max(silhouette_x))/2, (min(silhouette_z)+max(silhouette_z))/2
        rx, rz = max(2, (max(silhouette_x)-min(silhouette_x))/2), max(2, (max(silhouette_z)-min(silhouette_z))/2)
        ellipse = ((x[:,row,:]-cx)/rx)**2 + ((z[:,row,:]-cz)/rz)**2
        if not floating:
            occ[:,row,:] &= ellipse < (1.58 if kind == 'boss' else 1.48)
    groups = components(occ)
    if not groups:
        raise ValueError(f'No volume reconstructed for {name}')
    for group in groups:
        if len(group) < max(3, len(groups[0]) * .002):
            gx, gy, gz = np.asarray(group).T
            occ[gx,gy,gz] = False
    points = np.argwhere(occ)
    low, high = points.min(axis=0), points.max(axis=0) + 1
    cx = (low[0]+high[0])/2
    cz = (low[2]+high[2])/2
    if not animal and not floating:
        middle = points[(points[:,1] >= height*.41) & (points[:,1] <= height*.72)]
        if len(middle):
            cx, cz = np.percentile(middle[:,[0,2]], 50, axis=0) + .5
    span_x = high[0]-low[0]
    span_z = high[2]-low[2]

    labels = np.zeros(occ.shape, dtype=np.uint8)
    root = (cx, low[1], cz)
    pivot = {'Torso': (cx, height*.38, cz)}
    parents = {}
    names = ['Torso']

    def part(part_name, region, position, parent='Torso'):
        chosen = region & occ & (labels == 0)
        if np.count_nonzero(chosen) < 4:
            return
        labels[chosen] = len(names)
        names.append(part_name)
        pivot[part_name] = position
        parents[part_name] = parent

    if animal:
        part('Tail', (z < cz - span_z*.29) & (y > height*.31), (cx,height*.49,cz-span_z*.27))
        part('Head', (z > cz+span_z*.17) & (y > height*.35), (cx,height*.52,cz+span_z*.17))
        for side, s in [('R', -1), ('L', 1)]:
            for key, along in [('Arm', 1), ('Leg', -1)]:
                part(f'{key}_{side}', (s*(x-cx) >= -0.5) & (along*(z-cz) >= 0) & (y < height*.31),
                     (cx+s*span_x*.19,height*.31,cz+along*span_z*.20))
    elif floating:
        part('Head', y > height*.65, (cx,height*.65,cz))
        if kind == 'summon':
            for side, s in [('R', -1), ('L', 1)]:
                part(f'Arm_{side}', (s*(x-cx)>span_x*.15) & (y < height*.62) & (y > height*.27), (cx+s*span_x*.10,height*.47,cz))
    else:
        neck = height * (.59 if kind != 'boss' else .65)
        shoulder = neck - height*.065
        hips = height * (.20 if kind in ('npc','hero') else .25)
        if kind == 'boss' and not name.startswith('boss_01'):
            part('BackHalo', (y > height*.57) & (z < cz - span_z*.19), (cx,height*.69,cz-span_z*.19))
        part('Head', y >= neck, (cx,neck,cz))
        for side, sign in [('R', -1), ('L', 1)]:
            part(f'Arm_{side}', (sign*(x-cx) > span_x*.20) & (y > hips*.73) & (y < neck),
                 (cx+sign*span_x*.20,shoulder,cz))
            part(f'Leg_{side}', (sign*(x-cx)>=-.5) & (y <= hips),
                 (cx+sign*span_x*.12,hips,cz),'Root')

    return name, kind, occ, labels, names, pivot, parents, root, (front, back, right, left), floating, high[1]-low[1]


def mesh_buffers(occ, labels, part, pivot, colors):
    subset = occ & (labels == part)
    positions, normals, rgb, indices = [], [], [], []
    front, back, right, left = colors
    for normal, corners in FACES:
        nx, ny, nz = normal
        axis = next(i for i, n in enumerate(normal) if n)
        direction = normal[axis]
        offset = np.roll(subset, -direction, axis=axis)
        cap = [slice(None)] * 3
        cap[axis] = -1 if direction > 0 else 0
        offset[tuple(cap)] = False
        coord = np.argwhere(subset & ~offset)
        if not len(coord):
            continue
        x, y, z = coord.T
        chosen = (right if nx > 0 else left) if nx else (front if nz > 0 else back)
        u = z if nx else x
        if ny:
            facing = z >= occ.shape[2] / 2
            axial = np.where(facing[:,None], front[0][x,y], back[0][x,y]).astype(np.float32)
            profile = np.where((x >= occ.shape[0]/2)[:,None], right[0][z,y], left[0][z,y]).astype(np.float32)
            color = axial * .64 + profile * .36
        else:
            alternate = (left if nx > 0 else right) if nx else (back if nz > 0 else front)
            color = np.where(chosen[3][u,y,None], chosen[0][u,y], alternate[0][u,y]).astype(np.float32)
        # Cut faces at joints are dark interior material rather than a second copy of the illustration.
        neighbor = coord + normal
        inside = np.all((neighbor >= 0) & (neighbor < occ.shape), axis=1)
        seam = np.zeros(len(coord), dtype=bool)
        seam[inside] = occ[tuple(neighbor[inside].T)]
        color[seam] *= .61
        color = np.clip((color + 4) / 255, 0, 1)
        linear = np.where(color <= .04045, color / 12.92, ((color+.055)/1.055)**2.4)
        start = sum(len(a) for a in positions)
        verts = (coord[:,None,:] + np.asarray(corners)[None,:,:] - pivot) * VOXEL
        positions.append(verts.reshape(-1,3).astype('<f4'))
        normals.append(np.tile(np.asarray(normal, dtype=np.int8) * 127, (len(coord)*4,1)))
        rgb.append(np.c_[np.repeat(np.round(linear*255).astype('u1'), 4, axis=0), np.full(len(coord)*4,255,dtype='u1')])
        indices.append((np.arange(start, start+len(coord)*4, 4)[:,None] + (0,1,2,0,2,3)).ravel())
    return tuple(np.concatenate(arrays) for arrays in (positions,normals,rgb,indices))


def export_model(result, folder):
    name, kind, occ, labels, names, pivots, parents, root, colors, floating, height = result
    chunks = bytearray()
    views, accessors, nodes, meshes = [], [], [{'name':'Root','children':[]}], []
    node_ids = {'Root': 0, **{part:i+1 for i, part in enumerate(names)}}

    def accessor(array, component, shape, target, normalized=False, stride=None):
        chunks.extend(b'\0' * (-len(chunks) % 4))
        data = array.tobytes()
        view = {'buffer':0, 'byteOffset':len(chunks), 'byteLength':len(data), 'target':target}
        if stride:
            view['byteStride'] = stride
        views.append(view)
        chunks.extend(data)
        acc = {'bufferView':len(views)-1,'componentType':component,'count':len(array),'type':shape}
        if normalized:
            acc['normalized'] = True
        if component == 5126:
            acc.update(min=array.min(axis=0).tolist(), max=array.max(axis=0).tolist())
        accessors.append(acc)
        return len(accessors)-1

    triangles = 0
    for index, part in enumerate(names):
        parent = parents.get(part, 'Root')
        p = np.asarray(pivots[part])
        translation = (p - np.asarray(pivots.get(parent, root))) * VOXEL
        pos, normal, color, inds = mesh_buffers(occ, labels, index, p, colors)
        padded = np.c_[normal, np.zeros(len(normal), dtype='i1')]
        primitive = {'attributes':{
            'POSITION': accessor(pos,5126,'VEC3',34962),
            'NORMAL': accessor(padded,5120,'VEC3',34962,True,4),
            'COLOR_0': accessor(color,5121,'VEC4',34962,True)},
            'indices':accessor(inds.astype('<u2' if len(pos)<65536 else '<u4'),5123 if len(pos)<65536 else 5125,'SCALAR',34963),
            'material':0}
        triangles += len(inds)//3
        nodes.append({'name':part,'mesh':len(meshes),'translation':translation.tolist(),'children':[]})
        meshes.append({'name':part,'primitives':[primitive]})
        nodes[node_ids[parent]]['children'].append(index+1)

    if kind in ('hero','mob','boss') and 'Arm_R' in node_ids:
        arm = node_ids['Arm_R']
        nodes[arm]['children'].append(len(nodes))
        # Child of the arm, just ahead of the hand. Projectiles never use the head as the muzzle.
        nodes.append({'name':'WeaponSocket','translation':[.02,-height*VOXEL*.16,.16]})
    for node in nodes:
        if node.get('children') == []:
            node.pop('children')
    chunks.extend(b'\0' * (-len(chunks) % 4))
    doc = {'asset':{'version':'2.0','generator':'Abyssal Rift turnaround voxel reconstruction'},
           'extensionsUsed':['KHR_mesh_quantization'],'extensionsRequired':['KHR_mesh_quantization'],
           'scene':0,'scenes':[{'nodes':[0]}],'nodes':nodes,'meshes':meshes,'accessors':accessors,
           'materials':[{'name':'PaintedMicrovoxel','pbrMetallicRoughness':{'metallicFactor':.03,'roughnessFactor':.86}}],
           'bufferViews':views,'buffers':[{'byteLength':len(chunks)}]}
    descriptor = json.dumps(doc,separators=(',',':')).encode()
    descriptor += b' ' * (-len(descriptor) % 4)
    glb = struct.pack('<4sII',b'glTF',2,28+len(descriptor)+len(chunks))
    glb += struct.pack('<I4s',len(descriptor),b'JSON') + descriptor
    glb += struct.pack('<I4s',len(chunks),b'BIN\0') + chunks
    (folder / f'{name}.glb').write_bytes(glb)
    (folder / f'{name}.glb.gz').write_bytes(gzip.compress(glb, compresslevel=9, mtime=0))
    return {'file':f'{name}.glb','height':height*VOXEL,'parts':names,'triangles':triangles,'floating':floating}


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source', type=Path)
    cli.add_argument('output', type=Path)
    cli.add_argument('--match', default='')
    args = cli.parse_args()
    args.output.mkdir(exist_ok=True, parents=True)
    manifest = {}
    for file in sorted(args.source.rglob('*_4view.png')):
        if args.match and args.match not in file.name:
            continue
        manifest[file.stem.removesuffix('_4view')] = export_model(reconstruct(file), args.output)
        print(file.stem, manifest[file.stem.removesuffix('_4view')]['triangles'], flush=True)
    if not args.match and len(manifest) != 28:
        raise ValueError(f'Expected 28 turnaround sheets, found {len(manifest)}')
    (args.output / 'actors.json').write_text(json.dumps(manifest, indent=2)+'\n', encoding='utf-8')
