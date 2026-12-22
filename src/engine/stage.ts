import {layers, Detail} from './visibility'
import * as T from 'three'
import {canvasMap,random} from './greybox'
import type {Room} from './room'

/** Project a soft volume between the lens and the four edges of the screen. */
export function projector(room:Room){
  const source=room.d.point('light.projector'), screen=room.d.point('light.screen')
  const rand=random(4616),vertices:number[]=[],uv:number[]=[]
  const corner=(x:number,y:number,f:number)=>source.clone().lerp(screen.clone().add(new T.Vector3(1.6*x*.927,.9*y,-.599*x)),f)
  for(let i=0;i<12;i++){
    const y=(i+.5)/6-1
    for(const [side,f] of [[0,.022],[1,.022],[1,1],[0,.022],[1,1],[0,1]]){
      vertices.push(...corner(side?1:-1,y,f).toArray());uv.push((side-.5)*f,f,y)
    }
  }
  const shape=new T.BufferGeometry()
  shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  shape.setAttribute('beam',new T.Float32BufferAttribute(uv,3))
  const options={uniforms:room.uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending}
  const shell=new T.Mesh(shape,new T.ShaderMaterial({
    ...options, side:T.DoubleSide,
    vertexShader:`attribute vec3 beam;varying vec3 v;
      void main(){v=beam;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec3 v;
      uniform vec3 projector;
      uniform float power;
      void main(){
        float glow=.0075/(.095+v.y);
        float edge=(1.-smoothstep(.18,.5,abs(v.x/v.y)))*(1.-v.z*v.z);
        gl_FragColor=vec4(mix(vec3(.23,.42,.79),projector,.65),power*edge*glow*(1.-smoothstep(.82,1.,v.y)));
      }`
  }))
  shell.material.forceSinglePass=true
  shell.layers.set(layers.boardroom);room.scene.add(shell)
  const dust:number[]=[]
  for(let i=0;i<570;i++) dust.push(...corner(rand()*1.86-.93,rand()*1.86-.93,.08+rand()*.89).toArray())
  const points=new T.BufferGeometry()
  points.setAttribute('position',new T.Float32BufferAttribute(dust,3))
  const motes=new T.Points(points,new T.ShaderMaterial({
    ...options,vertexShader:`
      uniform float time;varying float intensity;
      void main(){
        vec3 p=position;
        float phase=p.y*51.+p.x*7.;
        p.y+=.077*sin(phase+time*.61);
        p.x+=.1*cos(phase*.43+time*.3);
        intensity=.085+.26*pow(max(0.,sin(phase+time*1.2)),3.);
        vec4 eye=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;gl_PointSize=clamp(9./-eye.z,1.,4.);
      }`,
    fragmentShader:`
      varying float intensity;uniform float power;uniform vec3 projector;
      void main(){gl_FragColor=vec4(projector,power*intensity*(1.-smoothstep(.04,.5,length(gl_PointCoord-.5))));}`
  }))
  motes.layers.set(layers.boardroom);room.scene.add(motes)
}

export class Stage {
  private probe?:T.WebGLRenderTarget
  private shadows=new Map<T.Object3D,T.Mesh>()
  private contact=new T.MeshBasicMaterial({color:0x090a14,transparent:true,depthWrite:false,map:canvasMap(128,128,c=>{
    const g=c.createRadialGradient(64,64,1,64,64,64)
    g.addColorStop(0,'#ffffffc8');g.addColorStop(.32,'#ffffff91');g.addColorStop(1,'#ffffff00')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })})
  private keys:T.PointLight[]=[]
  private actors:T.Object3D[]=[]
  constructor(private room:Room,private detail:Detail){
    projector(room)
    for(const name of ['marjorie','anika','dale','colin']){
      const l=new T.PointLight(0xffd998,0,2.34)
      l.position.copy(room.d.point('seat.'+name))
      l.position.x*=.53;l.position.y=2.22;l.position.z+=.41
      this.keys.push(l);room.scene.add(l)
    }
    room.d.anchors.forEach((o,name)=>{
      if(/^(printer\.tray|prop\.|movable\.)/.test(name)){
        const bb=new T.Box3().setFromObject(o), sz=bb.getSize(new T.Vector3())
        if(sz.length()<1.7)this.shadow(o,sz.x*1.9,sz.z*1.9,bb.min.y)
      }
    })
    if(room.scene.getObjectByName('greybox.boardroom')){
      for(const [x,z] of [[0,-7.75],[-1.45,-5.7],[1.45,-5.7],[1.45,-3.7],[3.83,-8.1],[0,-3.18],[0,-6.02]]){
        this.ellipse(1.95,1.38).position.set(x,.008,z)
      }
      for(const [x,z] of [[.546,-2.58],[-.26,-6.824],[-.524,-5.44],[.524,-5.96],[.524,-3.96]]){
        this.ellipse(.265,.25).position.set(x,.776,z)
      }
    }
  }
  private ellipse(w:number,d:number){
    const m=new T.Mesh(new T.PlaneGeometry(w,d),this.contact)
    m.rotation.x=-Math.PI/2;this.room.scene.add(m);return m
  }
  private shadow(o:T.Object3D,w:number,d:number,y:number){
    const m=this.ellipse(w,d), box=new T.Box3().setFromObject(o)
    m.userData.offset=box.getCenter(new T.Vector3()).setY(y+.004).sub(o.getWorldPosition(new T.Vector3()))
    this.shadows.set(o,m)
  }
  add(o:T.Object3D,seat:string){
    if(!o.parent)this.room.scene.add(o)
    const anchor=this.room.d.anchors.get(seat)??this.room.d.anchors.get('seat.'+seat)
    if(anchor&&o.position.lengthSq()===0&&o.parent===this.room.scene){
      anchor.getWorldPosition(o.position);anchor.getWorldQuaternion(o.quaternion)
    }
    const head=o.getObjectByName('head')
    if(head)this.room.d.heads.set(seat.replace(/^seat\./,''),head)
    this.actors.push(o)
    this.shadow(o,1.36,1.28,0)
    o.traverse(n=>{
      if(!(n instanceof T.Mesh))return
      this.detail.add(n,true)
      if(seat.startsWith('night.')){
        n.layers.set(layers.office)
        n.castShadow=false
        return
      }
      n.layers.set(layers.actors)
      if(/(face|hair|wool|cotton|knit)/.test(n.material.name))n.layers.enable(layers.tableImage)
      if(!Array.isArray(n.material)&&/^(puppet\.)?(lens|lash)$/.test(n.material.name))return
      n.receiveShadow=true
      n.castShadow=/(face|skin|wool|knit|hair|cotton)/.test(n.material.name)||!(n instanceof T.SkinnedMesh)
      for(const m of Array.isArray(n.material)?n.material:[n.material]){
        if(m.isMeshStandardMaterial&&this.probe&&!m.envMap){
          m.envMap=this.probe.texture;m.envMapIntensity*=.48;m.needsUpdate=true
        }
      }
    })
  }
  capture(renderer:T.WebGLRenderer){
    const target=new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType})
    const cube=new T.CubeCamera(.12,35,target)
    cube.layers.enableAll()
    cube.position.set(0,1.52,-4.6)
    cube.update(renderer,this.room.scene)
    const pmrem=new T.PMREMGenerator(renderer)
    this.probe=pmrem.fromCubemap(target.texture)
    target.dispose();pmrem.dispose()
  }
  update(){
    const u=this.room.uniforms
    for(const k of this.keys){
      k.intensity=this.actors.length?1.85:0
      k.color.copy(u.warmLight.value)
    }
    this.shadows.forEach((m,o)=>{
      m.visible=o.visible&&!!o.parent
      o.getWorldPosition(m.position).add(m.userData.offset)
    })
  }
}
