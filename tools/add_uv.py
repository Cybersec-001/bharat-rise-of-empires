import json, struct, sys, os

def patch(path, scale=1.0, mode='box', cyl_u=0.45):
    d = open(path,'rb').read()
    magic, ver, length = struct.unpack('<III', d[:12])
    assert magic == 0x46546C67
    off = 12
    chunks = []
    while off < length:
        clen, ctype = struct.unpack('<II', d[off:off+8])
        chunks.append((ctype, d[off+8:off+8+clen]))
        off += 8 + clen
    j = json.loads(chunks[0][1].decode('utf-8'))
    bin_data = chunks[1][1] if len(chunks) > 1 else b''

    changed = False
    # append uv blocks for every primitive without TEXCOORD_0
    bin_extra = b''
    for mi, mesh in enumerate(j.get('meshes', [])):
        for pi, prim in enumerate(mesh['primitives']):
            attrs = prim['attributes']
            if 'TEXCOORD_0' in attrs:
                continue
            pos_acc = j['accessors'][attrs['POSITION']]
            nrm_acc = j['accessors'][attrs['NORMAL']] if 'NORMAL' in attrs else None
            # read positions
            def read(acc):
                bv = j['bufferViews'][acc['bufferView']]
                start = bv.get('byteOffset', 0) + acc.get('byteOffset', 0)
                n = acc['count']
                comp = {'VEC3':3,'VEC2':2,'SCALAR':1}[acc['type']]
                assert acc['componentType'] == 5126, 'only float supported'
                return struct.unpack_from('<'+'f'*(n*comp), bin_data, start)
            pos = read(pos_acc)
            nrm = read(nrm_acc) if nrm_acc else None
            n = pos_acc['count']
            uv = []
            for i in range(n):
                px, py, pz = pos[i*3:i*3+3]
                if nrm:
                    nx, ny, nz = nrm[i*3:i*3+3]
                else:
                    nx, ny, nz = 0, 1, 0
                if mode == 'cyl':
                    import math
                    ang = math.atan2(px, pz)
                    u, v = ang * cyl_u, py
                else:
                    ax, ay, az = abs(nx), abs(ny), abs(nz)
                    if ay >= ax and ay >= az:
                        u, v = px, pz
                    elif ax >= az:
                        u, v = pz, py
                    else:
                        u, v = px, py
                uv.extend([u*scale, v*scale])
            data = struct.pack('<'+'f'*len(uv), *uv)
            # align to 4
            pad = (-len(bin_extra)) % 4
            bin_extra += b'\0'*pad
            bv_index = len(j['bufferViews'])
            j['bufferViews'].append({'buffer': 0, 'byteOffset': len(bin_data) + len(bin_extra), 'byteLength': len(data), 'target': 34962})
            bin_extra += data
            acc_index = len(j['accessors'])
            j['accessors'].append({'bufferView': bv_index, 'componentType': 5126, 'count': n, 'type': 'VEC2',
                                   'min': [min(uv[0::2]), min(uv[1::2])], 'max': [max(uv[0::2]), max(uv[1::2])]})
            prim['attributes']['TEXCOORD_0'] = acc_index
            changed = True
    if not changed:
        print(path, 'already has UVs'); return
    new_bin = bin_data + bin_extra
    j['buffers'][0]['byteLength'] = len(new_bin)
    jbytes = json.dumps(j, separators=(',',':')).encode('utf-8')
    jbytes += b' ' * ((-len(jbytes)) % 4)
    new_bin += b'\0' * ((-len(new_bin)) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(jbytes) + 8 + len(new_bin))
    out += struct.pack('<II', len(jbytes), 0x4E4F534A) + jbytes
    out += struct.pack('<II', len(new_bin), 0x004E4942) + new_bin
    open(path,'wb').write(out)
    print(path, 'patched, +%d bytes' % len(bin_extra))

patch('assets/sculta_pillar.glb', 1.0, 'cyl', 0.55)
patch('assets/sculta_well.glb', 1.0, 'cyl', 0.55)
patch('assets/sculta_gate.glb', 1.0)
patch('assets/sculta_wall.glb', 1.0)
patch('assets/sword.glb', 1.0)
