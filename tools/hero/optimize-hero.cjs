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
const inFile = path.resolve(arg('in', path.join(__dirname, 'source', 'hero_fixed.orig.glb')));
const outFile = path.resolve(arg('out', path.join(projectRoot, 'public', 'assets', 'hero', 'hero_fixed.glb')));
const size = Number(arg('size', 1024));
const colorQuality = Number(arg('color-quality', 85));
const normalQuality = Number(arg('normal-quality', 92));

if (!depsDir) {
  console.error('Thiếu tham số --deps. Xem tools/hero/README.md');
  process.exit(1);
}
if (path.resolve(inFile) === path.resolve(outFile)) {
  console.error('--in và --out trùng nhau: hãy giữ file gốc riêng để chạy lại được.');
  process.exit(1);
}

const req = createRequire(path.join(path.resolve(depsDir), 'package.json'));
const { NodeIO } = req('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTTextureWebP } = req('@gltf-transform/extensions');
const { prune } = req('@gltf-transform/functions');
const sharp = req('sharp');

const kb = (n) => `${(n / 1024).toFixed(0)} KiB`;

async function toWebp(tex, quality, label) {
  const src = Buffer.from(tex.getImage());
  const meta = await sharp(src).metadata();
  const out = await sharp(src)
    .resize(size, size, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality, smartSubsample: true, effort: 6, alphaQuality: 100 })
    .toBuffer();
  const after = await sharp(out).metadata();
  console.log(`  ${label.padEnd(8)} ${tex.getName() || '(không tên)'}: ${meta.width}x${meta.height} ${meta.format} ${kb(src.length)}`
    + ` -> ${after.width}x${after.height} webp ${kb(out.length)}${meta.hasAlpha ? ' (có alpha)' : ''}`);
  tex.setImage(new Uint8Array(out)).setMimeType('image/webp').setURI('');
}

(async () => {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(inFile);
  const root = doc.getRoot();
  doc.createExtension(EXTTextureWebP).setRequired(true);

  const done = new Set();
  console.log(`${path.relative(projectRoot, inFile)} (${kb(fs.statSync(inFile).size)})`);
  for (const mat of root.listMaterials()) {
    mat.setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null);
    mat.setMetallicFactor(0).setRoughnessFactor(1).setEmissiveFactor([0, 0, 0]);
    const color = mat.getBaseColorTexture();
    if (color && !done.has(color)) {
      await toWebp(color, colorQuality, 'màu');
      done.add(color);
    }
    const normal = mat.getNormalTexture();
    if (normal && !done.has(normal)) {
      await toWebp(normal, normalQuality, 'pháp tuyến');
      done.add(normal);
    }
  }
  await doc.transform(prune({ keepLeaves: true, keepAttributes: true }));

  const textures = root.listTextures().length;
  await io.write(outFile, doc);
  console.log(`=> ${path.relative(projectRoot, outFile)} ${kb(fs.statSync(outFile).size)}, ${textures} texture,`
    + ` ${root.listAnimations().length} clip, ${root.listSkins().length} bộ xương`);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
