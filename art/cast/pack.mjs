// art/cast/out/*.glb -> public/cast/*.glb with meshopt. Positions stay in metres so detail textures can use them.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { reorder, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import fs from 'node:fs';
import path from 'node:path';
const dir = import.meta.dirname, out = path.resolve(dir, '../../public/cast');
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const ids = process.argv.slice(2);
for (const f of fs.readdirSync(path.join(dir, 'out')).filter((f) => f.endsWith('.glb') && (!ids.length || ids.includes(f.slice(0, -4))))) {
  const doc = await io.read(path.join(dir, 'out', f));
  await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(NORMAL|TEXCOORD_0)$/, patternTargets: /^NORMAL$/, quantizeNormal: 10 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(path.join(out, f), doc);
  console.log(f, (fs.statSync(path.join(out, f)).size / 1024).toFixed(0) + ' KB');
}
