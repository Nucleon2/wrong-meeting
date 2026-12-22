import type {Profile} from './profile'
import * as T from 'three'
import type {Room} from './room'
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js'

const vertexShader=`varying vec2 st;
void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`

/** Threshold before downsampling to keep ordinary white paper out of the glow. */
const bright=`
varying vec2 st;
uniform sampler2D image;
uniform vec2 pixel;
vec3 extract(vec2 offset){
  vec3 rgb=texture2D(image,st+offset*pixel).rgb;
  if(any(isnan(rgb))||any(isinf(rgb)))return vec3(0.);
  rgb=clamp(rgb,0.,9.);
  return rgb*smoothstep(1.12,2.25,max(max(rgb.r,rgb.g),rgb.b));
}
void main(){
  vec3 c=extract(vec2(-1,-1))+extract(vec2(1,-1))+extract(vec2(1,1))+extract(vec2(-1,1));
  gl_FragColor=vec4(c*.25,1.);
}`

const finish=`
varying vec2 st;
uniform sampler2D image,glow,zBuffer;
uniform float time,focus,nerves,pulse,grade,menu;
uniform vec2 pixel,planes;
uniform mat4 previousClip;
uniform bool reuse;
float depthAt(vec2 p){
  float d=texture2D(zBuffer,p).x;
  return planes.x*planes.y/(planes.y-d*(planes.y-planes.x));
}
float luma(vec3 c){return dot(c,vec3(.27,.62,.11));}
float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 lens(vec2 uv,float radius,float seed,float z) {
  vec3 c=texture2D(image,uv).rgb;
  if(radius>.61 && grade>.5){
    vec2 dir=vec2(cos(seed),sin(seed));
    float w=.9; c*=w;
    for(int i=0;i<12;i++){
      if(i==7&&grade<1.5)break;
      vec2 off=dir*radius*sqrt((float(i)+.8)/(grade>1.5?12.:7.));
      vec3 s=texture2D(image,uv+off*pixel).rgb;
      float k=1.+min(1.,luma(s)*.36);
      c+=s*k; w+=k;
      dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
    }
    return c/w;
  }
  // Follow the edge tangent to smooth high-contrast subpixel highlights.
  vec3 a=texture2D(image,uv+pixel*vec2(-.5,-.5)).rgb;
  vec3 b=texture2D(image,uv+pixel*vec2(.5,-.5)).rgb;
  vec3 e=texture2D(image,uv+pixel*vec2(-.5,.5)).rgb;
  vec3 f=texture2D(image,uv+pixel*vec2(.5,.5)).rgb;
  vec2 edge=vec2(luma(a+b-e-f),luma(b+f-a-e));
  float contrast=length(edge);
  if(contrast>.044){
    vec2 delta=pixel*edge/(contrast+.001)*.59;
    c=mix(c,.5*(texture2D(image,uv+delta).rgb+texture2D(image,uv-delta).rgb),.46);
  }
  return c;
}
void main(){
  vec2 xy=2.*st-1.;
  float r=dot(xy,xy);
  float panic=smoothstep(.36,.97,nerves);
  vec2 uv=st-xy*r*(.022+.006*pulse)*panic;
  if(reuse){
    // Reproject the current film plane into the last depth-bearing view.
    float depth=texture2D(zBuffer,uv).x;
    vec4 clip=previousClip*vec4(uv*2.-1.,depth*2.-1.,1.);
    uv=.5+.5*clip.xy/clip.w;
  }
  float seed=grain(gl_FragCoord.xy);
  float z=depthAt(uv);
  float lensDistance=focus*(1.+panic*(.21*sin(time*3.1)-.14*pulse));
  float coc=min(8.,abs(1./max(.3,z)-1./lensDistance)*7.8);
  // Hold a deeper field across both rows of faces in a group portrait.
  float group=abs(menu)*(1.-smoothstep(.14,.33,abs(st.y-.56)));
  coc*=1.-.72*group;
  float edge=smoothstep(.18,1.15,r);
  float radius=(coc+(.64*nerves+panic*(6.5+2.*pulse))*edge)*.00111/pixel.y;
  vec3 rgb=lens(uv,radius,seed*6.28,z);
  if(panic>.01){
    vec2 stretch=xy*panic*edge*(.008+.003*pulse);
    rgb=mix(rgb,.5*(texture2D(image,uv-stretch).rgb+texture2D(image,uv+stretch).rgb),.37*panic);
  }
  vec3 halo=textureLod(glow,uv,1.3).rgb*.075+textureLod(glow,uv,2.7).rgb*.128+textureLod(glow,uv,4.2).rgb*.145;
  rgb+=halo;
  rgb=mix(rgb,vec3(luma(rgb)),.077);
  rgb=rgb*vec3(1.012,1.,.982)+vec3(.0018,.0025,.0042);
  rgb*=max(.55,1.-.128*r);
  rgb=mix(rgb,vec3(luma(rgb)),panic*(.13+.35*edge));
  rgb*=exp2(-panic*edge*(2.9+.86*pulse));
  rgb.r+=panic*pulse*edge*.021;
  gl_FragColor=vec4(rgb,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb*=1.-max(menu,0.)*(1.-smoothstep(.17,.45,st.x))*.79;
  gl_FragColor.rgb*=1.-panic*edge*(.79+.1*pulse);
  gl_FragColor.rgb+=(grain(gl_FragCoord.xy+floor(time*24.))-.5)*.025;
}`
export class Lens {
  private main=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
  private glow=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true})
  private params={
    previousClip:{value:new T.Matrix4()},reuse:{value:false},
    time:{value:0},focus:{value:5},nerves:{value:0},pulse:{value:0},grade:{value:2},menu:{value:0},
    image:{value:this.main.texture},glow:{value:this.glow.texture},zBuffer:{value:this.main.depthTexture},
    pixel:{value:new T.Vector2()},planes:{value:new T.Vector2()}
  }
  private extract=new FullScreenQuad(new T.ShaderMaterial({uniforms:this.params,vertexShader,fragmentShader:bright,depthTest:false,depthWrite:false}))
  private final=new FullScreenQuad(new T.ShaderMaterial({uniforms:this.params,vertexShader,fragmentShader:finish,depthTest:false,depthWrite:false}))
  private lastCamera=new T.PerspectiveCamera()
  private clip=new T.Matrix4()
  private motion=new T.Vector3()
  private pose=-1
  private lastTime=-10
  canReuse(room:Room,pose:number){
    const {d}=room,cam=d.camera,last=this.lastCamera
    const q=this.params.grade.value
    if(q===2||pose!==this.pose||d.clock<=this.lastTime||room.uniforms.flash.value>.01||
      d.mode==='cinematic'||d.zone==='lift'||d.animating||d.focus)return false
    const low=q===0
    // Between puppet poses a small forward step is safe to reproject. Keep
    // fresh depth on medium for strafing past a desk or turning a corner.
    const delta=this.motion.copy(cam.position).applyMatrix4(last.matrixWorldInverse)
    const forward=d.mode==='walk'&&delta.z<0&&delta.x**2+delta.y**2<.000144
    const limit=forward&&low?.103:(low||forward?.051:.00245)
    return delta.lengthSq()<limit*limit&&
      cam.quaternion.angleTo(last.quaternion)<(low?.012:.003)&&Math.abs(cam.fov-last.fov)<(low?.5:.12)
  }
  resize(w:number,h:number,quality:number){
    this.pose=-1
    this.main.samples=quality===2?2:0
    this.main.setSize(w,h)
    this.glow.setSize(Math.max(2,w>>2),Math.max(2,h>>2))
    this.params.pixel.value.set(1/w,1/h);this.params.grade.value=quality
  }
  render(renderer:T.WebGLRenderer,room:Room,gpu?:Profile,reuse=false,pose=-1){
    const d=room.d,cam=d.camera,p=this.params
    p.time.value=d.clock;p.focus.value=d.focusPlane;p.nerves.value=d.nerves;p.pulse.value=d.pulse
    p.menu.value=d.mode==='title'?(cam.aspect>=1?1:-1):0
    p.planes.value.set(cam.near,cam.far)
    p.reuse.value=reuse
    if(reuse){
      p.previousClip.value.copy(this.clip).multiply(cam.matrixWorld).multiply(cam.projectionMatrixInverse)
      gpu?.next();gpu?.next()
    }else{
      this.lastCamera.copy(cam)
      this.clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
      this.pose=pose;this.lastTime=d.clock
      renderer.setRenderTarget(this.main);renderer.render(room.scene,cam)
      gpu?.next()
      renderer.setRenderTarget(this.glow);this.extract.render(renderer)
      gpu?.next()
    }
    renderer.setRenderTarget(null);this.final.render(renderer)
  }
}
