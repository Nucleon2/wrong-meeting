// Shrinks office.glb without touching any node transform. node art/office/pack.mjs [file]
import { NodeIO, Logger } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, weld, quantize, reorder } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'; import fs from 'node:fs'; import sharp from 'sharp';
await MeshoptEncoder.ready; await MeshoptDecoder.ready; const file = process.argv[2] ?? 'public/world/office.glb', out = process.argv[3] ?? file, before = fs.statSync(file).size;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }); const doc = await io.read(file); doc.setLogger(new Logger(Logger.Verbosity.ERROR));
const sig = () => doc.getRoot().listNodes().map(n => n.getName() + n.getWorldMatrix().map(v => v.toFixed(4)).join()).sort().join('|'), was = sig(); let dropped = 0, v0 = 0, v1 = 0;
for (const n of doc.getRoot().listNodes()) for (const p of n.getMesh()?.listPrimitives() ?? []) {
  const m = p.getMaterial(), pos = p.getAttribute('POSITION').getArray(), uv = p.getAttribute('TEXCOORD_0')?.getArray(); v0 += pos.length / 3;
  for (let i = 0; i < pos.length; i++) pos[i] = Math.round(pos[i] * 8192) / 8192; if (uv) for (let i = 0; i < uv.length; i++) uv[i] = Math.round(uv[i] * 4096) / 4096;
  if (n.getName().startsWith('col.')) for (const s of ['TEXCOORD_0', 'TEXCOORD_1', 'NORMAL']) p.setAttribute(s, null);
  // texture coordinates are only needed where there is a texture, a live picture, or a special shader
  else if (m && uv && !/^(paper|lift\.indicator)/.test(n.getName()) && !/^(glass|mirror|floor|screen|top)/.test(m.getName()) && !m.getBaseColorTexture() && !m.getNormalTexture() && !m.getEmissiveTexture() && !m.getMetallicRoughnessTexture()) { p.setAttribute('TEXCOORD_0', null); dropped++; }
}
// cloth and leather sit on small things: half size is plenty
for (const t of doc.getRoot().listTextures()) { const s = t.getSize(); if (/^(leather|wool|plaster_n|plaster_r)/.test(t.getName()) && s[0] > 512) t.setImage(new Uint8Array(await sharp(t.getImage()).resize(512, 512).webp({ quality: 82 }).toBuffer())).setMimeType('image/webp'); }
await doc.transform(prune({ keepAttributes: true, keepLeaves: true, keepExtras: true }), dedup(), weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ pattern: /^(NORMAL|TEXCOORD_\d)$/, quantizeNormal: 10, quantizeTexcoord: 16 }));
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) v1 += p.getAttribute('POSITION').getCount();
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
if (sig() !== was) throw new Error('node transforms changed'); const img = doc.getRoot().listTextures().reduce((a, t) => a + t.getImage().byteLength, 0);
fs.writeFileSync(out + '.tmp', await io.writeBinary(doc)); fs.renameSync(out + '.tmp', out); console.log(`[pack] ${(before / 1e6).toFixed(2)} -> ${(fs.statSync(out).size / 1e6).toFixed(2)} MB, images ${(img / 1e6).toFixed(2)}, vertices ${v0} -> ${v1}, uv sets dropped ${dropped}`);
