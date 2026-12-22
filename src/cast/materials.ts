import * as T from 'three';

/**
 * Puppet materials. Colour and baked contact shading live in the vertices, surface detail comes from one small
 * tiling height map projected from the puppet's rest pose, so clay, wool and knit stay glued to the figure.
 */
export const shared = { detail: { value: null as T.Texture | null }, boil: { value: new T.Vector3() }, glint: { value: 1 }, screenOn: { value: 1 } };

interface Kind { rough: number; metal?: number; ch?: [number, number, number]; tile?: number; bump?: number; tone?: number; sss?: number; sheen?: [string, number]; coat?: number; env?: number; boil?: number; gain?: number }
const kinds: Record<string, Kind> = {
  skin: { rough: 0.54, ch: [1, 0, 0], tile: 0.10, bump: 0.0006, tone: 0.11, sss: 1, boil: 1 },
  face: { rough: 0.5, ch: [1, 0, 0], tile: 0.10, bump: 0.0006, tone: 0.11, sss: 1, boil: 1 },
  hair: { rough: 0.46, ch: [1, 0, 0], tile: 0.07, bump: 0.00022, tone: 0.1, sss: 0.15 },
  felt: { rough: 0.95, ch: [0, 1, 0], tile: 0.03, bump: 0.0003, tone: 0.35, sheen: ['#6d6258', 0.5] },
  wool: { rough: 0.92, ch: [0, 1, 0], tile: 0.065, bump: 0.00055, tone: 0.42, sheen: ['#8f9a92', 0.45] },
  knit: { rough: 0.95, ch: [0, 0, 1], tile: 0.075, bump: 0.0013, tone: 0.45, sheen: ['#8a7a5c', 0.5] },
  cotton: { rough: 0.85, ch: [0, 1, 0], tile: 0.03, bump: 0.0002, tone: 0.16, sheen: ['#777777', 0.6] },
  silk: { rough: 0.5, ch: [0, 1, 0], tile: 0.022, bump: 0.00012, tone: 0.15, sheen: ['#a08a70', 0.35] },
  leather: { rough: 0.48, ch: [1, 0, 0], tile: 0.05, bump: 0.0003, tone: 0.2 },
  brass: { rough: 0.28, metal: 1, ch: [1, 0, 0], tile: 0.05, bump: 0.00008, tone: 0.1, env: 1.6 },
  lacquer: { rough: 0.35, coat: 0.6, ch: [1, 0, 0], tile: 0.05, bump: 0.00006 },
  horn: { rough: 0.3, coat: 0.7, env: 1.3 },
  teeth: { rough: 0.32, coat: 0.3 },
  lash: { rough: 0.7 },
  pearl: { rough: 0.22, sheen: ['#c8b8d0', 0.3], env: 1.4 },
  gem: { rough: 0.08, coat: 1, env: 1.8, gain: 1.6 },
};

const cache = new Map<string, T.Material>();

/** interpolated normals can cancel out where a morph folds the skin over itself */
const safeNormal = `#include <normal_fragment_begin>
  if (!(dot(normal, normal) > .25)) normal = normalize(vViewPosition + vec3(0., 0., 1e-5));`;
/** ?castnan paints any pixel the guard had to rescue bright magenta */
const rescue = typeof location !== 'undefined' && location.search.includes('castnan') ? 'vec3(9., 0., 9.)' : 'diffuseColor.rgb * .1';
const force = typeof location !== 'undefined' && location.search.includes('castnan=all') ? 'true || ' : '';
const safeOut = `if (${force}!(dot(outgoingLight, vec3(1.)) >= 0. && dot(outgoingLight, vec3(1.)) < 300.)) outgoingLight = ${rescue};
#include <opaque_fragment>`;

const vertexPars = `varying vec3 vRest; varying vec3 vRestN;\n#include <common>`;
const detailPars = `
varying vec3 vRest; varying vec3 vRestN;
uniform sampler2D detailMap; uniform vec3 detailCh; uniform float detailTile, detailBump, detailTone, sssAmount; uniform vec3 boil;
float clayAO = 1.0;
float detailAt(vec3 p, vec3 w){
  p = p / detailTile;
  return dot(texture2D(detailMap, p.zy).rgb, detailCh) * w.x + dot(texture2D(detailMap, p.xz + .37).rgb, detailCh) * w.y + dot(texture2D(detailMap, p.xy + .71).rgb, detailCh) * w.z;
}`;

/** cloth printed in the shader from the rest pose, so stripes stay razor sharp */
const prints: Record<string, string> = {
  stripe: 'float s = abs(fract(vLip.x / .0165) - .5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10, .24, .42), smoothstep(.17, .11, s) * .8);',
  pin: 'float s = abs(fract(vLip.x / .0165) - .5) * 1.85; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .44, .47), (1. - smoothstep(.03, .075, s)) * .55);',
  loud: `float t = (vRest.x * .8 + vRest.y) / .046; float f = fract(t);
    vec3 a = vec3(.72, .13, .015), b = vec3(.012, .13, .125), y = vec3(.88, .60, .16);
    vec3 col = mix(a, b, smoothstep(.49, .51, f)); col = mix(col, y, smoothstep(.49, .5, f) * (1. - smoothstep(.57, .58, f))); col = mix(col, y, smoothstep(.92, .93, f));
    float g = fract((vRest.x * .8 - vRest.y * .62) / .03); col = mix(col, y, 1. - smoothstep(.13, .15, length(vec2((f - .25) * 1.35, g - .5))));
    diffuseColor.rgb = col;`,
  dull: 'float f = fract((vRest.y - vRest.x) / .021); diffuseColor.rgb = mix(vec3(.115, .018, .024), vec3(.30, .25, .17), smoothstep(.76, .79, f) * (1. - smoothstep(.95, .98, f)));',
};

export function clay(name: string, lip = '#8f3a36'): T.Material {
  const key = name === 'face' ? name + lip : name;
  const have = cache.get(key);
  if (have) return have;
  const m = name === 'eye' ? eye() : name === 'lens' ? lens() : solid(name, lip);
  m.name = 'puppet.' + name;
  cache.set(key, m);
  return m;
}

function solid(full: string, lip: string): T.Material {
  const [name, print] = full.split('.');
  const k = kinds[name] ?? kinds.cotton, face = name === 'face', uv = face || print === 'stripe' || print === 'pin';
  const m = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: k.rough, metalness: k.metal ?? 0 });
  if (k.sheen) { m.sheen = 1; m.sheenColor = new T.Color(k.sheen[0]).multiplyScalar(0.55); m.sheenRoughness = k.sheen[1]; }
  if (k.coat) { m.clearcoat = k.coat; m.clearcoatRoughness = 0.12; }
  const ch = k.ch ?? [1, 0, 0];
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      detailMap: shared.detail, boil: shared.boil, detailCh: { value: new T.Vector3(...ch) }, detailTile: { value: k.tile ?? 0.05 },
      detailBump: { value: k.bump ?? 0 }, detailTone: { value: k.tone ?? 0 }, sssAmount: { value: k.sss ?? 0 }, lipColor: { value: new T.Color(lip) },
    });
    s.vertexShader = s.vertexShader.replace('#include <common>', (uv ? 'varying vec2 vLip;\n' : '') + vertexPars).replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = position; vRestN = normal;${uv ? 'vLip = uv;' : ''}`);
    let f = s.fragmentShader;
    f = f.replace('#include <common>', '#include <common>\n' + (uv ? 'varying vec2 vLip; uniform vec3 lipColor;\n' : '') + detailPars);
    f = f.replace('#include <color_fragment>', `
      diffuseColor.rgb *= max(vColor.rgb, vec3(0.)) * ${(k.gain ?? 1).toFixed(2)};
      clayAO = clamp(vColor.a, .03, 1.);
      ${print ? '{ ' + prints[print] + ' }' : ''}
      ${face ? `float lipMask = 1. - smoothstep(-.03, .05, vLip.x);
      lipMask *= 1. - clamp(vLip.y, 0., 1.);
      diffuseColor.rgb = mix(diffuseColor.rgb, lipColor * mix(.32, 1., smoothstep(-.36, -.22, vLip.x)), lipMask);` : ''}`);
    f = f.replace('#include <normal_fragment_maps>', `
      {
        vec3 w = abs(vRestN) + 1e-4; w = w * w * w; w /= w.x + w.y + w.z;
        vec3 q = vRest${k.boil ? ' + boil' : ''};
        float h0 = detailAt(q, w);
        if (detailBump > 0.) {
          vec2 dh = clamp(vec2(detailAt(q + dFdx(vRest), w) - h0, detailAt(q + dFdy(vRest), w) - h0), -.5, .5) * detailBump;
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1) * faceDirection;
          // grazing triangle edges make these derivatives blow up or vanish: keep the plain normal there
          vec3 bent = abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2);
          float size = dot(bent, bent);
          if (size > 1e-22 && size < 1e6) normal = bent * inversesqrt(size);
        }
        diffuseColor.rgb *= 1. + detailTone * (h0 - .55) * 1.6;
      }`);
    if (face) f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .34, lipMask);');
    if (k.sss) {
      // light wraps round clay and comes back red at the terminator
      f = f.replace('#include <lights_physical_pars_fragment>', T.ShaderChunk.lights_physical_pars_fragment.replace(
        /reflectedLight\.directDiffuse \+= irradiance \*/, `
        {
          float nl = dot(geometryNormal, directLight.direction);
          vec3 wr = vec3(.28, .20, .165) * sssAmount;
          vec3 wrapped = pow(saturate((vec3(nl) + wr) / (1. + wr)), vec3(1.15));
          irradiance = mix(irradiance, wrapped * directLight.color, sssAmount);
        }
        reflectedLight.directDiffuse += irradiance *`));
    }
    f = f.replace('#include <aomap_fragment>', `
      {
        vec3 tint = pow(vec3(clayAO), ${k.sss ? 'vec3(.88, 1.04, 1.08)' : 'vec3(1.)'});
        reflectedLight.indirectDiffuse *= tint;
        reflectedLight.indirectSpecular *= clayAO * clayAO;
        reflectedLight.directDiffuse *= mix(vec3(1.), tint, .62);
        reflectedLight.directSpecular *= clayAO;
      }`);
    s.fragmentShader = f.replace('#include <normal_fragment_begin>', safeNormal).replace('#include <opaque_fragment>', safeOut);
  };
  m.customProgramCacheKey = () => `puppet-${full}`;
  return m;
}

/** glossy bead with a soft-box reflection that always reads from the camera side */
function eye(): T.Material {
  const m = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { glint: shared.glint });
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float glint;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= max(vColor.rgb, vec3(0.)) * mix(.45, 1., clamp(vColor.a, 0., 1.));')
      .replace('#include <opaque_fragment>', `
        {
          vec3 V = normalize(vViewPosition);
          vec3 R = reflect(-V, normalize(vNormal));
          vec3 L = normalize(V + vec3(-.62, .78, .25)), X = normalize(cross(vec3(0., 1., 0.), L)), Y = cross(L, X);
          float z = max(dot(R, L), 1e-3);
          vec2 q = vec2(dot(R, X), dot(R, Y)) / z;
          vec2 e = abs(q - vec2(0., .0)) - vec2(.20, .26);
          float box = (1. - smoothstep(-.05, .05, max(e.x, e.y))) * step(.01, dot(R, L));
          box *= 1. - .55 * (1. - smoothstep(.0, .035, min(abs(q.x + .02), abs(q.y - .02))));
          vec3 L2 = normalize(V + vec3(.7, -.75, .2));
          float low = pow(max(dot(R, L2), 0.), 26.);
          float lit = smoothstep(.0, .22, dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3(.4)) / max(dot(diffuseColor.rgb, vec3(.33)), .04));
          outgoingLight += diffuseColor.rgb * diffuseColor.rgb * .16 * lit;
          outgoingLight += glint * lit * (box * vec3(.92, .97, 1.05) * 1.25 + low * vec3(.5, .36, .22) * .35);
        }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'puppet-eye';
  return m;
}

/** spectacle lens: nearly clear, and it mirrors the real slide screen when the angle is right */
function lens(): T.Material {
  const m = new T.MeshPhysicalMaterial({ color: '#dfe9f2', roughness: 0.05, transparent: true, opacity: 1, depthWrite: false, envMapIntensity: 1 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { screenOn: shared.screenOn });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vWN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vW = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW, vWN; uniform float screenOn;')
      .replace('#include <opaque_fragment>', `
        {
          vec3 V = normalize(cameraPosition - vW), N = normalize(vWN);
          if (dot(V, N) < 0.) N = -N;
          vec3 R = reflect(-V, N);
          vec3 c = vec3(-2.95, 1.75, -7.9), n = vec3(.375, 0., .927), x = vec3(.927, 0., -.375);
          float d = dot(c - vW, n) / dot(R, n);
          vec3 h = vW + R * d - c;
          vec2 e = abs(vec2(dot(h, x), h.y)) - vec2(1.6, .9);
          float hit = d > 0. ? 1. - smoothstep(-.12, .12, max(e.x, e.y)) : 0.;
          float fres = .05 + .95 * pow(1. - max(dot(V, N), 0.), 5.);
          vec3 Vv = normalize(vViewPosition);
          vec3 Rv = reflect(-Vv, normalize(vNormal));
          vec3 L = normalize(Vv + vec3(-.95, .75, .1));
          float streak = smoothstep(.965, .985, dot(Rv, L)) * .55 + smoothstep(.93, .94, dot(Rv, L)) * .10;
          vec3 glow = vec3(.80, .90, 1.) * (hit * (.38 + fres) + streak * .55) * screenOn;
          outgoingLight = glow + totalSpecular;
          diffuseColor.a = clamp(max(max(outgoingLight.r, outgoingLight.g), outgoingLight.b) * .9 + .035, 0., .92);
          outgoingLight /= max(diffuseColor.a, .02);
        }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'puppet-lens';
  return m;
}
