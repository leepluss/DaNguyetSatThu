#!/usr/bin/env node
'use strict';
const path = require('path');
const fs = require('fs');
const { createRequire } = require('module');

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  if (i >= 0 && i + 1 < process.argv.length) return process.argv[i + 1];
  return fallback;
}

const projectRoot = path.resolve(__dirname, '..', '..');
const depsDir = arg('deps', process.env.GLTF_TOOLS_DIR);
const weaponsDir = arg('weapons');
const outDir = path.resolve(arg('out', path.join(projectRoot, 'public', 'assets', 'enemies')));
const configPath = path.resolve(arg('config', path.join(__dirname, 'enemies.config.json')));
const only = arg('only') ? arg('only').split(',').map((s) => s.trim()).filter(Boolean) : null;

if (!depsDir) {
  console.error('Thiếu tham số --deps. Xem tools/enemies/README.md');
  process.exit(1);
}

const req = createRequire(path.join(path.resolve(depsDir), 'package.json'));
const { NodeIO } = req('@gltf-transform/core');
const { prune, dedup, resample, unpartition, mergeDocuments, getBounds } = req('@gltf-transform/functions');

const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

function sourceDirOf(name, a) {
  const key = a.sourceArg || 'chars';
  const dir = arg(key);
  if (!dir) throw new Error(`${name}: thiếu tham số --${key}`);
  return dir;
}

function convertFbx(file) {
  const { execFileSync } = require('child_process');
  const plat = { win32: 'Windows_NT', darwin: 'Darwin', linux: 'Linux' }[process.platform];
  const exe = path.join(path.resolve(depsDir), 'node_modules', 'fbx2gltf', 'bin', plat,
    process.platform === 'win32' ? 'FBX2glTF.exe' : 'FBX2glTF');
  if (!fs.existsSync(exe)) throw new Error(`Không thấy FBX2glTF tại ${exe}. Cài gói fbx2gltf vào thư mục --deps.`);
  const workDir = path.resolve(arg('work', path.join(path.resolve(depsDir), '..', 'fbx-work')));
  fs.mkdirSync(workDir, { recursive: true });
  const outBase = path.join(workDir, path.basename(file, path.extname(file)));
  execFileSync(exe, ['--binary', '--input', file, '--output', outBase], { stdio: 'ignore' });
  return outBase + '.glb';
}

async function loadImage(file, maxSize, format) {
  const sharp = req('sharp');
  let img = sharp(file).resize(maxSize, maxSize, { fit: 'inside', withoutEnlargement: true });
  img = format === 'jpeg' ? img.jpeg({ quality: 85 }) : img.png({ compressionLevel: 9 });
  return { data: new Uint8Array(await img.toBuffer()), mime: format === 'jpeg' ? 'image/jpeg' : 'image/png' };
}

async function applyTextures(doc, srcDir, t) {
  const maxSize = t.maxSize || 1024;
  const mk = async (rel, format, name) => {
    const { data, mime } = await loadImage(path.join(srcDir, rel), maxSize, format);
    return doc.createTexture(name).setImage(data).setMimeType(mime)
      .setURI(name + (mime === 'image/jpeg' ? '.jpg' : '.png'));
  };
  const base = t.baseColor ? await mk(t.baseColor, 'jpeg', 'baseColor') : null;
  const normal = t.normal ? await mk(t.normal, t.normalFormat || 'png', 'normal') : null;
  for (const m of doc.getRoot().listMaterials()) {
    if (base) m.setBaseColorTexture(base).setBaseColorFactor([1, 1, 1, 1]);
    if (normal) m.setNormalTexture(normal);
    m.setMetallicFactor(t.metallic ?? 0).setRoughnessFactor(t.roughness ?? 0.9);
    m.setMetallicRoughnessTexture(null).setEmissiveTexture(null).setOcclusionTexture(null);
  }
}

async function recolorTextures(doc, spec) {
  const sharp = req('sharp');
  const done = new Set();
  for (const m of doc.getRoot().listMaterials()) {
    const tex = m.getBaseColorTexture();
    if (!tex || done.has(tex)) continue;
    done.add(tex);
    const opts = {};
    for (const k of ['saturation', 'hue', 'brightness', 'lightness']) if (typeof spec[k] === 'number') opts[k] = spec[k];
    const out = await sharp(Buffer.from(tex.getImage())).modulate(opts).png({ compressionLevel: 9 }).toBuffer();
    tex.setImage(new Uint8Array(out)).setMimeType('image/png');
  }
}

function deriveClip(doc, name, spec) {
  const root = doc.getRoot();
  const src = root.listAnimations().find((x) => x.getName() === spec.from);
  if (!src) throw new Error(`Không có clip ${spec.from} để tạo ${name}`);
  const start = spec.start || 0, end = typeof spec.end === 'number' ? spec.end : clipDuration(src), fps = spec.fps || 30;
  const n = Math.max(2, Math.round((end - start) * fps) + 1);
  const fwd = [];
  for (let i = 0; i < n; i++) fwd.push(start + ((end - start) * i) / (n - 1));
  const base = spec.reverse ? fwd.slice().reverse() : fwd;
  const sampleTimes = spec.pingpong ? base.concat(base.slice(0, -1).reverse()) : base;
  const outTimes = sampleTimes.map((_, i) => (i * (end - start)) / (n - 1));
  const buffer = root.listBuffers()[0];
  const anim = doc.createAnimation(name);
  const input = doc.createAccessor().setType('SCALAR').setArray(new Float32Array(outTimes)).setBuffer(buffer);
  for (const ch of src.listChannels()) {
    const size = ch.getSampler().getOutput().getElementSize();
    const vals = new Float32Array(sampleTimes.length * size);
    sampleTimes.forEach((t, i) => vals.set(sampleChannel(ch, t), i * size));
    const out = doc.createAccessor().setType(size === 4 ? 'VEC4' : 'VEC3').setArray(vals).setBuffer(buffer);
    const sampler = doc.createAnimationSampler().setInput(input).setOutput(out).setInterpolation('LINEAR');
    anim.addSampler(sampler).addChannel(doc.createAnimationChannel()
      .setTargetNode(ch.getTargetNode()).setTargetPath(ch.getTargetPath()).setSampler(sampler));
  }
  return anim;
}

function quatToMat(t, q, s) {
  const [x, y, z, w] = q;
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  return [
    (1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0,
    (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0,
    (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ];
}
function eulerDegToQuat(deg) {
  const [x, y, z] = deg.map((d) => (d * Math.PI) / 360);
  const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
  return [
    sx * cy * cz - cx * sy * sz,
    cx * sy * cz + sx * cy * sz,
    cx * cy * sz - sx * sy * cz,
    cx * cy * cz + sx * sy * sz,
  ];
}

function mul(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let v = 0;
    for (let k = 0; k < 4; k++) v += a[k * 4 + r] * b[c * 4 + k];
    o[c * 4 + r] = v;
  }
  return o;
}

function sampleChannel(ch, t) {
  const sampler = ch.getSampler();
  const times = sampler.getInput().getArray();
  const out = sampler.getOutput().getArray();
  const n = sampler.getOutput().getElementSize();
  const cubic = sampler.getInterpolation() === 'CUBICSPLINE';
  const stride = cubic ? n * 3 : n;
  const off = cubic ? n : 0;
  const get = (i) => Array.from(out.slice(i * stride + off, i * stride + off + n));
  if (t <= times[0]) return get(0);
  if (t >= times[times.length - 1]) return get(times.length - 1);
  let i = 0;
  while (i < times.length - 2 && times[i + 1] < t) i++;
  const a = get(i), b = get(i + 1);
  if (sampler.getInterpolation() === 'STEP') return a;
  const u = (t - times[i]) / (times[i + 1] - times[i]);
  if (n === 4) {
    const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    const sb = dot < 0 ? -1 : 1;
    const r = a.map((v, k) => v * (1 - u) + b[k] * sb * u);
    const len = Math.hypot(...r);
    return r.map((v) => v / len);
  }
  return a.map((v, k) => v * (1 - u) + b[k] * u);
}

function clipDuration(anim) {
  let d = 0;
  for (const s of anim.listSamplers()) {
    const arr = s.getInput().getArray();
    d = Math.max(d, arr[arr.length - 1]);
  }
  return d;
}

function worldMatrix(node, anim, t, parentOf) {
  const chans = new Map();
  for (const ch of anim ? anim.listChannels() : []) {
    const tn = ch.getTargetNode();
    if (!tn) continue;
    if (!chans.has(tn)) chans.set(tn, {});
    chans.get(tn)[ch.getTargetPath()] = ch;
  }
  const chain = [];
  for (let n = node; n; n = parentOf.get(n)) chain.unshift(n);
  let m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const n of chain) {
    const c = chans.get(n) || {};
    const tr = c.translation ? sampleChannel(c.translation, t) : n.getTranslation();
    const ro = c.rotation ? sampleChannel(c.rotation, t) : n.getRotation();
    const sc = c.scale ? sampleChannel(c.scale, t) : n.getScale();
    m = mul(m, quatToMat(tr, ro, sc));
  }
  return m;
}

function transformPoint(m, p) {
  return [
    m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
  ];
}

function skinnedBounds(root, anim, t, parentOf) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const add = (p) => { for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); } };
  for (const node of root.listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    let inHand = false;
    for (let p = parentOf.get(node); p; p = parentOf.get(p)) if (/^handslot/i.test(p.getName())) inHand = true;
    if (inHand) continue;
    const skin = node.getSkin();
    let jm = null;
    if (skin) {
      const ibm = skin.getInverseBindMatrices();
      jm = skin.listJoints().map((j, i) => mul(worldMatrix(j, anim, t, parentOf), ibm ? ibm.getElement(i, []) : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    }
    const nodeM = skin ? null : worldMatrix(node, null, 0, parentOf);
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      const jo = prim.getAttribute('JOINTS_0'), we = prim.getAttribute('WEIGHTS_0');
      const p = [], j = [], w = [];
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, p);
        if (!jm || !jo || !we) { add(nodeM ? transformPoint(nodeM, p) : p); continue; }
        jo.getElement(i, j);
        we.getElement(i, w);
        const out = [0, 0, 0];
        for (let k = 0; k < 4; k++) {
          if (!w[k]) continue;
          const q = transformPoint(jm[j[k]], p);
          out[0] += q[0] * w[k]; out[1] += q[1] * w[k]; out[2] += q[2] * w[k];
        }
        add(out);
      }
    }
  }
  return { min, max };
}

function unifySkins(root) {
  const skins = root.listSkins();
  if (skins.length < 2) return 0;
  const sig = (s) => {
    const ibm = s.getInverseBindMatrices();
    return s.listJoints().map((j, i) => (ibm ? ibm.getElement(i, []).map((v) => v.toFixed(4)).join(',') : '') + '@' + root.listNodes().indexOf(j)).join('|');
  };
  const first = new Map();
  let n = 0;
  for (const s of skins) {
    const k = sig(s);
    if (!first.has(k)) { first.set(k, s); continue; }
    for (const node of root.listNodes()) if (node.getSkin() === s) { node.setSkin(first.get(k)); n++; }
  }
  return n;
}

function fixSkeletonRoots(root) {
  const parentOf = new Map();
  for (const n of root.listNodes()) for (const c of n.listChildren()) parentOf.set(c, n);
  const chain = (n) => { const a = []; for (let x = n; x; x = parentOf.get(x)) a.unshift(x); return a; };
  let fixed = 0;
  for (const s of root.listSkins()) {
    const paths = s.listJoints().map(chain);
    let common = null;
    for (let i = 0; paths.every((p) => i < p.length && p[i] === paths[0][i]); i++) common = paths[0][i];
    const sk = s.getSkeleton();
    if (!sk || paths.every((p) => p.includes(sk))) continue;
    if (common) { s.setSkeleton(common); fixed++; }
  }
  return fixed;
}

function encodePng(w, h, rgba) {
  const zlib = require('zlib');
  const crcTable = [];
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
  const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

function bakePalette(doc, name) {
  const root = doc.getRoot();
  const flat = root.listMaterials().filter((m) => !m.getBaseColorTexture());
  if (flat.length < 1) return 0;
  const cell = 4, cols = 8;
  const rows = Math.ceil(flat.length / cols);
  const w = cell * cols;
  let h = 1; while (h < rows * cell) h *= 2;
  const rgba = Buffer.alloc(w * h * 4);
  const toSrgb = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
  const uvOf = new Map();
  flat.forEach((m, i) => {
    const c = m.getBaseColorFactor();
    const cx = (i % cols) * cell, cy = Math.floor(i / cols) * cell;
    for (let y = cy; y < cy + cell; y++) for (let x = cx; x < cx + cell; x++) {
      const o = (y * w + x) * 4;
      rgba[o] = toSrgb(c[0]); rgba[o + 1] = toSrgb(c[1]); rgba[o + 2] = toSrgb(c[2]); rgba[o + 3] = 255;
    }
    uvOf.set(m, [(cx + cell / 2) / w, (cy + cell / 2) / h]);
  });
  const buffer = root.listBuffers()[0];
  const tex = doc.createTexture(`${name}_palette`).setImage(new Uint8Array(encodePng(w, h, rgba)))
    .setMimeType('image/png').setURI(`${name}_palette.png`);
  const mat = doc.createMaterial(`${name}_palette`).setBaseColorTexture(tex).setBaseColorFactor([1, 1, 1, 1])
    .setMetallicFactor(0).setRoughnessFactor(1);
  for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
    const uv = uvOf.get(prim.getMaterial());
    if (!uv) continue;
    const n = prim.getAttribute('POSITION').getCount();
    const arr = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { arr[i * 2] = uv[0]; arr[i * 2 + 1] = uv[1]; }
    prim.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(arr).setBuffer(buffer));
    prim.setMaterial(mat);
  }
  return flat.length;
}

function worldPos(node, anim, t, parentOf) {
  const m = worldMatrix(node, anim, t, parentOf);
  return [m[12], m[13], m[14]];
}

function estimateStrikeAt(anim, slotNodes, parentOf) {
  const nodes = Array.isArray(slotNodes) ? slotNodes : [slotNodes];
  const dur = clipDuration(anim);
  const steps = 120;
  const speed = [];
  let prev = null;
  for (let i = 0; i <= steps; i++) {
    const ps = nodes.map((nd) => worldPos(nd, anim, (dur * i) / steps, parentOf));
    speed.push(prev ? Math.max(...ps.map((p, k) => Math.hypot(p[0] - prev[k][0], p[1] - prev[k][1], p[2] - prev[k][2]))) : 0);
    prev = ps;
  }
  let peak = 0, peakI = Math.round(steps / 2);
  for (let i = Math.ceil(steps * 0.1); i <= Math.floor(steps * 0.9); i++) {
    if (speed[i] > peak) { peak = speed[i]; peakI = i; }
  }
  let endI = peakI;
  while (endI < steps && speed[endI + 1] >= peak * 0.3) endI++;
  return Math.round((endI / steps) * 100) / 100;
}

function meshCenter(node) {
  const pos = node.getMesh().listPrimitives()[0].getAttribute('POSITION');
  const min = pos.getMin([]), max = pos.getMax([]);
  return min.map((v, i) => (v + max[i]) / 2);
}

function triCount(doc) {
  let tris = 0;
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
    const idx = p.getIndices();
    tris += (idx ? idx.getCount() : p.getAttribute('POSITION').getCount()) / 3;
  }
  return tris;
}

async function main() {
  const io = new NodeIO();
  fs.mkdirSync(outDir, { recursive: true });
  const manifestPath = path.join(outDir, 'manifest.json');
  const manifest = only && fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : { version: config.manifestVersion, archetypes: {} };
  const report = [];

  for (const [name, a] of Object.entries(config.archetypes)) {
    if (only && !only.includes(name)) continue;
    const srcDir = sourceDirOf(name, a);
    let srcFile = path.join(srcDir, a.source);
    if (/\.fbx$/i.test(srcFile)) srcFile = convertFbx(srcFile);
    const doc = await io.read(srcFile);
    const root = doc.getRoot();
    const scene = root.getDefaultScene() || root.listScenes()[0];

    if (a.clipPrefix) for (const anim of root.listAnimations()) {
      if (anim.getName().startsWith(a.clipPrefix)) anim.setName(anim.getName().slice(a.clipPrefix.length));
    }
    for (const [dn, spec] of Object.entries(a.derivedClips || {})) deriveClip(doc, dn, spec);
    if (a.textures) await applyTextures(doc, srcDir, a.textures);

    for (const dn of a.dropNodes || []) {
      const nd = root.listNodes().find((n) => n.getName() === dn);
      if (!nd) throw new Error(`${name}: không có node ${dn} để bỏ`);
      nd.dispose();
    }
    const skinsMerged = unifySkins(root);
    const rootsFixed = fixSkeletonRoots(root);
    const paletteColors = a.palette ? bakePalette(doc, name) : 0;
    if (a.recolor) await recolorTextures(doc, a.recolor);

    let b;
    if (a.measure === 'skinned') {
      const pOf = new Map();
      for (const n of root.listNodes()) for (const c of n.listChildren()) pOf.set(c, n);
      const idle = root.listAnimations().find((x) => x.getName() === a.clips.idle) || null;
      b = skinnedBounds(root, idle, 0, pOf);
    } else b = getBounds(scene);
    const rawHeight = b.max[1] - b.min[1];
    const eyes = root.listNodes().find((n) => /_Eyes$/.test(n.getName()) && n.getMesh());
    const head = root.listNodes().find((n) => /_(Head|Skull)$/.test(n.getName()) && n.getMesh());
    const facingZ = eyes && head ? Math.sign(meshCenter(eyes)[2] - meshCenter(head)[2]) : 0;

    const keep = new Set(Object.values(a.clips));
    for (const ac of Object.values(a.attackClips || {})) {
      for (const k of ['windup', 'strike', 'recover']) if (ac[k]) keep.add(ac[k]);
    }
    for (const anim of root.listAnimations()) {
      if (keep.has(anim.getName())) continue;
      for (const s of anim.listSamplers()) {
        const ins = s.getInput(), outs = s.getOutput();
        s.dispose();
        for (const acc of [ins, outs]) if (acc && acc.listParents().every((p) => p === root)) acc.dispose();
      }
      for (const c of anim.listChannels()) c.dispose();
      anim.dispose();
    }
    const missing = [...keep].filter((c) => !root.listAnimations().some((x) => x.getName() === c));
    if (missing.length) throw new Error(`${name}: không tìm thấy clip ${missing.join(', ')}`);

    for (const w of a.weapons || []) {
      const wDir = w.dirArg ? arg(w.dirArg) : weaponsDir;
      if (!wDir) throw new Error(`${name}: thiếu tham số --${w.dirArg || 'weapons'}`);
      const wdoc = await io.read(path.join(wDir, w.file));
      const wScene = wdoc.getRoot().listScenes()[0];
      const map = mergeDocuments(doc, wdoc);
      const slot = root.listNodes().find((n) => n.getName() === w.slot);
      if (!slot) throw new Error(`${name}: không có xương ${w.slot}`);
      for (const wn of wScene.listChildren()) {
        const copy = map.get(wn);
        copy.setName(`${path.basename(w.file, path.extname(w.file))}_${w.slot.replace('.', '_')}`);
        if (w.translation) copy.setTranslation(w.translation);
        if (w.rotationDeg) copy.setRotation(eulerDegToQuat(w.rotationDeg));
        if (w.scale !== undefined) copy.setScale(Array.isArray(w.scale) ? w.scale : [w.scale, w.scale, w.scale]);
        slot.addChild(copy);
      }
      for (const s of root.listScenes()) if (s !== scene) s.dispose();
    }
    root.setDefaultScene(scene);

    const parentOf = new Map();
    for (const n of root.listNodes()) for (const c of n.listChildren()) parentOf.set(c, n);
    const attackAnim = root.listAnimations().find((x) => x.getName() === a.clips.attack);
    const slotNames = [].concat(a.strikeSlot || 'handslot.r');
    const slotNodes = slotNames.map((s) => {
      const nd = root.listNodes().find((n) => n.getName() === s);
      if (!nd) throw new Error(`${name}: không có xương ${s}`);
      return nd;
    });
    const slotArg = slotNodes.length === 1 ? slotNodes[0] : slotNodes;
    const strikeAt = typeof a.strikeAt === 'number' ? a.strikeAt : estimateStrikeAt(attackAnim, slotArg, parentOf);

    let attackClips;
    if (a.attackClips) {
      attackClips = {};
      const cache = new Map();
      for (const [id, ac] of Object.entries(a.attackClips)) {
        const entry = { windup: ac.windup || ac.strike, strike: ac.strike, recover: ac.recover || ac.strike };
        if (typeof ac.strikeAt === 'number') entry.strikeAt = ac.strikeAt;
        else {
          if (!cache.has(ac.strike)) {
            const an = root.listAnimations().find((x) => x.getName() === ac.strike);
            cache.set(ac.strike, estimateStrikeAt(an, slotArg, parentOf));
          }
          entry.strikeAt = cache.get(ac.strike);
        }
        attackClips[id] = entry;
      }
    }

    await doc.transform(dedup(), resample({ tolerance: 1e-4 }), prune({ keepLeaves: true }), unpartition());

    const outFile = path.join(outDir, `${name}.glb`);
    await io.write(outFile, doc);

    const scale = Math.round((a.targetHeight / rawHeight) * 1000) / 1000;
    const clips = {
      idle: a.clips.idle,
      move: a.clips.move,
      windup: a.clips.attack,
      strike: a.clips.attack,
      stagger: a.clips.stagger,
      death: a.clips.death,
      spawn: a.clips.spawn,
    };
    for (const k of Object.keys(clips)) if (!clips[k]) delete clips[k];
    manifest.archetypes[name] = {
      file: `${name}.glb`,
      scale,
      yawOffsetDeg: typeof a.yawOffsetDeg === 'number' ? a.yawOffsetDeg : facingZ >= 0 ? 0 : 180,
      height: Math.round(rawHeight * scale * 100) / 100,
      strikeAt,
      strikeAtUnit: 'fraction',
      clips,
    };
    if (a.clips.recover) manifest.archetypes[name].clips.recover = a.clips.recover;
    if (attackClips) manifest.archetypes[name].attackClips = attackClips;
    if (a.tone) manifest.archetypes[name].tone = a.tone;
    if (a.groundAlign) manifest.archetypes[name].yOffset = Math.round(-b.min[1] * scale * 100) / 100;
    if (typeof a.yOffset === 'number') manifest.archetypes[name].yOffset = a.yOffset;
    report.push({
      archetype: name,
      source: a.source,
      tris: triCount(doc),
      kb: Math.round(fs.statSync(outFile).size / 1024),
      mats: root.listMaterials().length,
      skins: `${root.listSkins().length}${skinsMerged ? ` (-${skinsMerged})` : ''}${rootsFixed ? ' root' : ''}`,
      pal: paletteColors || '',
      rawHeight: rawHeight.toFixed(3),
      minY: b.min[1].toFixed(3),
      facingZ,
      clips: root.listAnimations().map((x) => `${x.getName()}(${clipDuration(x).toFixed(2)}s)`).join(' '),
    });
  }

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.table(report);
}

main().catch((e) => { console.error(e); process.exit(1); });
