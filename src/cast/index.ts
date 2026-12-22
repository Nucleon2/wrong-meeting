import { again } from '../engine/net';
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { EXECS, type Cast, type Engine, type ExecId, type Look } from '../contracts';
import { Actor, styles, type World } from './acting';
import { clay, shared } from './materials';
import { Puppet } from './puppet';
import { Night } from './night';
import { calculator, cup, pen, tumbler } from './props';

/** hip points and the way each chair faces, used when the room has no anchors yet. yaw 0 faces +z */
const seats: Record<ExecId, { p: [number, number, number]; yaw: number; turn: number; forward: number }> = {
  marjorie: { p: [0, 0.485, -7.75], yaw: 0, turn: 0, forward: 0.1 },
  anika: { p: [-1.45, 0.485, -5.7], yaw: 90, turn: -24, forward: 0.1 },
  dale: { p: [1.45, 0.485, -5.7], yaw: -90, turn: 24, forward: 0.1 },
  colin: { p: [1.45, 0.485, -3.7], yaw: -90, turn: 18, forward: 0.1 },
};
/** hip points at the two occupied desks in the office */
const nightDesks = {
  desk1: { p: [-3.73, 0.5, 3.98], yaw: 4, scale: 1.02 },
  desk2: { p: [3.4, 0.5, 4.42], yaw: 180, scale: 1.02 },
} as const;
const cups: Record<ExecId, string> = { marjorie: '#efe6d2', dale: '#2f6b52', anika: '#efe6d2', colin: '#e2d6bd' };
const pens: Record<ExecId, string> = { marjorie: '#14181c', dale: '#173f38', anika: '#1d5a57', colin: '#23467a' };
const FPS = 12;
/** the whole cast is built a little over life size so faces read down a long table */
const SCALE = 1.14;

export function createCast(): Cast & { actors: Partial<Record<ExecId, Actor>>; freeze(t: number): void } {
  const actors: Partial<Record<ExecId, Actor>> = {};
  let engine: Engine | null = null, frame = -1, clock = 0;
  const night: Night[] = [];
  /** the engine's own mains switch, so spectacles stop mirroring a dead screen */
  let mains: { value: number } | null = null;
  const eyeLine = new T.Vector3(0, 1.28, -1.35);
  const world: World = {
    speaker: null,
    neighbour: (id) => ({ marjorie: 'dale', dale: 'anika', anika: 'dale', colin: 'anika' } as Record<ExecId, ExecId>)[id],
    point(look: Look, from: Actor) {
      switch (look) {
        case 'player': {
          const c = engine!.camera.getWorldPosition(new T.Vector3());
          // before you come in they look at the empty chair, not at you through the wall
          return c.z > 0.4 ? eyeLine.clone() : c;
        }
        case 'slide': return new T.Vector3(-2.95, 1.75, -7.9);
        // whoever has just walked in behind the player
        case 'door': return new T.Vector3(0.55, 1.62, 0.7);
        case 'window': return new T.Vector3(1.6, 1.9, -9);
        case 'notes': return from.pup.root.localToWorld(new T.Vector3(from.st.pad[0], from.st.table, from.st.pad[1]));
        case 'away': return from.pup.root.localToWorld(new T.Vector3(from.id === 'dale' ? -2 : 2, 1.25, 1.4));
        default: return actors[look]?.headWorld.clone() ?? null;
      }
    },
  };

  return {
    actors,
    async load(e) {
      engine = e;
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const tex = new T.TextureLoader().loadAsync('/cast/detail.webp').then((t) => {
        t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; t.colorSpace = T.NoColorSpace; shared.detail.value = t;
      }).catch((err) => console.warn('cast: no surface detail', err));
      await Promise.all([tex, ...EXECS.map(async (id) => {
        const g = await again(() => loader.loadAsync(`/cast/${id}.glb`));
        const pup = new Puppet(id, g.scene);
        const s = seats[id], a = e.anchor('seat.' + id);
        const p = a ? a.getWorldPosition(new T.Vector3()) : new T.Vector3(...s.p);
        const face = (s.yaw + s.turn) * Math.PI / 180, chair = s.yaw * Math.PI / 180;
        pup.root.position.copy(p).add(new T.Vector3(Math.sin(chair) * s.forward, 0, Math.cos(chair) * s.forward));
        pup.root.rotation.y = face;
        pup.root.scale.setScalar(SCALE);
        const st = { ...styles[id], table: (0.762 - p.y) / SCALE, edge: ((id === 'marjorie' ? 0.65 : 0.6) - s.forward) / SCALE };
        pup.bones.head.scale.setScalar(st.head);
        const act = new Actor(id, pup, st, world);
        actors[id] = act;
        // hand props hang from the right hand (Anika writes with her left: her pad lies on that side) and only show while in use
        const hand = pup.bones.handR, h = st.hs, pn = pen(pens[id]), cp = id === 'marjorie' ? tumbler() : cup(cups[id]);
        const pj = st.lefty ? -1 : 1;
        pn.position.set(0.023 * h * pj, -0.062 * h, 0.11 * h); pn.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(0.14 * pj, 0.74, -0.65).normalize());
        cp.position.set(-0.022, -0.043 * h - 0.012, 0.082 * h); cp.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(1, 0, 0));
        pn.scale.setScalar(Math.max(1, h * 0.92)); cp.scale.setScalar(Math.max(1, h * 0.85));
        pn.visible = cp.visible = false;
        hand.add(cp); (st.lefty ? pup.bones.handL : hand).add(pn);
        act.props = { pen: pn, cup: cp, tableCup: e.scene.getObjectByName('cup.' + id) };
        if (id === 'colin') { const c = calculator(); c.position.set(-0.075, st.table, st.edge + 0.088); c.rotation.y = 0.14; pup.root.add(c); }
        e.addPuppet(pup.root, 'seat.' + id);
        if (!pup.root.parent) e.scene.add(pup.root);
        pup.root.updateMatrixWorld(true);
        pup.bones.head.getWorldPosition(act.headWorld);
      })]);
      // the night shift is a bonus: never hold up the meeting for it
      const wanted = !('noNight' in e);
      if (wanted) await Promise.all((['desk1', 'desk2'] as const).map(async (id) => {
        try {
          const g = await loader.loadAsync(`/cast/${id}.glb`), pup = new Puppet(id, g.scene), d = nightDesks[id];
          pup.root.position.fromArray(d.p as unknown as number[]); pup.root.rotation.y = d.yaw * Math.PI / 180; pup.root.scale.setScalar(d.scale);
          e.addPuppet(pup.root, 'night.' + id);
          if (!pup.root.parent) e.scene.add(pup.root);
          const n = new Night(pup, id, e); n.pose(0); night.push(n);
        } catch (err) { console.warn('cast: no ' + id, err); }
      }));
      e.scene.traverse((o) => { const u = ((o as T.Mesh).material as T.ShaderMaterial | undefined)?.uniforms?.power; if (u && typeof u.value === 'number') mains = u as { value: number }; });
      for (let i = 0; i < 90; i++) for (const id of EXECS) actors[id]!.update(1 / 30, i / 30 - 3);
      frame = -1;
    },
    update(dt, t) {
      clock = t;
      world.speaker = EXECS.find((id) => actors[id]?.speaking) ?? null;
      const f = Math.floor(t * FPS + 1e-4), snap = f !== frame;
      for (const id of EXECS) {
        const a = actors[id];
        if (!a?.present) continue;
        a.update(dt, t);
        if (snap) a.pose(f / FPS, f);
      }
      if (snap) {
        frame = f;
        if (mains) shared.screenOn.value = mains.value;
        for (const n of night) n.pose(f / FPS);
        // fingerprints crawl a little between poses, as they do on real clay
        const k = f % 5;
        shared.boil.value.set(k * 0.0011, (k * 2 % 5) * 0.0009, 0);
      }
    },
    freeze(t) { frame = -1; clock = t; },
    setMood(id, mood) { const a = actors[id]; if (a) a.mood = mood; },
    look(id, target) { const a = actors[id]; if (a) { a.target = target; a.since = clock; } },
    gesture(id, g) { const a = actors[id]; a?.play(g, clock, world.neighbour(id)); },
    speak(id, o) { return actors[id]?.speak(o.text, o.durationMs, clock, o.level) ?? { stop() {} }; },
    setPresent(ids) { for (const id of EXECS) { const a = actors[id]; if (a) { a.present = ids.includes(id); a.pup.root.visible = a.present; } } },
  };
}
export { clay };
