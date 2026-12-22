import * as T from 'three'
import {random} from './greybox'
import type {Room} from './room'

const skyUniforms=`
uniform float time,daylight,flash;
uniform vec3 haze,skyTop,horizon;
float hash(vec2 p) {
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
`
export class City {
  private scene=new T.Scene()
  private camera=new T.PerspectiveCamera()
  private buffer=new T.WebGLRenderTarget(1280,720,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  private project={value:new T.Matrix4()}
  private quality=2
  private last=-10
  private eye=new T.Vector3()
  private view=new T.Quaternion()
  private floor=0
  constructor(private room:Room){
    const rand=random(548), u=room.uniforms
    const sky=new T.Mesh(new T.SphereGeometry(745,26,15),new T.ShaderMaterial({
      uniforms:u,side:T.BackSide,depthWrite:false,
      vertexShader:`varying vec3 dir;
        void main(){dir=position-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader:skyUniforms+`
      varying vec3 dir;
      void main(){
        vec3 d=normalize(dir);
        vec2 uv=d.xz/(.09+max(0.,d.y))*1.2+vec2(time*.007,0.);
        float cloud=noise(uv)*.55+noise(uv*2.1)*.27+noise(uv*4.3)*.12+noise(uv*8.9)*.06;
        float band=smoothstep(.01,.13,d.y)*(1.-smoothstep(.19,.66,d.y));
        vec3 col=mix(horizon,skyTop,smoothstep(-.06,.54,d.y+.13*cloud));
        col=mix(col,haze,(1.-smoothstep(-.08,.1,d.y))*.85);
        col+=band*(cloud-.4)*(.085+.25*daylight)*vec3(.63,.84,1.);
        col+=vec3(1.,.65,.29)*daylight*pow(max(0.,dot(d,normalize(vec3(.25,.095,-1.)))),92.)*2.;
        col+=flash*(.2+cloud*1.2)*vec3(.64,.78,1.);
        gl_FragColor=vec4(max(vec3(.003),col),1.);
      }`
    }))
    sky.renderOrder=-2;this.scene.add(sky)
    const blocks:number[][]=[],lights:number[]=[],traffic:number[]=[]
    function block(x:number,y:number,z:number,w:number,h:number,d:number,style:number){
      blocks.push([x,y+h/2,z,w,h,d,style,rand()*811])
    }
    for(let i=-11;i<=11;i++)for(let j=-11;j<=11;j++){
      if((Math.abs(i)<2&&Math.abs(j)<2)||rand()<.16)continue
      const x=i*34+(rand()-.5)*6,z=j*34+(rand()-.5)*6
      const w=12+rand()*12,d=13+rand()*11
      const far=Math.hypot(x,z), landmark=i===1&&j===-4
      let h=landmark?55:14+Math.pow(rand(),1.52)*(far<91?37:far<150?81:157)
      if(j<0&&Math.abs(i)<=1&&!landmark)h*=.52
      if(i===0&&j===-2)h=22
      const steps=landmark?4:Math.floor(rand()*3)
      const style=1+Math.floor(rand()*4)
      block(x,0,z,w,h,d,style)
      for(let k=0;k<steps;k++){
        const s=.75**(k+1),h2=landmark?6:3+rand()*7
        block(x,h,z,w*s,h2,d*s,style);h+=h2
      }
      if(steps===0 || rand()<.36)block(x+w*.15,h,z,w*.31,2,d*.31,0)
      if(landmark||rand()<.34){
        block(x,h,z,.45,9,.45,0)
        lights.push(x,h+9,z)
      }
    }
    // Far bank. Keep the crowns just off the chair's silhouette, so the
    // skyline still has an illuminated edge when the lift climbs above it.
    for(const [x,z,h,w] of [[-43,-416,161,22],[-17,-461,139,21],[24,-427,152,25],[46,-448,184,18],[69,-422,134,23]]){
      block(x,0,z,w,h,w,3)
      block(x,h,z,w*.79,7,w*.79,1)
      block(x,h+7,z,w*.58,5,w*.58,2)
      if(h>155){
        block(x,h+12,z,w*.34,5,w*.34,0)
        block(x,h+17,z,1,10,1,0)
        lights.push(x,h+27,z)
      }
    }
    block(0,-2,0,920,2,920,0)
    const geometry=new T.BoxGeometry(), shapes=new Float32Array(blocks.length*3),styles=new Float32Array(blocks.length*2)
    geometry.setAttribute('extent',new T.InstancedBufferAttribute(shapes,3))
    geometry.setAttribute('style',new T.InstancedBufferAttribute(styles,2))
    const towers=new T.InstancedMesh(geometry,new T.ShaderMaterial({
      uniforms:u,vertexShader:`
        attribute vec3 extent;attribute vec2 style;
        varying vec3 p, localP, n;
        flat varying vec2 kind;
        void main(){
          localP=position*extent;kind=style;n=normal;
          p=(instanceMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader:skyUniforms+`
      varying vec3 p,localP,n;
      flat varying vec2 kind;
      void main(){
        float distanceToEye=length(cameraPosition-p);
        float fog=1.-exp(-.0055*distanceToEye);
        float side=n.x*.14+n.z*.34+n.y*.6+.72;
        float seed=kind.y;
        vec3 base=vec3(.016,.028,.055)*side*(.43+1.16*fract(seed));
        base+=vec3(.22,.18,.14)*daylight*side+vec3(.075,.1,.14)*flash*side;
        vec3 lit=vec3(0.);
        if(n.y==0.&&kind.x>.5){
          vec2 tile=vec2((localP.x+localP.z)/(kind.x==2.?1.74:2.31),p.y/3.35);
          vec2 cell=floor(tile), st=abs(fract(tile)-.5),aa=min(fwidth(tile)*.6,vec2(.3));
          float strip=hash(vec2(seed,cell.y));
          float jitter=hash(cell+seed);
          vec2 halfsize=kind.x==3.?vec2(.43,.24):kind.x==4.?vec2(.24,.36):vec2(.32,.26);
          vec2 pane=1.-smoothstep(halfsize-aa,halfsize+aa,st);
          float on=step(.78+fract(seed)*.15-strip*.24,jitter);
          if(kind.x==3.)on=max(on,step(.74,strip)*.75);
          float warm=hash(floor(cell/vec2(3,1))+seed);
          vec3 tint=mix(vec3(.22,.59,1.),vec3(1.,.61,.26),smoothstep(.24,.45,warm));
          float lightLevel=(.13+pow(hash(cell-seed),3.)*2.95)*(1.-.8*daylight);
          lit=tint*on*lightLevel*pane.x*pane.y;
          base*=.73+.26*smoothstep(.46,.48,st.x)+.23*strip;
          base+=vec3(.023,.042,.067)*pane.x*pane.y*(1.-on)*strip;
          if(kind.x==4.)base+=step(.437,st.x)*vec3(.038,.039,.047);
        }
        vec3 veil=mix(haze,horizon,.23+.33*smoothstep(20.,150.,p.y));
        vec3 color=mix(base,veil,fog*fog)+lit*exp(-.0071*distanceToEye);
        color+=veil*(.55+flash)*exp(-p.y*.046);
        gl_FragColor=vec4(color,1.);
      }`
    }),blocks.length)
    blocks.forEach(([x,y,z,w,h,d,s,r],i)=>{
      towers.setMatrixAt(i,new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z))
      shapes.set([w,h,d],3*i);styles.set([s,r],2*i)
    })
    this.scene.add(towers)
    for(let i=-6;i<=6;i++)for(let j=0;j<99;j++)traffic.push((i+.5)*34,rand()*2-1,rand()*440)
    for(const cars of [false,true]){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(cars?traffic:lights,3))
      const points=new T.Points(g,new T.ShaderMaterial({
        uniforms:u,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
        vertexShader:`
        varying vec3 color; uniform float time;
        void main(){
          vec3 p=position;
          ${cars?`
            float s=sign(p.y);
            p=vec3(p.x+s*1.75,.9,mod(p.z+s*time*5.6,440.)-220.);
            if(abs(position.y)<.5)p=p.zyx;
            color=s>0.?vec3(2.9,2.2,1.3):vec3(2.,.23,.085);
          `:`
            color=vec3(2.4,.062,.017)*smoothstep(.12,.87,sin(time*3.2+p.x+p.z));
          `}
          vec4 view=viewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*view;
          gl_PointSize=clamp(${cars?'320.':'740.'}/-view.z,${cars?'2.':'4.8'},9.);
        }`,
        fragmentShader:`varying vec3 color;
        void main(){vec2 xy=gl_PointCoord-.5;gl_FragColor=vec4(color,exp(-dot(xy,xy)*21.));}`
      }))
      points.frustumCulled=false;this.scene.add(points)
    }
    room.scene.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      const convert=(m:T.Material)=>m.name.startsWith('glass.window')?this.window:m
      o.material=Array.isArray(o.material)?o.material.map(convert):convert(o.material)
    })
    this.window.uniforms={...u,cityImage:{value:this.buffer.texture},cityProject:this.project}
  }
  private window=new T.ShaderMaterial({
    name:'glass.window',side:T.DoubleSide,
    vertexShader:`
      varying vec3 worldP;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        worldP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:skyUniforms+`
      varying vec3 worldP;
      uniform mat4 cityProject;
      uniform float rain,snow,wetQuality;
      // A running bead and its wavering trail share the same column seed.
      vec4 drops(vec2 p,float scale,float travel){
        vec2 grid=p*scale;
        float lane=hash(vec2(floor(grid.x),scale));
        grid.y=grid.y*mix(1.,.14,travel)+lane*53.+time*travel*(.11+lane*.56)*(.65+rain*.48);
        vec2 id=floor(grid),q=fract(grid)-.5;
        float key=hash(id);
        q.x+=mix((key-.5)*.69,.09*sin(21.*p.y+lane*62.)+.055*sin(p.y*58.),travel);
        q.y+=(hash(id+.54)-.5)*.44*(1.-travel);
        float size=(.042+key*key*.116)*(1.+travel*.24);
        vec2 local=q*vec2(1.,mix(.9,4.5,travel))/size;
        float d=length(local);
        float mask=(1.-smoothstep(.65,1.14,d))*smoothstep(.18,.52,key);
        float trail=travel*smoothstep(.015,.08,q.y)*(1.-smoothstep(.18,.46,q.y))*(1.-smoothstep(.01,.08,abs(q.x)));
        vec2 slope=local*mask+vec2(q.x*6.,.01)*trail;
        float light=pow(max(0.,1.-length(local-vec2(-.2,-.49))),3.)*mask;
        return vec4(slope,light+.036*trail,mask+trail);
      }
      float flakes(vec2 p,float scale){
        vec2 grid=p*scale;
        grid.y+=time*1.07;
        grid.x+=.39*sin(grid.y*.65+time*.59)+time*.28;
        vec2 id=floor(grid),q=fract(grid)-.5;
        float r=hash(id);
        q+=vec2(r-.5,hash(id+.7)-.5)*.61;
        return (1.-smoothstep(.015,.09+.055*r,length(q)))*step(.55,r);
      }
      uniform sampler2D cityImage;
      void main(){
        vec3 ray=worldP-cameraPosition;
        vec4 clip=cityProject*vec4(ray,0.);
        vec2 uv=(clip.xy/max(.001,clip.w))*.5+.5;
        vec2 glass=vec2(worldP.x< -7.7?worldP.z:worldP.x,worldP.y);
        vec4 water=vec4(0.);
        if(rain>.01){
          water=drops(glass,7.7,0.)+drops(glass,4.2,1.);
          if(wetQuality>.5)water+=drops(glass+.34,15.,0.)*.64;
          if(wetQuality>1.5)water+=drops(glass-.53,9.1,1.)*.54;
          water*=min(1.3,rain);
        }
        vec2 bend=water.xy*.054;
        vec3 col=textureLod(cityImage,uv+bend,max(.12,.31+rain*.64-water.w*.76)).rgb;
        col+=water.z*vec3(.42,.53,.66)+water.w*vec3(.009,.017,.028);
        if(snow>.01)col+=snow*(flakes(glass,3.2)*.45+flakes(glass+1.,6.4)*.3+flakes(glass,12.)*.18);
        col+=vec3(.009,.013,.018)*pow(1.-abs(normalize(ray)[worldP.x< -7.7?0:2]),2.);
        gl_FragColor=vec4(col+vec3(.002,.005,.008),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  resize(w:number,h:number,q:number){
    this.quality=q;this.room.uniforms.wetQuality.value=q
    this.last=-10
    const k=[.41,.58,.77][q]
    this.buffer.setSize(Math.floor(w*k),Math.floor(h*k))
  }
  render(renderer:T.WebGLRenderer){
    const {d}=this.room,cam=this.camera
    if(d.pos.z>11 && d.camera.getWorldDirection(new T.Vector3()).z>0)return
    // The glass reprojects rays between city updates, even as the camera pans.
    if(d.clock>this.last&&d.clock-this.last<[.17,.10,.066][this.quality]&&
      d.floor===this.floor&&this.view.angleTo(d.camera.quaternion)<.07&&
      this.eye.distanceToSquared(d.pos)<.12&&Math.abs(cam.fov-d.camera.fov*1.29)<2&&
      this.room.uniforms.flash.value<.02)return
    this.last=d.clock;this.eye.copy(d.pos);this.view.copy(d.camera.quaternion);this.floor=d.floor
    cam.copy(d.camera);cam.fov=Math.min(128,d.camera.fov*1.29);cam.updateProjectionMatrix()
    cam.position.y+=Math.max(12,d.floor)*3.38;cam.updateMatrixWorld()
    this.project.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    renderer.setRenderTarget(this.buffer);renderer.render(this.scene,cam);renderer.setRenderTarget(null)
  }
}
