import * as T from 'three'
import type { Engine, HotspotId, Look, Zone } from '../contracts'
import {seats, spots} from './greybox'
const V=T.Vector3, {clamp,lerp,damp}=T.MathUtils
const smooth=(t:number)=>t*t*(3-2*t)
type Mode=Parameters<Engine['setMode']>[0]
type EventMap={'hotspot:focus':HotspotId|null,'hotspot:use':HotspotId,'seat:near':boolean,'seat:use':undefined,'step':'stone'|'carpet'|'wood',zone:Zone}

export class Director {
  camera=new T.PerspectiveCamera(56,16/9,.04,960)
  anchors=new Map<string,T.Object3D>()
  bounds:T.Box3[]=[]
  pos=new V()
  mode:Mode='title'
  focus:HotspotId|null=null
  near=false
  enabled=true
  zone:Zone='boardroom'
  active:HotspotId[]=[]
  nerves=0
  suspicion=0
  distance=6
  clock=0
  heart=0
  pulse=0
  floor=12
  private yaw=0
  private pitch=0
  private field=55
  private walk=0
  private hasLooked=false
  private bob=0
  private steer=new T.Vector2()
  private joystick=new T.Vector2()
  private keys=new Set<string>()
  private cancelInput=()=>{}
  private target:Look|HotspotId|null=null
  private tracking=.65
  private lean=new V()
  private aim=new T.Quaternion()
  private ride=0
  private pulling=0
  private sliding=false
  private board=0
  private lift=0
  private tweens=new Map<string,{advance:(t:number)=>boolean, resolve:()=>void}>()
  private events=new Map<keyof EventMap,Set<(v:any)=>void>>()
  on<K extends keyof EventMap>(name:K,cb:(v:EventMap[K])=>void) {
    if(!this.events.has(name)) this.events.set(name,new Set())
    const handlers=this.events.get(name)!
    handlers.add(cb); return ()=>{handlers.delete(cb)}
  }
  private emit<K extends keyof EventMap>(event:K,value:EventMap[K]){
    this.events.get(event)?.forEach(f=>f(value))
  }
  private use(){
    if(this.enabled && this.mode==='walk'){
      if(this.near)this.emit('seat:use',undefined)
      else if(this.focus)this.emit('hotspot:use',this.focus)
    }
  }
  input(canvas:HTMLCanvasElement){
    canvas.style.touchAction='none'
    const keys=this.keys
    window.addEventListener('keydown',e=>{
      if(!this.enabled||this.mode!=='walk'||e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return
      if(!e.repeat&&(e.code==='KeyE'||e.code==='Enter'))this.use()
      keys.add(e.code)
    })
    window.addEventListener('keyup',e=>keys.delete(e.code))
    let drag=-1,stick=-1,travel=0
    const origin=new T.Vector2(), last=new T.Vector2()
    const pad=document.createElement('div'), nub=document.createElement('div')
    pad.style.cssText='display:none;pointer-events:none;position:fixed;border:2px solid #efe6d27a;border-radius:50%;width:88px;height:88px'
    nub.style.cssText='margin:27px;width:34px;height:34px;background:#efe6d298;border-radius:50%'
    pad.append(nub); document.body.append(pad)
    const reset=()=>{drag=stick=-1; keys.clear();this.joystick.set(0,0);pad.style.display='none'}
    this.cancelInput=reset
    window.addEventListener('blur',reset)
    canvas.addEventListener('pointerdown',e=>{
      if(!this.enabled||this.mode!=='walk'||e.button!==0)return
      if(document.pointerLockElement!==canvas&&e.isTrusted)canvas.setPointerCapture(e.pointerId)
      if(e.pointerType==='touch'&&e.clientX<innerWidth*.4){
        stick=e.pointerId;origin.set(e.clientX,e.clientY)
        Object.assign(pad.style,{display:'block',left:e.clientX-46+'px',top:e.clientY-46+'px'})
        nub.style.transform=''
      }else{drag=e.pointerId;travel=0;last.set(e.clientX,e.clientY)}
    })
    window.addEventListener('pointermove',e=>{
      if(!this.enabled)return
      if(this.mode==='seated') this.steer.set(1-2*e.clientX/innerWidth,1-2*e.clientY/innerHeight)
      if(this.mode!=='walk')return
      if(stick===e.pointerId){
        const j=this.joystick.set(e.clientX,e.clientY).sub(origin).divideScalar(44).clampLength(0,1)
        nub.style.transform='translate('+44*j.x+'px,'+44*j.y+'px)'
      }else if(drag===e.pointerId||document.pointerLockElement===canvas){
        const locked=document.pointerLockElement===canvas
        const x=locked?e.movementX:e.clientX-last.x,y=locked?e.movementY:e.clientY-last.y
        const speed=e.pointerType==='touch'?.005:.003
        this.hasLooked=true;this.yaw-=x*speed;this.pitch=clamp(this.pitch-y*speed,-1.26,1.22)
        travel+=Math.abs(x)+Math.abs(y);last.set(e.clientX,e.clientY)
      }
    })
    window.addEventListener('pointerup',e=>{
      if(e.pointerId===drag){drag=-1;if(travel<6)this.use()}
      if(e.pointerId===stick){stick=-1;this.joystick.set(0,0);pad.style.display='none'}
    })
    canvas.addEventListener('pointercancel',reset)
    canvas.addEventListener('dblclick',()=>{if(this.mode==='walk'&&this.enabled)canvas.requestPointerLock?.()?.catch(()=>{})})
  }
  enable(value:boolean){
    this.enabled=value
    if(!value){
      this.cancelInput()
      if(document.pointerLockElement)document.exitPointerLock()
    }
  }
  setMode(mode:Mode){
    this.mode=mode;this.target=null;this.steer.set(0,0);this.cancelInput()
    if(mode==='walk'&&this.zone==='lift')this.pitch=-.04
    if(mode==='title'){this.nerves=0;this.suspicion=0;this.teleport('title')}
    if(mode==='seated')this.teleport('player.seat')
  }
  look(target:Look|HotspotId|null,seconds=.6){
    this.target=target;this.tracking=Math.max(.01,seconds)
  }
  point(name:string){
    return this.anchors.get(name)?.getWorldPosition(new V()) ?? new V()
  }
  private pose(name:string){
    name=name.replace(/^cam\./,'')
    const a=this.anchors.get('cam.'+name)??this.anchors.get(name)
    let pos=a?.getWorldPosition(new V())??new V(0,1.6,2)
    let yaw=0,pitch=-.057,field=58
    if(name==='title'){yaw=.04;pitch=.025;field=49}
    else if(name==='player.seat'){pitch=-.024;field=56}
    else if(name==='spawn.lift'){pos.y=a?.userData.eye??1.6;pitch=.166;field=68}
    if((a as T.Camera)?.isCamera || a?.userData.camera){
      const euler=new T.Euler().setFromQuaternion(a!.getWorldQuaternion(new T.Quaternion()),'YXZ')
      yaw=euler.y;pitch=euler.x;field=(a as T.PerspectiveCamera).fov||a!.userData.fov||field
    }
    if(name in seats || name==='slide'){
      pos=this.point('player.seat')
      const v=(name==='slide'?this.point('light.screen'):this.point('seat.'+name).setY(1.27)).sub(pos)
      yaw=Math.atan2(-v.x,-v.z);pitch=Math.asin(v.y/v.length());field=40
    }
    if(name in spots&&!a?.userData.camera){
      const p=this.point('hotspot.'+name), d=new V(0,0,1).applyQuaternion(this.anchors.get('hotspot.'+name)!.getWorldQuaternion(new T.Quaternion()))
      if(p.x>7.15)d.set(-1,0,0)
      if(name==='watercooler'&&p.z>10)d.set(0,0,-1)
      if(name==='bin')d.set(-.8,0,.6)
      pos=p.clone().addScaledVector(d,1.6); pos.y=1.6; yaw=Math.atan2(d.x,d.z);pitch=Math.atan2(p.y-1.6,1.6)
    }
    return {pos,yaw,pitch,field}
  }
  teleport(name:string){
    this.cancel('camera');this.sliding=false
    const p=this.pose(name)
    this.pos.copy(p.pos);this.yaw=p.yaw;this.pitch=p.pitch;this.field=p.field;this.hasLooked=false
    this.lean.set(0,0,0);this.target=null;this.bob=0
    this.aim.setFromEuler(new T.Euler(this.pitch,this.yaw,0,'YXZ'))
    this.distance=({lift:1.46,'spawn.lift':1.26,harlow:1.28,printer:1.82,table:2.9,seat:3.4,right:2.68} as Record<string,number>)[name]??(name in spots?1.6:5)
    this.camera.position.copy(this.pos);this.camera.quaternion.copy(this.aim)
    this.camera.fov=this.field;this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld()
    this.updateZone()
  }
  private cancel(id:string){this.tweens.get(id)?.resolve();this.tweens.delete(id)}
  tween(id:string,duration:number,fn:(f:number)=>void){
    this.cancel(id)
    if(duration<=0){fn(1);return Promise.resolve()}
    const start=this.clock
    return new Promise<void>(resolve=>{
      this.tweens.set(id,{resolve,advance:t=>{const f=clamp((t-start)/duration,0,1);fn(f);return f===1}})
    })
  }
  glide(name:string,seconds:number){
    this.sliding=true;this.target=null
    const p=this.pose(name), start=this.pos.clone(), yaw=this.yaw,pitch=this.pitch, field=this.field
    const turn=Math.atan2(Math.sin(p.yaw-yaw),Math.cos(p.yaw-yaw))
    return this.tween('camera',seconds,t=>{
      const u=smooth(t)
      this.pos.lerpVectors(start,p.pos,u)
      if(name==='player.seat'&&start.z>1){
        this.pos.x=start.x*(1-smooth(Math.min(1,t*2)))
        this.pos.z=lerp(start.z,p.pos.z,smooth(Math.max(0,(t-.24)/.76)))
      }
      this.yaw=yaw+turn*smooth(Math.min(1,t*1.6));this.pitch=lerp(pitch,p.pitch,u)
      this.field=lerp(field,p.field,u);if(t===1)this.sliding=false
    })
  }
  doors(lift:boolean,open:boolean,seconds=.88){
    const start=lift?this.lift:this.board
    return this.tween(lift?'lift':'board',start===Number(open)?0:seconds,t=>{
      const amount=lerp(start,Number(open),smooth(t))
      if(lift)this.lift=amount;else this.board=amount
      for(const s of [-1,1]){
        const door=this.anchors.get((lift?'lift.door.':'door.')+(s<0?'L':'R'))
        if(!door)continue
        door.userData.atRest??=door.position.clone()
        if(!lift && Math.abs(door.userData.atRest.x)>.8){
          door.rotation.y=-s*amount*1.59
          continue
        }
        const offset=new V(s*amount*(lift?.66:.91),0,0)
        if(door.parent) offset.applyQuaternion(door.parent.getWorldQuaternion(new T.Quaternion()).invert()).divide(door.parent.getWorldScale(new V()))
        door.position.copy(door.userData.atRest).add(offset)
      }
    })
  }
  rideLift(from:number,to:number,seconds=4){
    this.doors(true,false,0)
    this.floor=from
    return this.tween('ride',seconds,t=>{
      this.floor=Math.round(lerp(from,to,smooth(t)))
      this.ride=Math.sin(t*Math.PI)*(.018*Math.sin(t*43)+.077*Math.cos(2*t*Math.PI))
    })
  }
  async drag(){
    this.mode='cinematic';this.look(null);this.enable(false)
    this.doors(true,true);this.doors(false,true,.52)
    const p=this.pos.clone()
    await this.tween('camera',3.85,t=>{
      const k=smooth(t)
      this.pos.set(p.x*(1-k)+.075*Math.sin(21*t)*Math.sin(Math.PI*t),lerp(p.y,1.57,smooth(Math.min(1,3*t))),lerp(p.z,18.46,k))
      this.pitch=-.02-.09*Math.sin(t*Math.PI);this.yaw=.04*Math.sin(18*t)*Math.sin(Math.PI*t)
      this.pulling=Math.sin(Math.PI*t); this.field=56+this.pulling*14
    })
    await this.doors(true,false,.69)
  }
  private move(dt:number){
    const k=(key:string)=>Number(this.keys.has(key))
    this.yaw+=dt*1.93*(k('ArrowLeft')-k('ArrowRight'))
    const m=new T.Vector2(k('KeyD')-k('KeyA'),k('KeyS')+k('ArrowDown')-k('KeyW')-k('ArrowUp')).add(this.joystick).clampLength(0,1)
    if(!m.lengthSq())return
    if(!this.hasLooked&&this.zone==='lift')this.pitch=damp(this.pitch,-.04,6,dt)
    m.rotateAround(new T.Vector2(),-this.yaw).multiplyScalar(dt*2.78)
    const prev=this.pos.clone()
    const pass=(x:number,z:number)=>{
      if(x<-7.74||x>7.74||z>18.75||z< -8.75||z<0&&Math.abs(x)>4.24||z>11&&Math.abs(x)>4.75||z>17&&Math.abs(x)>.84)return false
      if(Math.abs(z-17)<.27&&Math.abs(x)+.217>.65*this.lift || Math.abs(z)<.26&&Math.abs(x)+.22>.9*this.board)return false
      for(const {min,max} of this.bounds) {
        if(x>min.x-.21&&x<max.x+.21&&z>min.z-.21&&z<max.z+.21)return false
      }
      return true
    }
    if(pass(this.pos.x+m.x,this.pos.z))this.pos.x+=m.x
    if(pass(this.pos.x,this.pos.z+m.y))this.pos.z+=m.y
    const dist=this.pos.distanceTo(prev), steps=Math.floor(this.walk/.78)
    this.walk+=dist
    if(dist>.0001)this.bob=1
    if(Math.floor(this.walk/.78)>steps)this.emit('step',this.zone==='lift'?'wood':this.zone==='lobby'?'stone':'carpet')
  }
  private updateZone(){
    const z=this.pos.z,zone=z>=17?'lift':z>=11?'lobby':z>=0?'office':'boardroom'
    if(this.zone!==zone){this.zone=zone;this.emit('zone',zone)}
  }
  private scan(){
    let focus:HotspotId|null=null, rating=0
    const walking=this.mode==='walk'
    const near=walking&&Math.abs(this.pos.x)<1.53&&this.pos.z<2.24&&this.pos.z>-2.15
    if(this.near!==near){this.near=near;this.emit('seat:near',near)}
    if(walking&&this.enabled&&!near){
      const dir=this.camera.getWorldDirection(new V())
      for(const id of this.active){
        const delta=this.point('hotspot.'+id).sub(this.pos), dist=delta.length()
        if(dist>2.95)continue
        const facing=delta.normalize().dot(dir), score=facing-dist*.039
        if(facing>Math.min(.939,.64+.13*dist)&&score>rating){rating=score;focus=id}
      }
    }
    if(this.focus!==focus){this.focus=focus;this.emit('hotspot:focus',focus)}
  }
  update(dt:number,t:number){
    this.clock=t
    for(const [id,v] of this.tweens) if(v.advance(t)){this.tweens.delete(id);v.resolve()}
    this.bob*=Math.exp(-dt*10)
    if(this.mode==='walk'&&this.enabled&&!this.sliding){
      const n=Math.ceil(dt/.05)
      for(let i=0;i<n;i++)this.move(dt/n)
    }
    this.updateZone()
    const seated=this.mode==='seated',title=this.mode==='title',n=this.nerves
    this.heart=(this.heart+dt*(1.03+1.48*n))%1
    this.pulse=Math.exp(-this.heart*17)+.46*Math.exp(-Math.abs(this.heart-.19)*32)
    let yaw=this.yaw,pitch=this.pitch,field=this.field,dist=seated||title?5:this.zone==='lift'?1.5+5*this.lift:5.5
    const offset=new V(),target=this.target
    if(this.focus)dist=this.point('hotspot.'+this.focus).distanceTo(this.pos)
    if(target){
      const spot=target in spots
      const p=spot?this.point('hotspot.'+target):target in seats?this.point('seat.'+target).setY(1.29):
        target==='slide'?this.point('light.screen'):target==='notes'?new V(-.12,.77,-2.54):target==='window'?new V(1.92,2,-12):new V(0,1.27,-7)
      const dir=p.sub(this.pos);dist=dir.length()
      if(spot){offset.copy(dir).normalize().multiplyScalar(clamp(dist-.71,0,.52));dist-=offset.length()}
      yaw=Math.atan2(-dir.x,-dir.z);pitch=Math.atan2(dir.y,Math.hypot(dir.x,dir.z))
      field=spot?44:target==='slide'?34:target==='notes'?54:45-3*this.suspicion
    }
    if(seated&&this.enabled){yaw+=this.steer.x*.19;pitch+=this.steer.y*.112}
    if(title){offset.set(.105*Math.sin(t*.17),.031*Math.sin(t*.25),.09*Math.sin(t*.28));yaw+=offset.x*.13}
    const ease=1-Math.exp(-dt*(this.sliding?25:!target&&!seated?35:5/this.tracking))
    this.lean.lerp(offset,ease)
    this.distance=lerp(this.distance,dist,ease)
    this.aim.slerp(new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,0,'YXZ')),ease)
    const cam=this.camera
    cam.position.copy(this.pos).add(this.lean)
    cam.position.y+=this.ride+this.bob*.024*Math.sin(this.walk*8.055)+n*.014*Math.sin(t*3)
    cam.quaternion.copy(this.aim)
    cam.rotateZ(this.bob*.006*Math.sin(this.walk*4)+n*.012*Math.sin(2.8*t)+this.pulling*.08*Math.sin(16*t))
    cam.rotateY(n*.01*Math.cos(2*t))
    cam.fov=damp(cam.fov,field-n*(3+1.5*this.pulse+Math.sin(3*t)),7,dt)
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
    this.scan()
  }
}
