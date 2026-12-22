/** Puppet studio. ?id=dale&view=close|bust|three|side|back|sil&mood=amused&look=player&g=nod&at=0.6&say=1  or ?room=player.seat for the real boardroom */
import * as T from 'three';
import type { Engine, ExecId, Gesture, Look, Mood } from '../src/contracts';
import { createCast } from '../src/cast';
const q = new URLSearchParams(location.search);
const canvas = document.querySelector('canvas')!;
const cast = createCast();
const ids: ExecId[] = ['marjorie', 'dale', 'anika', 'colin'];
const who = (q.get('id')?.split(',') ?? ids) as ExecId[];
const mood = (q.get('mood') ?? 'neutral') as Mood, look = (q.get('look') ?? 'player') as Look;
const at = Number(q.get('at') ?? 0.5);
const line = 'We have reviewed the numbers, and frankly, who approved a second penguin?';
let engine: Engine;
if (q.has('room')) {
  const { createEngine } = await import('../src/engine');
  engine = createEngine();
  await engine.init(canvas, () => {});
} else {
  const scene = new T.Scene(), renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping;
  const sil = q.get('view') === 'sil';
  scene.background = new T.Color(sil ? '#ffffff' : '#1b2430');
  const camera = new T.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 60);
  scene.add(new T.HemisphereLight('#9db8e0', '#5a3f2a', 0.75));
  const proj = new T.DirectionalLight('#dcebff', 1.5); proj.castShadow = true; proj.shadow.mapSize.set(2048, 2048); proj.shadow.bias = -0.0004; proj.shadow.normalBias = 0.012;
  Object.assign(proj.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.1, far: 14 });
  const lamp = new T.SpotLight('#ffcf94', 11, 6, 0.9, 0.7); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0005; lamp.shadow.normalBias = 0.012;
  const table = new T.Mesh(new T.BoxGeometry(1.7, 0.05, 5), new T.MeshStandardMaterial({ color: '#4a2c18', roughness: 0.35 })); table.position.set(0, 0.735, -4.6); table.receiveShadow = true;
  scene.add(proj, proj.target, lamp, lamp.target); if (!sil) scene.add(table);
  const pm = new T.PMREMGenerator(renderer), es = new T.Scene(); es.background = new T.Color('#232a33');
  const pane = (c: string, k: number, w: number, h: number, x: number, y: number, z: number) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
  pane('#dcebff', 7, 3, 2, -4, 1.5, 3); pane('#ffd9a8', 8, 2, 2, 0.5, 4, 0.5); pane('#6f93c8', 2, 6, 3, 1, 1, -5);
  scene.environment = pm.fromScene(es, 0.03).texture; scene.environmentIntensity = 0.45;
  const cbs = new Set<(dt: number, t: number) => void>(); let t = 0;
  engine = { scene, camera, renderer, now: () => t, onFrame: (f: any) => { cbs.add(f); return () => cbs.delete(f); }, start() {}, anchor: () => null,
    addPuppet(o: T.Object3D) { scene.add(o); },
      noNight: true,
  } as unknown as Engine;
  (engine as any).step = (dt: number) => { t += dt; cbs.forEach((f) => f(dt, t)); };
  (engine as any).lights = { proj, lamp };
}
await cast.load(engine);
engine.onFrame((dt, t) => cast.update(dt, t));
Object.assign(window, { cast, engine, T });
const start = () => {
  for (const id of who) { cast.setMood(id, mood); cast.look(id, look); }
};
if (q.has('room')) {
  engine.start(); start();
  engine.setMode('cinematic'); engine.teleport(q.get('room')!);
  for (const id of ids) if (q.has('m.' + id)) cast.setMood(id, q.get('m.' + id) as Mood);
  if (q.has('seated')) engine.setMode('seated');
  if (q.has('g')) setTimeout(() => ids.forEach((id) => cast.gesture(id, q.get('g') as Gesture)), 1200);
  if (q.has('say')) setTimeout(() => cast.speak((q.get('say') || 'dale') as ExecId, { text: line, durationMs: 6000 }), 1000);
  const c = q.get('cu') as ExecId | null;
  if (c) engine.onFrame(() => {
    const a = cast.actors[c]!, r = a.pup.root, h = r.localToWorld(a.pup.at.head.clone()).add(new T.Vector3(0, 0.08, 0));
    const seat = new T.Vector3(0, 1.32, -1.35), v = seat.sub(h).normalize();
    engine.camera.position.copy(h).addScaledVector(v, Number(q.get('dist') ?? 1.15)); engine.camera.fov = 30; engine.camera.updateProjectionMatrix();
    engine.camera.lookAt(h.x, h.y - Number(q.get('drop') ?? 0.08), h.z); engine.camera.updateMatrixWorld(true);
  });
} else {
  cast.setPresent(who);
  start();
  const e = engine as any, cam = engine.camera, view = q.get('view') ?? 'bust';
  const a = cast.actors[who[0]]!, root = a.pup.root;
  const dir = new T.Vector3(0, 0, 1).applyQuaternion(root.quaternion), side = new T.Vector3(1, 0, 0).applyQuaternion(root.quaternion);
  const head = root.localToWorld(a.pup.at.head.clone()).add(new T.Vector3(0, 0.07, 0)).addScaledVector(dir, 0.08);
  const yaw = Number(q.get('yaw') ?? 0) * Math.PI / 180;
  const d = view === 'close' ? 1.0 : view === 'three' ? 3 : view === 'eyes' ? 0.55 : 1.75;
  const v = dir.clone().multiplyScalar(Math.cos(yaw)).addScaledVector(side, Math.sin(yaw));
  if (who.length > 1) { cam.fov = 50; cam.position.set(0, 1.32, -1.35); cam.lookAt(0, 1.05, -7); } else {
    cam.position.copy(head).addScaledVector(v, d); cam.position.y += Number(q.get('up') ?? 0.04);
    if (view === 'three') cam.fov = 26; else cam.fov = 28;
    const aim = head.clone(); if (view === 'bust' || view === 'sil') aim.y -= 0.17; if (view === 'three') aim.y -= 0.12; cam.lookAt(aim);
    e.lights.proj.position.copy(head).addScaledVector(dir, 3.2).addScaledVector(side, 2.6).add(new T.Vector3(0, 1.25, 0)); e.lights.proj.target.position.copy(head);
    // front left of the camera is the puppet's own right-hand side seen from the front
    e.lights.proj.position.copy(head).addScaledVector(v, 3).add(new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), v).multiplyScalar(-2.4)).add(new T.Vector3(0, 1.1, 0));
    e.lights.lamp.position.copy(head).add(new T.Vector3(0, 1.0, 0)).addScaledVector(dir, 0.25); e.lights.lamp.target.position.copy(head);
  }
  cam.updateProjectionMatrix();
  if (view === 'sil') engine.scene.overrideMaterial = new T.MeshBasicMaterial({ color: '#000' });
  const live = q.has('live');
  for (let i = 0; i < 60; i++) e.step(1 / 30);
  if (q.has('g')) for (const id of who) cast.gesture(id, q.get('g') as Gesture);
  if (q.has('say')) for (const id of who) cast.speak(id, { text: line, durationMs: 4600 });
  const n = Math.round(at * 60); for (let i = 0; i < n; i++) e.step(1 / 60);
  if (view === 'hand') {   // ?view=hand&side=R&yaw=&up=  close on one hand
    const h = a.pup.bones['hand' + (q.get('side') ?? 'R')]; h.updateWorldMatrix(true, false);
    const c = h.localToWorld(new T.Vector3(0, 0, 0.07));
    cam.position.copy(c).addScaledVector(v, 0.62); cam.position.y += Number(q.get('up') ?? 0.2); cam.fov = 30; cam.lookAt(c); cam.updateProjectionMatrix();
  }
  if (q.has('nob')) for (const id of who) (cast.actors[id] as any).blinkT = -9;
  cast.freeze(e.now()); if (q.has('nob')) e.step(0.0001);
  engine.renderer.render(engine.scene, cam);
  if (live) engine.renderer.setAnimationLoop(() => { e.step(1 / 60); engine.renderer.render(engine.scene, cam); });
  document.title = 'ready';
}
