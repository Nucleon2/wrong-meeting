import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clay } from './materials';

/** things they pick up. Built in code: turned shapes, same materials as the puppets */
function part(g: T.BufferGeometry, kind: string, colour: string) {
  const c = new T.Color(colour), n = g.attributes.position.count, a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b, 1], i * 4);
  g.setAttribute('color', new T.BufferAttribute(a, 4));
  const m = new T.Mesh(g, clay(kind));
  m.castShadow = m.receiveShadow = true;
  return m;
}
const lathe = (pts: [number, number][], seg = 28) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(Math.max(x, 1e-4), y)), seg);

/** points along +y, writing tip at the origin */
export function pen(colour: string) {
  const g = new T.Group();
  g.add(part(lathe([[0, 0], [0.0012, 0.002], [0.0042, 0.02], [0.0046, 0.022], [0.0048, 0.075], [0.0052, 0.077], [0.0055, 0.13], [0.0045, 0.142], [0, 0.145]]), 'lacquer', colour));
  g.add(part(lathe([[0.0053, 0.075], [0.0059, 0.0755], [0.0059, 0.079], [0.0053, 0.0795]]), 'brass', '#c79a4a'));
  const clip = part(new RoundedBoxGeometry(0.0022, 0.036, 0.0022, 2, 0.0008), 'brass', '#c79a4a');
  clip.position.set(0, 0.118, 0.0066);
  g.add(clip);
  return g;
}
/** stands on the origin, opening up +y */
export function cup(colour: string) {
  const g = new T.Group();
  g.add(part(lathe([[0, 0.002], [0.022, 0.001], [0.0245, 0.004], [0.027, 0.012], [0.0375, 0.045], [0.0405, 0.066], [0.0398, 0.068], [0.0385, 0.066], [0.035, 0.045], [0.025, 0.013], [0, 0.008]], 36), 'pearl', colour));
  const coffee = part(new T.CircleGeometry(0.0368, 28), 'leather', '#2a150b');
  coffee.rotation.x = -Math.PI / 2; coffee.position.y = 0.056;
  g.add(coffee);
  const h = part(new T.TorusGeometry(0.0155, 0.0042, 10, 22, Math.PI * 1.25), 'pearl', colour);
  h.position.set(0.043, 0.036, 0); h.rotation.z = -Math.PI * 0.62;
  g.add(h);
  return g;
}
/** Marjorie drinks water, and not much of it */
export function tumbler() {
  const g = new T.Group();
  const glass = new T.Mesh(lathe([[0, 0], [0.027, 0], [0.0285, 0.002], [0.0345, 0.1], [0.033, 0.1], [0.027, 0.012], [0, 0.01]], 32), new T.MeshPhysicalMaterial({ color: '#dfeeee', roughness: 0.05, transparent: true, opacity: 0.32, depthWrite: false, envMapIntensity: 1.6 }));
  const water = new T.Mesh(lathe([[0, 0.0105], [0.0268, 0.0125], [0.0308, 0.06], [0, 0.06]], 28), new T.MeshPhysicalMaterial({ color: '#b9d2d0', roughness: 0.05, transparent: true, opacity: 0.35, depthWrite: false }));
  glass.renderOrder = 4; g.add(water, glass);
  return g;
}
/** Colin's: lies flat, screen towards +z away from him */
export function calculator() {
  const g = new T.Group();
  const body = part(new RoundedBoxGeometry(0.098, 0.02, 0.142, 4, 0.006), 'leather', '#c9bfa5'); body.position.y = 0.012; body.rotation.x = -0.06; g.add(body);
  const lip = part(new RoundedBoxGeometry(0.084, 0.014, 0.034, 3, 0.004), 'leather', '#2b2a27'); lip.position.set(0, 0.0245, 0.048); lip.rotation.x = 0.35; g.add(lip);
  const lcd = part(new RoundedBoxGeometry(0.068, 0.003, 0.018, 2, 0.001), 'lacquer', '#8fa07a'); lcd.position.set(0, 0.0318, 0.0455); lcd.rotation.x = 0.35; g.add(lcd);
  for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) {
    if (r === 4 && c === 3) continue;
    const k = part(new RoundedBoxGeometry(0.0165, 0.008, r === 3 && c === 3 ? 0.034 : 0.0135, 3, 0.0028), 'lacquer', r === 0 && c === 0 ? '#c8602f' : c === 3 ? '#4a4740' : '#efe6d2');
    k.position.set((1.5 - c) * 0.0205, 0.0245 - (r * 0.0186) * 0.06, 0.018 - r * 0.0186 - (r === 3 && c === 3 ? 0.0095 : 0)); g.add(k);
  }
  return g;
}
