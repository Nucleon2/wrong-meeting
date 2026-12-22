import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const d = await io.read(process.argv[2]); for (const n of d.getRoot().listNodes()) { const t = n.getWorldTranslation().map((v) => +v.toFixed(3)); console.log(n.getName(), t.join(','), n.getMesh() ? 'mesh' : ''); }
