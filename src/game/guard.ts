import { ShaderChunk } from 'three';
// One invalid pixel (NaN or infinity) gets spread into a black square by the lens blur and bloom.
// Every built-in material ends with this chunk, so stop it here. `?nan` paints offenders magenta.
const bad = new URLSearchParams(location.search).has('nan') ? 'vec3(9., 0., 9.)' : 'vec3(0.)';
ShaderChunk.colorspace_fragment += `
  if (any(isnan(gl_FragColor)) || any(isinf(gl_FragColor))) gl_FragColor = vec4(${bad}, 1.);
  gl_FragColor.rgb = clamp(gl_FragColor.rgb, vec3(0.), vec3(64.));
`;
