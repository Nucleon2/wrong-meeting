import * as T from 'three';
import type { ExecId } from '../contracts';
import { clay } from './materials';

/** damped spring; z < 1 overshoots a little, which is what makes a puppet feel handled */
export class Spring {
  v = 0;
  constructor(public x = 0, public f = 2.2, public z = 0.8, public to = x) {}
  step(dt: number) {
    const w = this.f * Math.PI * 2;
    for (let n = Math.max(1, Math.ceil(dt / 0.017)), h = dt / n; n > 0; n--) {
      this.v += (w * w * (this.to - this.x) - 2 * this.z * w * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  set(x: number) { this.x = this.to = x; this.v = 0; }
}

export interface HandPose { p: [number, number, number]; /** yaw, pitch, roll in degrees for the +x hand; mirrored for the other */ r: [number, number, number]; curl: number; /** extra: index straight, 0..1 */ point?: number; spread?: number; elbow?: number }

const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
const D = Math.PI / 180;
const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), d = new T.Vector3(), q0 = new T.Quaternion(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), m0 = new T.Matrix4(), e0 = new T.Euler();

function frame(dir: T.Vector3, pole: T.Vector3, out: T.Quaternion) {
  const n = new T.Vector3().crossVectors(dir, pole).normalize();
  const k = new T.Vector3().crossVectors(n, dir);
  return out.setFromRotationMatrix(m0.makeBasis(dir, k, n));
}

/** everything the performance can set; applied to bones twelve times a second */
export class Channels {
  s: Record<string, Spring> = {};
  get(k: string, x0 = 0, f = 2.2, z = 0.85) { return (this.s[k] ??= new Spring(x0, f, z)); }
  step(dt: number) { for (const k in this.s) this.s[k].step(dt); }
}

export class Puppet {
  root = new T.Group();
  bones: Record<string, T.Object3D> = {};
  rest: Record<string, T.Vector3> = {};
  /** rest position from the hip point */
  at: Record<string, T.Vector3> = {};
  faces: { mesh: T.Mesh; dict: Record<string, number> }[] = [];
  eye = { r: 0.02, up: 25, down: 18, roll: 0 };
  constructor(public id: ExecId | string, gltf: T.Object3D) {
    let lip = '#8f3a36';
    gltf.traverse((o) => { if (o.userData.lip) lip = o.userData.lip; });
    this.root.name = 'puppet.' + id;
    this.root.add(gltf);
    gltf.updateMatrixWorld(true);
    gltf.traverse((o) => {
      if ((o as T.Bone).isBone) { this.bones[o.name] = o; this.rest[o.name] = o.position.clone(); this.at[o.name] = o.getWorldPosition(new T.Vector3()); }
      if (o.userData.eye) this.eye = o.userData.eye;
      const m = o as T.SkinnedMesh;
      if (m.isMesh) {
        const kind = (m.material as T.Material).name;
        m.material = clay(kind, lip);
        m.castShadow = kind !== 'lens' && kind !== 'lash';
        m.receiveShadow = kind !== 'lens';
        m.frustumCulled = false;
        if (kind === 'lens') m.renderOrder = 5;
        if (m.morphTargetDictionary && Object.keys(m.morphTargetDictionary).length) this.faces.push({ mesh: m, dict: m.morphTargetDictionary });
      }
    });
  }

  rot(name: string, x: number, y: number, z: number) {
    const o = this.bones[name];
    if (o) o.quaternion.setFromEuler(e0.set(x * D, y * D, z * D, 'YXZ'));
  }
  shift(name: string, x: number, y: number, z: number) {
    const o = this.bones[name];
    if (o) o.position.copy(this.rest[name]).add(a.set(x, y, z));
  }
  morph(w: Record<string, number>) {
    for (const f of this.faces) for (const k in f.dict) f.mesh.morphTargetInfluences![f.dict[k]] = w[k] ?? 0;
  }
  /** lids: 1 = normal opening, 0 = closed. gaze pitch drags them along */
  lids(side: 'L' | 'R', up: number, down: number, roll: number, pitch: number) {
    const s = side === 'L' ? 1 : -1, E = this.eye;
    const shut = -7;
    const u = shut + (E.up - shut) * up - pitch * 0.55 * Math.min(1, up);
    const l = shut + (-E.down - shut) * down - pitch * 0.25 * Math.min(1, up);
    const r = (E.roll + roll) * s * D;
    const U = this.bones['lidU' + side], L = this.bones['lidD' + side];
    q0.setFromAxisAngle(Z, r);
    U.quaternion.copy(q0).multiply(q1.setFromAxisAngle(X, -Math.max(u, l + 1) * D));
    L.quaternion.setFromAxisAngle(Z, r * 0.4).multiply(q1.setFromAxisAngle(X, -l * D));
  }

  /** two-bone arm. target in root space (metres), rotation for the hand in root space */
  arm(side: 'L' | 'R', p: T.Vector3, hand: T.Quaternion, elbowOut: number, curl: number[], thumb: number) {
    const S = this.bones['arm' + side], F = this.bones['fore' + side], H = this.bones['hand' + side], s = side === 'L' ? 1 : -1;
    const parent = S.parent!;
    this.root.updateWorldMatrix(true, false);
    parent.updateWorldMatrix(true, false);
    // everything in root space
    const pm = m0.copy(this.root.matrixWorld).invert().multiply(parent.matrixWorld).clone();
    const pq = new T.Quaternion().setFromRotationMatrix(pm);
    const sh = a.copy(this.rest['arm' + side]).applyMatrix4(pm).clone();
    const u0 = this.rest['fore' + side], f0 = this.rest['hand' + side];
    const l1 = u0.length(), l2 = f0.length();
    const to = b.copy(p).sub(sh);
    let len = to.length();
    const max = (l1 + l2) * 0.985;
    if (len > max) { to.multiplyScalar(max / len); len = max; }
    len = Math.max(len, Math.abs(l1 - l2) + 0.02);
    const dir = to.clone().normalize();
    const cosA = (l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), A = Math.acos(T.MathUtils.clamp(cosA, -1, 1));
    // elbow hangs down and out
    const pole = c.set(s * elbowOut, -1, -0.35).normalize();
    const side_ = d.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
    const el = sh.clone().addScaledVector(dir, Math.cos(A) * l1).addScaledVector(side_, Math.sin(A) * l1);
    const wr = sh.clone().add(to);
    const u1 = el.clone().sub(sh).normalize(), f1 = wr.clone().sub(el).normalize();
    const uR = u0.clone().normalize(), fR = f0.clone().normalize();
    // rest bend plane -> posed bend plane
    frame(uR, fR, q0); frame(u1, f1, q1);
    const qu = q1.clone().multiply(q0.clone().invert());
    S.quaternion.copy(pq.clone().invert().multiply(qu));
    const fwd = fR.clone().applyQuaternion(qu);
    const qf = q2.setFromUnitVectors(fwd, f1).multiply(qu).clone();
    F.quaternion.copy(qu.clone().invert().multiply(qf));
    H.quaternion.copy(qf.clone().invert().multiply(hand));
    for (let i = 0; i < 3; i++) {
      const k = curl[i];
      this.bones[`f${i}a${side}`].quaternion.setFromAxisAngle(X, k * 62 * D);
      this.bones[`f${i}b${side}`].quaternion.setFromAxisAngle(X, k * 80 * D);
    }
    this.bones['f3a' + side].quaternion.setFromEuler(e0.set(thumb * 25 * D, s * thumb * 38 * D, 0));
    this.bones['f3b' + side].quaternion.setFromEuler(e0.set(thumb * 10 * D, s * thumb * 34 * D, 0));
  }
  /** how far the lowest fingertip is under the table top, 0 when clear. A few millimetres of squash are allowed */
  sunk(side: 'L' | 'R', inv: T.Matrix4, table: number, edge: number, hs: number) {
    let low = 0;
    this.bones['hand' + side].updateWorldMatrix(false, true);
    for (let i = 0; i < 4; i++) {
      const o = this.bones[`f${i}b${side}`];
      for (const tip of [0, 1]) {
        a.set(0, tip ? (i < 3 ? -0.0105 : -0.003) * hs : 0, tip ? 0.029 * hs : 0).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
        if (a.z > edge) low = Math.max(low, table + 0.005 * hs - a.y);
      }
    }
    return Math.min(low, 0.08);
  }
  handQuat(side: 'L' | 'R', yaw: number, pitch: number, roll: number, out = new T.Quaternion()) {
    const s = side === 'L' ? 1 : -1;
    return out.setFromEuler(new T.Euler(pitch * D, yaw * s * D, roll * s * D, 'YXZ'));
  }
}
export const axes = { X, Y, Z };
