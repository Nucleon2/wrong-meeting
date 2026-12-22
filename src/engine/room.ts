import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {anchorDefaults, canvasMap, greybox, spots} from './greybox'
import type {Director} from './director'
import type {HotspotId, Theme} from '../contracts'

type Entry={glb:string,warm?:string,cool?:string,range?:number,gamma?:number,meshes?:string[]}
type Bakes={warm:T.Texture,cool:T.Texture,range:number,gamma:number}
const C=T.Color, V=T.Vector3
const uniform=<A>(value:A)=>({value})
export const blueHour:Theme={id:'night',label:'Blue hour',warm:1,cool:.9,warmTint:'#ffd9a8',coolTint:'#8fb4e8',sky:{top:'#0d1a33',horizon:'#4a6a94',fog:'#2c4466'},weather:'rain',daylight:.12}
function colors(theme:Theme){
  return [new C(theme.warmTint).multiplyScalar(theme.warm),new C(theme.coolTint).multiplyScalar(theme.cool),
    new C(theme.sky.top),new C(theme.sky.horizon),new C(theme.sky.fog)]
}
export class Room {
  scene=new T.Scene()
  uniforms={
    warmLight:uniform(new C()),coolLight:uniform(new C()), skyTop:uniform(new C()), horizon:uniform(new C()), haze:uniform(new C()),
    daylight:uniform(0),flash:uniform(0),power:uniform(1),time:uniform(0),rain:uniform(1),snow:uniform(0),
    projector:uniform(new C('#cce5ff')), focusPoint:uniform(new V(99,99,99)),
    reflection:uniform<T.Texture|null>(null), reflectMatrix:uniform(new T.Matrix4()), reflectMix:uniform(0),
    wetQuality:uniform(1),
  }
  private layers=colors(blueHour)
  private cut=false
  private switched=-10
  private strike=-10
  private lampMats=new Map<T.MeshStandardMaterial,T.Color>()
  private flipSlide=true
  private slide=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide})
  private papers=new Map<HotspotId,T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>>()
  private counter=canvasMap(256,96,()=>{})
  private lastNumber=-1
  private glow:T.Sprite
  private fill=new T.HemisphereLight()
  private key=new T.DirectionalLight()
  private bounce=new T.PointLight(0xdfeaff,8,8)
  constructor(public d:Director){
    const texture=canvasMap(128,128,c=>{
      const g=c.createRadialGradient(64,64,0,64,64,64)
      g.addColorStop(0,'#ffffff');g.addColorStop(.32,'#ffeca880');g.addColorStop(1,'#ffd67000')
      c.fillStyle=g;c.fillRect(0,0,128,128)
    })
    this.glow=new T.Sprite(new T.SpriteMaterial({map:texture,blending:T.AdditiveBlending,depthWrite:false}))
    this.glow.visible=false;this.scene.add(this.glow)
    this.scene.background=new C(0x385576)
    this.key.position.set(1.2,7,-2);this.key.target.position.set(0,0,-5)
    this.key.castShadow=true
    Object.assign(this.key.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:.1,far:18})
    this.key.shadow.camera.updateProjectionMatrix()
    this.key.shadow.mapSize.set(1024,1024)
    this.key.shadow.normalBias=.018;this.key.shadow.bias=-.00035;this.key.shadow.radius=3.2
    this.bounce.position.set(-2.25,1.77,-6.29)
    this.scene.add(this.fill,this.key,this.key.target,this.bounce)
    this.slide.map=canvasMap(1024,576,c=>{
      c.fillStyle='#dce8ee';c.fillRect(0,0,1024,576);c.fillStyle='#193629';c.textAlign='center'
      c.font='74px Georgia, serif';c.fillText('Vantage & Pell',512,286)
      c.font='23px sans-serif'; c.fillText('B O A R D    O F    D I R E C T O R S',512,356)
      c.strokeStyle='#b08d4c';c.lineWidth=3;c.strokeRect(28,28,968,520)
    })
  }
  async load(progress:(n:number,msg:string)=>void){
    const assets=(file:string)=>file.startsWith('/')?file:'/world/'+file.replace(/^(\.\/)?world\//,'')
    let zones:Record<string,Entry>={}
    try {
      const r=await fetch('/world/manifest.json')
      if(!location.search.includes('greybox')&&r.ok&&r.headers.get('Content-Type')?.includes('json'))zones=(await r.json()).zones||{}
    } catch { /* standalone greybox */ }
    const gltf=new GLTFLoader(), textures=new T.TextureLoader()
    const add=(root:T.Group,bakes?:Bakes)=>{
      this.scene.add(root);root.updateMatrixWorld(true)
      const mats=new Map<T.Material,T.Material>()
      root.traverse(o=>{
        const name=o.userData.name||o.name
        if(name)this.d.anchors.set(name,o)
        if(name.startsWith('cam.')&&!o.userData.fallback)o.userData.camera=true
        if(name.startsWith('col.')){
          o.visible=false
          if(!/door/i.test(name)){
            const bb=new T.Box3().setFromObject(o)
            if(bb.max.y>.12&&bb.min.y<1.65)this.d.bounds.push(bb)
          }
          return
        }
        if(!(o instanceof T.Mesh))return
        o.receiveShadow=true
        const prep=(m:T.MeshStandardMaterial)=>{
          if(mats.has(m))return mats.get(m)!
          const mat=this.material(m,o.geometry.hasAttribute('uv1')?bakes:undefined)
          mats.set(m,mat);return mat
        }
        o.material=Array.isArray(o.material)?o.material.map(prep):prep(o.material)
      })
    }
    add(anchorDefaults())
    for(const zone of ['boardroom','office'] as const){
      progress(zone==='boardroom'?.12:.52,zone==='boardroom'?'Waxing the table':'Opening the office')
      const entry=zones[zone]
      if(entry?.glb)try{
        const {scene}=await gltf.loadAsync(assets(entry.glb))
        let maps:Bakes|undefined
        if(entry.warm&&entry.cool)try{
          const [warm,cool]=await Promise.all([entry.warm,entry.cool].map(path=>textures.loadAsync(assets(path))))
          for(const m of [warm,cool]){m.flipY=false;m.channel=1;m.colorSpace=T.NoColorSpace}
          maps={warm,cool,range:entry.range??8,gamma:entry.gamma??2.2}
        }catch{console.warn('Using procedural lighting for',zone)}
        add(scene,maps);continue
      }catch(e){console.warn('Using fallback for',zone,e)}
      add(greybox(zone))
    }
    const counter=new T.Mesh(new T.PlaneGeometry(.46,.17),new T.MeshBasicMaterial({map:this.counter}))
    counter.position.set(0,2.31,17.126);this.scene.add(counter)
    this.floor(12,blueHour,0)
  }
  private material(m:T.MeshStandardMaterial,b?:Bakes):T.Material{
    const name=m.name
    if(name.startsWith('screen.slide')){
      this.flipSlide=!!m.userData.grey
      this.slide.map!.flipY=this.flipSlide
      return this.slide
    }
    if(name.startsWith('glass.')){
      const rib=name.includes('ribbed')
      return new T.MeshBasicMaterial({name,color:rib?0x98b0ac:0x92bbc8,transparent:true,opacity:rib?.23:.056,depthWrite:false})
    }
    if(!m.isMeshStandardMaterial)return m
    if(name.startsWith('emit.')){
      this.lampMats.set(m,(m.emissive.getHex()?m.emissive.clone():m.color.clone()).multiplyScalar(Math.max(m.emissiveIntensity,3)))
      m.emissiveIntensity=1
    }
    if(b)m.lightMap=b.warm
    const table=name.startsWith('top.table')?1:name.startsWith('floor.polished')?2:name==='mirror'?3:0
    m.customProgramCacheKey=()=>[!!b,table].join(',')
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,this.uniforms)
      if(b)Object.assign(s.uniforms,{coolMap:uniform(b.cool),decodeRange:uniform(b.range),decodeGamma:uniform(b.gamma)})
      s.vertexShader='varying vec3 worldP;\n'+s.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        worldP=(modelMatrix*vec4(transformed,1.)).xyz;
      `)
      s.fragmentShader=`
        varying vec3 worldP;
        uniform vec3 warmLight,coolLight,focusPoint,projector;
        uniform sampler2D coolMap,reflection;
        uniform mat4 reflectMatrix;
        uniform float power,decodeRange,decodeGamma,reflectMix;
        float pool(vec3 p,vec3 n,vec3 src){
          vec3 ray=src-p;
          return (.15+max(0.,dot(n,normalize(ray))))/(.36+dot(ray,ray));
        }
      `+s.fragmentShader.replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>').replace('#include <lights_fragment_maps>','').replace('#include <opaque_fragment>',`
        vec3 p=worldP;
        vec3 n=inverseTransformDirection(normal,viewMatrix);
        vec3 eye=normalize(cameraPosition-p);
        float grazing=1.-max(dot(n,eye),0.);
        vec3 lighting;
        ${b?`
          lighting=decodeRange*(warmLight*pow(texture2D(lightMap,vLightMapUv).rgb,vec3(decodeGamma))+
            coolLight*pow(texture2D(coolMap,vLightMapUv).rgb,vec3(decodeGamma)));
        `:`
          vec3 source=p.z<0.?vec3(0.,2.68,clamp(floor((p.z+4.75)/2.05+.5),-1.,1.)*2.05-4.75):
            p.z<11.?vec3(sign(p.x)*3.24,2.87,clamp(floor((p.z-1.65)/3.65+.5),0.,2.)*3.65+1.65):
            p.z<17.?vec3(clamp(floor(p.x/3.4+.5),-1.,1.)*3.4,2.94,14.):vec3(0.,2.6,18.);
          float direct=pool(p,n,source)*(p.z<0.?3.4:p.z<17.?4.9:1.35);
          if(p.z<0.)direct+=1.75*pool(p,n,vec3(3.95,1.68,p.z< -5.?-6.3:-3.65));
          float windowLight=p.z<0.?exp(-abs(p.z+9.)*.39):exp(-abs(p.x+8.)*.33);
          float ao=.63+.37*smoothstep(0.,.45,p.y+abs(n.y));
          lighting=ao*(warmLight*(.19+.075*n.y+direct*.79)+coolLight*(.066+windowLight*.8));
          float spec=pow(max(0.,dot(n,normalize(eye+normalize(source-p)))),mix(92.,9.,roughnessFactor));
          lighting+=warmLight*spec*(.25+metalnessFactor*2.);
        `}
        outgoingLight=diffuseColor.rgb*lighting*mix(.51,1.,getShadowMask())+totalEmissiveRadiance+totalSpecular*.07;
        outgoingLight+=diffuseColor.rgb*projector*power*pool(p,n,vec3(-2.4,1.8,-6.9))*2.8;
        float r=length(p-focusPoint);
        outgoingLight+=vec3(1.,.74,.29)*(1.-smoothstep(.12,.73,r))*(.17+pow(grazing,2.));
        ${table?`
          if(reflectMix==${table}. && ${table===3?'true':'n.y>.95'}){
            vec4 clip=reflectMatrix*vec4(p,1.);
            vec2 st=.5+.5*clip.xy/clip.w;
            float polish=${table===1?'1.':'0.'};
            float lines=diffuseColor.r-.19;
            st.y+=polish*lines*.018;
            float blur=${table===1?'1.1+abs(lines)*4.':table===2?'3.15':'.48'};
            vec3 refl=textureLod(reflection,st,blur).rgb;
            refl+=textureLod(reflection,st+vec2(.0017,.006),blur+.6).rgb*.57;
            refl+=textureLod(reflection,st-vec2(.0017,.006),blur+.6).rgb*.57;
            float weight=${table===1?'.114+.59*pow(grazing,3.)':table===2?'.076+.16*pow(grazing,3.)':'.85'};
            outgoingLight=mix(outgoingLight,refl/2.14,weight);
          }` : ''}
        #include <opaque_fragment>
      `)
    }
    return m
  }
  setSlide(canvas:HTMLCanvasElement){
    const map=new T.CanvasTexture(canvas);map.flipY=this.flipSlide;map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
    this.slide.map?.dispose();this.slide.map=map
    const thumb=document.createElement('canvas');thumb.width=thumb.height=1
    const c=thumb.getContext('2d')!;c.drawImage(canvas,0,0,1,1)
    const [r,g,b]=c.getImageData(0,0,1,1).data
    this.uniforms.projector.value.setRGB(r/255,g/255,b/255,T.SRGBColorSpace)
  }
  paper(id:HotspotId,canvas:HTMLCanvasElement|null){
    const old=this.papers.get(id)
    if(old){old.removeFromParent();old.material.map?.dispose();old.geometry.dispose();old.material.dispose();this.papers.delete(id)}
    if(!canvas)return
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
    const mesh=new T.Mesh(new T.PlaneGeometry(.38,.38*canvas.height/canvas.width),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}))
    mesh.position.copy(this.d.point('hotspot.'+id))
    this.d.anchors.get('hotspot.'+id)?.getWorldQuaternion(mesh.quaternion)
    mesh.translateZ(.026);this.scene.add(mesh);this.papers.set(id,mesh)
  }
  floor(floor:number,theme:Theme,seconds:number){
    this.d.floor=floor
    const before=this.layers.map(c=>c.clone()), after=colors(theme),u=this.uniforms
    const day=u.daylight.value, rain=u.rain.value, snow=u.snow.value
    this.d.tween('theme',seconds,f=>{
      this.layers.forEach((c,i)=>c.lerpColors(before[i],after[i],f))
      u.daylight.value=T.MathUtils.lerp(day,theme.daylight,f)
      u.rain.value=T.MathUtils.lerp(rain,theme.weather==='storm'?1.6:theme.weather==='rain'?1:0,f)
      u.snow.value=T.MathUtils.lerp(snow,Number(theme.weather==='snow'),f)
    })
  }
  power(on:boolean){if(this.cut!==on){this.switched=this.d.clock;this.cut=on}}
  flash(){this.strike=this.d.clock}
  update(){
    const d=this.d,t=d.clock,u=this.uniforms,age=t-this.switched,storm=t-this.strike
    const power=u.power.value=(age<.37&&(age<.055||age>.117&&age<.165||age>.26&&age<.31))?Number(this.cut):Number(!this.cut)
    const flash=u.flash.value=Math.exp(-storm*12)+Math.exp(-Math.abs(storm-.207)*29)*.74
    u.time.value=t
    u.warmLight.value.copy(this.layers[0]).multiplyScalar(power)
    u.coolLight.value.copy(this.layers[1]).multiplyScalar(1+flash*5)
    u.skyTop.value.copy(this.layers[2]);u.horizon.value.copy(this.layers[3]);u.haze.value.copy(this.layers[4])
    this.fill.color.copy(u.coolLight.value);this.fill.groundColor.copy(u.warmLight.value);this.fill.intensity=.83
    this.key.color.copy(u.warmLight.value);this.key.intensity=2.8
    this.bounce.color.copy(u.projector.value);this.bounce.intensity=12*power
    for(const [m,base] of this.lampMats)m.emissive.copy(base).multiply(u.warmLight.value)
    this.slide.color.setScalar(.03+power*1.19)
    this.glow.visible=!!d.focus
    if(d.focus){
      u.focusPoint.value.copy(d.point('hotspot.'+d.focus))
      this.glow.position.copy(u.focusPoint.value).lerp(d.camera.position,.14)
      this.glow.scale.setScalar(.82);this.glow.material.opacity=.23+.05*Math.sin(t*5)
    }else u.focusPoint.value.setScalar(99)
    this.papers.forEach((m,id)=>m.visible=d.active.includes(id))
    if(this.lastNumber!==d.floor){
      const c=(this.counter.image as HTMLCanvasElement).getContext('2d')!
      c.fillStyle='#161918';c.fillRect(0,0,256,96);c.fillStyle='#ffc36b';c.font='bold 70px monospace';c.textAlign='center'
      c.fillText('▲ '+String(d.floor).padStart(2,'0'),128,72)
      this.counter.needsUpdate=true;this.lastNumber=d.floor
    }
  }
}
