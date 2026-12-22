// Shrinks public/world/office.glb. node art/office/pack.mjs [in] [out] [--meshopt]
// Without --meshopt the file needs no decoder (KHR_mesh_quantization only, native in three.js).
import { NodeIO, Logger } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, quantize, reorder, meshopt } from '@gltf-transform/functions'; import { MeshoptEncoder } from 'meshoptimizer'; import fs from 'node:fs';
const [, , src = 'public/world/office.glb', dst = src] = process.argv.filter(a => !a.startsWith('--')); await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }); const doc = await io.read(src); doc.setLogger(new Logger(Logger.Verbosity.ERROR)); const before = fs.statSync(src).size;
await doc.transform(dedup(), weld());
if (process.argv.includes('--meshopt')) await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeTexcoord: 14, quantizeNormal: 10 }));
else await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 14, pattern: /^(POSITION|NORMAL|TEXCOORD_1)$/ }));
fs.writeFileSync(dst + '.tmp', await io.writeBinary(doc)); fs.renameSync(dst + '.tmp', dst);
console.log(`[pack] ${(before / 1e6).toFixed(2)} -> ${(fs.statSync(dst).size / 1e6).toFixed(2)} MB`);
