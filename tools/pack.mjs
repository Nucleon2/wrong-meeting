// After vite build: shrink the room models in dist/. Positions stay as floats (snapped to 0.1 mm), so
// anchors, hinges and colliders keep their exact transforms. Everything else is quantised, then meshopt-packed.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, quantize, reorder } from '@gltf-transform/functions';
import { Logger } from '@gltf-transform/core';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import fs from 'node:fs';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const dir = process.argv[2] ?? 'dist/world';
for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith('.glb')) : []) {
  const file = `${dir}/${f}`, before = fs.statSync(file).size;
  try {
    const doc = await io.read(file); doc.setLogger(new Logger(Logger.Verbosity.ERROR));
    const names = (d) => d.getRoot().listNodes().map((n) => n.getName() + n.getWorldMatrix().map((v) => v.toFixed(3)).join()).sort().join('|');
    const was = names(doc);
    // The engine finds glass, table tops, lamps and paper by material name, so none may be merged away.
    const mats = (d) => [...new Set(d.getRoot().listMaterials().map((m) => m.getName()))].sort().join('|');
    const had = mats(doc);
    for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
      const a = p.getAttribute('POSITION')?.getArray();
      if (a instanceof Float32Array) for (let i = 0; i < a.length; i++) a[i] = Math.round(a[i] * 8192) / 8192;
      const uv = p.getAttribute('TEXCOORD_0')?.getArray();
      if (uv instanceof Float32Array) for (let i = 0; i < uv.length; i++) uv[i] = Math.round(uv[i] * 4096) / 4096;
    }
    await doc.transform(dedup({ keepUniqueNames: true }), reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ pattern: /^(NORMAL|TANGENT|TEXCOORD_\d|COLOR_\d)$/, quantizeNormal: 10, quantizeTexcoord: 16 }));
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
    if (names(doc) !== was) throw new Error('node transforms changed');
    if (mats(doc) !== had) throw new Error('material names changed');
    const out = await io.writeBinary(doc);
    if (out.byteLength < before) fs.writeFileSync(file, out);
    console.log(`packed ${f}: ${(before / 1e6).toFixed(1)} MB -> ${(out.byteLength / 1e6).toFixed(1)} MB`);
  } catch (e) { console.warn(`left ${f} as it was: ${e.message}`); }
}
