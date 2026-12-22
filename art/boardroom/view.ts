// Tiny check page for boardroom.glb + baked maps. ?cam=hero&warm=1&cool=1&screen=1&light=1 (light only)
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
const q = new URLSearchParams(location.search), n = (k: string, d: number) => q.has(k) ? +q.get(k)! : d
const r = new T.WebGLRenderer({ antialias: true }); r.setPixelRatio(1); r.setSize(innerWidth, innerHeight); r.toneMapping = T.AgXToneMapping; r.toneMappingExposure = n('ev', 1.5); document.body.append(r.domElement)
const scene = new T.Scene(), cam = new T.PerspectiveCamera(44, innerWidth / innerHeight, .05, 80), tl = new T.TextureLoader()
const man = (await (await fetch('/world/manifest.json')).json()).zones.boardroom, v = '?v=' + Date.now()
const tex = async (f: string) => { const t = await tl.loadAsync('/world/' + f + v); t.flipY = false; t.channel = 1; t.colorSpace = T.NoColorSpace; t.anisotropy = 4; return t }
const [g, warm, cool, scr] = await Promise.all([new GLTFLoader().loadAsync('/world/' + man.glb + v), tex(man.warm), tex(man.cool), tex(man.screen)])
const w = { value: new T.Color(1, 1, 1).multiplyScalar(n('warm', 1)) }, c = { value: new T.Color(1, 1, 1).multiplyScalar(n('cool', 1)) }, s = { value: n('screen', 1) }
const cams: Record<string, T.Object3D> = {}; let tris = 0, meshes = 0
g.scene.traverse(o => {
  const name = o.userData.name || o.name; if (name.startsWith('cam.') || name === 'player.seat') cams[name.replace('cam.', '')] = o; if (name.startsWith('col.')) o.visible = false
  if (!(o instanceof T.Mesh) || !o.visible) return; meshes++; tris += (o.geometry.index?.count || 0) / 3; const m = o.material as T.MeshStandardMaterial
  if (m.name.startsWith('glass')) { o.material = new T.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: m.name.includes('ribbed') ? .35 : m.name.includes('window') ? .04 : .12, roughness: .05, metalness: 0, depthWrite: false }); return }
  if (m.name.startsWith('screen')) { const t = tl.load('/art/boardroom/img/slide.png'); t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.channel = 0; o.material = new T.MeshBasicMaterial({ map: t }); return }
  if (!o.geometry.hasAttribute('uv1') || m.name.startsWith('emit')) return
  for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8
  m.lightMap = warm; m.envMapIntensity = n('env', 1)
  m.onBeforeCompile = p => { Object.assign(p.uniforms, { w, c, s, cm: { value: cool }, sm: { value: scr } })
    p.fragmentShader = 'uniform vec3 w,c;uniform float s;uniform sampler2D cm,sm;\n' + p.fragmentShader.replace('#include <lights_fragment_maps>', `
      vec3 LM=${man.range.toFixed(1)}*(w*pow(texture2D(lightMap,vLightMapUv).rgb,vec3(${man.gamma}))+c*pow(texture2D(cm,vLightMapUv).rgb,vec3(${man.gamma}))+s*pow(texture2D(sm,vLightMapUv).rgb,vec3(${man.gamma})));
      irradiance=vec3(0.); #ifdef USE_ENVMAP
      radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*clamp(dot(LM,vec3(1.6)),.12,1.); #endif`.replace('irradiance=vec3(0.); #ifdef', 'irradiance=vec3(0.);\n#ifdef').replace('1.); #endif', '1.);\n#endif'))
      .replace('#include <opaque_fragment>', `outgoingLight=${q.has('light') ? 'vec3(1.)' : 'diffuseColor.rgb*mix(1.,.45,metalnessFactor)'}*LM+totalSpecular+totalEmissiveRadiance;\n#include <opaque_fragment>`) } })
scene.add(g.scene)
const sky = tl.load('/art/boardroom/img/city.png'); sky.colorSpace = T.SRGBColorSpace; const bd = new T.Mesh(new T.PlaneGeometry(46, 18), new T.MeshBasicMaterial({ map: sky })); bd.position.set(0, 2.6, -30); scene.add(bd)
await new Promise(f => setTimeout(f, 300))
if (!q.has('noenv')) { const rt = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType }), cc = new T.CubeCamera(.1, 60, rt); cc.position.set(0, 1.5, -4.6); const tm = r.toneMapping; r.toneMapping = T.NoToneMapping; cc.update(r, scene); const pm = new T.PMREMGenerator(r); scene.environment = pm.fromCubemap(rt.texture).texture; r.toneMapping = tm }
const a = cams[q.get('cam') || 'hero'] || cams.hero; a.updateWorldMatrix(true, false); a.getWorldPosition(cam.position); a.getWorldQuaternion(cam.quaternion); cam.fov = a.userData.fov || 50; cam.updateProjectionMatrix()
r.setAnimationLoop(() => r.render(scene, cam)); console.log('meshes', meshes, 'tris', tris, Object.keys(cams).join(' ')); (window as any).ready = true
