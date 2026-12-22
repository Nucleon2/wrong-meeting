import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const f of process.argv.slice(2)) {
  const d = await io.read(f);
  for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    const bad = {};
    const scan = (n, a) => { const v = a.getArray(), k = a.getElementSize(); let nan = 0, zero = 0; for (let i = 0; i < v.length; i += k) { let s = 0; for (let j = 0; j < k; j++) { if (!Number.isFinite(v[i + j])) nan++; s += v[i + j] * v[i + j]; } if ((n === 'NORMAL' || n === 'WEIGHTS_0' || n === 'TANGENT') && s < 1e-8) zero++; } if (nan || zero) bad[n] = { nan, zero, of: a.getCount() }; };
    for (const s of p.listSemantics()) scan(s, p.getAttribute(s));
    p.listTargets().forEach((t, i) => t.listSemantics().forEach((s) => { const a = t.getAttribute(s).getArray(); if (a.some((x) => !Number.isFinite(x))) bad['target' + i + s] = 'nan'; }));
    const mat = p.getMaterial();
    if (Object.keys(bad).length) console.log(f.split('/').pop(), m.getName(), mat?.getName(), JSON.stringify(bad));
  }
  console.log(f.split('/').pop(), 'materials', d.getRoot().listMaterials().map((m) => m.getName() + ':' + m.listExtensions().map((e) => e.extensionName.slice(4)).join('+')).join(', ').slice(0, 700));
}
