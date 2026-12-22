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
  panic=0
  focusPlane=5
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
  private answers=document.getElementsByClassName('answering')
  private answering=false
  private shotStart=-10
  private shotDuration=1.5
  private shotRotation=new T.Quaternion()
  private shotOffset=new V()
  private shotFocus=5
  private shotField=56
  private baseField=56
  private face=new V()
  heads=new Map<string,T.Object3D>()
  private lean=new V()
  private aim=new T.Quaternion()
  private ride=0
  private roll=0
  private dragging=false
  private sliding=false
  private board=0
  private lift=0
  get animating(){return this.tweens.size>0}
  get liftOpening(){return this.lift}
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
    this.mode=mode;this.roll=0;this.dragging=false;this.target=null;this.steer.set(0,0);this.cancelInput()
    if(mode==='walk'&&this.zone==='lift')this.pitch=-.04
    if(mode==='title'){this.nerves=0;this.suspicion=0;this.teleport('title')}
    if(mode==='seated')this.teleport('player.seat')
  }
  private changeShot(seconds:number){
    this.shotStart=this.clock
    this.shotDuration=seconds
    this.shotRotation.copy(this.aim);this.shotOffset.copy(this.lean)
    this.shotFocus=this.distance;this.shotField=this.baseField
  }
  look(target:Look|HotspotId|null,seconds=.6){
    // A queued dialogue cue must not swivel the camera during the exit.
    if(this.dragging)return
    if(this.mode==='seated'){
      this.changeShot(target&&target in seats?1.5:Math.max(.1,seconds))
      if(target&&target in seats){
        const head=this.heads.get(target)
        this.face.copy(head?head.getWorldPosition(new V()).add(new V(0,.073,0)):this.point('seat.'+target).setY(1.28))
      }
    }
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
    if(name==='title'){
      // A portrait display puts its controls below the table.
      const portrait=this.camera.aspect<1
      if(portrait)pos.set(-.34,1.16,-.52)
      else pos.set(-1.64,1.1,-.66)
      yaw=portrait?-.151:-.157
      pitch=portrait?-.064:-.028
      field=2*Math.atan((portrait?.421:.844)/this.camera.aspect)*180/Math.PI
      return {pos,yaw,pitch,field}
    }
    if(name==='player.seat'){pitch=-.024;field=56}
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
    this.cancel('camera');this.sliding=false;this.roll=0;this.dragging=false
    const p=this.pose(name)
    this.pos.copy(p.pos);this.yaw=p.yaw;this.pitch=p.pitch;this.field=p.field;this.hasLooked=false
    this.lean.set(0,0,0);this.target=null;this.bob=0
    this.aim.setFromEuler(new T.Euler(this.pitch,this.yaw,0,'YXZ'))
    this.distance=({lift:1.46,'spawn.lift':1.26,harlow:1.28,printer:1.82,table:2.9,seat:3.4,right:2.68} as Record<string,number>)[name]??(name in spots?1.6:5)
    this.camera.position.copy(this.pos);this.camera.quaternion.copy(this.aim)
    this.shotStart=-10;this.answering=false;this.baseField=this.field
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
    this.sliding=true;this.target=null;this.dragging=false;this.roll=0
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
      this.placeDoors(lift,lerp(start,Number(open),smooth(t)))
    })
  }
  private placeDoors(lift:boolean,amount:number){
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
  }
  rideLift(from:number,to:number,seconds=4){
    this.doors(true,false,0)
    this.floor=from
    return this.tween('ride',seconds,t=>{
      this.floor=Math.round(lerp(from,to,smooth(t)))
      this.ride=Math.sin(t*Math.PI)*(.018*Math.sin(t*43)+.077*Math.cos(2*t*Math.PI))
    })
  }
  drag(){
    this.mode='cinematic';this.target=null;this.enable(false)
    this.doors(false,true,.45);this.cancel('lift')
    const start=this.camera.position.clone(), angle=new T.Euler().setFromQuaternion(this.camera.quaternion,'YXZ')
    const field=this.baseField, initialLift=this.lift
    this.lean.set(0,0,0);this.dragging=true
    // One clock for camera and doors, including capture frames that skip the stop.
    return this.tween('camera',4.52,f=>{
      const s=f*4.52
      const ramp=(a:number,b:number)=>smooth(clamp((s-a)/(b-a),0,1))
      const bump=(at:number,width:number)=>Math.exp(-(((s-at)/width)**2))
      const jerk=ramp(0,.31), turn=ramp(0,.54), stop=ramp(3.31,3.93)
      const trip=bump(.91,.102), recoil=bump(1.12,.16), brake=bump(3.68,.14)
      const travel=ramp(.18,3.82)
      const sway=Math.sin(9*s)*.043*turn*(1-stop)
      this.pos.set(start.x*(1-turn)+sway-.12*trip+.077*recoil+.062*brake,
        lerp(start.y,1.50,jerk)+.115*bump(.23,.105)-.27*trip+.078*recoil+sway*.51-.14*brake+.055*stop,
        lerp(start.z+.61*jerk,18.44,travel)+.164*brake)
      this.yaw=angle.y*(1-turn)-sway*.37+.036*trip
      this.pitch=lerp(angle.x,-.022,turn)+.056*bump(.27,.13)-.08*trip+.032*recoil-.069*brake+.185*ramp(3.74,4.44)
      this.roll=-.061*bump(.27,.17)+.106*trip-.047*recoil+sway*.42+.065*brake
      this.field=lerp(field,48,turn)+10*bump(.8,.28)-6*ramp(1.18,2.85)+22*ramp(3.22,4)
      this.distance=lerp(Math.min(24,5.9+this.pos.z),1.47,ramp(3.72,4.29))
      this.placeDoors(true,lerp(initialLift,1,ramp(0,1))*(1-ramp(3.78,4.52)))
      if(f===1){this.dragging=false;this.roll=0}
    })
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
    this.heart=(this.heart+dt*(68+82*n)/60)%1
    this.panic=smooth(clamp((n-.36)/.61,0,1))
    this.pulse=Math.exp(-this.heart*17)+.46*Math.exp(-Math.abs(this.heart-.19)*32)
    let yaw=this.yaw,pitch=this.pitch,field=this.field,dist=seated||title?5:this.zone==='lift'?1.5+5*this.lift:5.5
    // The game calls lookAt for dialogue, but the Engine contract has no
    // answer-start notification. Observe the live answer session's class.
    const answering=seated&&this.answers.length>0
    if(answering!==this.answering){
      if(answering){this.changeShot(1.36);this.target=null}
      this.answering=answering
    }
    const offset=new V(),target=this.target
    if(this.focus)dist=this.point('hotspot.'+this.focus).distanceTo(this.pos)
    if(target){
      const spot=target in spots
      const p=spot?this.point('hotspot.'+target):target in seats?(seated?this.face.clone():this.point('seat.'+target).setY(1.29)):
        target==='slide'?this.point('light.screen'):target==='notes'?new V(-.12,.77,-2.54):target==='window'?new V(1.92,2,-12):new V(0,1.27,-7)
      const dir=p.sub(this.pos);dist=dir.length()
      if(spot){offset.copy(dir).normalize().multiplyScalar(clamp(dist-.71,0,.52));dist-=offset.length()}
      yaw=Math.atan2(-dir.x,-dir.z);pitch=Math.atan2(dir.y,Math.hypot(dir.x,dir.z))
      field=spot?44:target==='slide'?34:target==='notes'?54:45-3*this.suspicion
    }
    if(seated&&target&&target in seats){
      field=target==='colin'?34:target==='marjorie'?30:32
      // Leave space toward the rest of the board and put the eye line at 34%.
      const narrow=clamp(this.camera.aspect/1.4,.28,1)
      yaw-=clamp(yaw*.39,-.162,.118)*narrow
      pitch-=Math.atan(.31*Math.tan(field*Math.PI/360))
      offset.set(0,.009,-.08)
    }else if(answering){
      // The desk UI starts at 74%. Keep the group near 38%, including
      // the near chair at frame right.
      field=clamp(2*Math.atan((this.camera.aspect<1?.56:.7)/this.camera.aspect)*180/Math.PI,42,108)
      yaw=this.camera.aspect<1?-.111:.022;pitch=-.092;dist=3.78
      offset.set(-.03,.024,.113)
    }
    if(seated&&this.enabled){yaw+=this.steer.x*.055;pitch+=this.steer.y*.033}
    if(title){offset.set(.063*Math.sin(t*.17),.022*Math.sin(t*.25),.05*Math.sin(t*.28));yaw+=offset.x*.175}
    const ease=1-Math.exp(-dt*(this.sliding?25:!target&&!seated?35:5/this.tracking))
    const goal=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,0,'YXZ'))
    const u=clamp((t-this.shotStart)/this.shotDuration,0,1)
    if(this.dragging){
      this.aim.copy(goal);this.baseField=field
    }else if(seated&&u<1){
      const k=u*u*u*(u*(u*6-15)+10)
      this.lean.lerpVectors(this.shotOffset,offset,k)
      this.distance=lerp(this.shotFocus,dist,k)
      this.aim.slerpQuaternions(this.shotRotation,goal,k)
      this.baseField=lerp(this.shotField,field,k)
    }else{
      this.lean.lerp(offset,ease)
      this.distance=lerp(this.distance,dist,ease)
      this.aim.slerp(goal,ease)
      this.baseField=damp(this.baseField,field,7,dt)
    }
    const cam=this.camera
    cam.position.copy(this.pos).add(this.lean)
    cam.position.y+=this.ride+this.bob*.024*Math.sin(this.walk*8.055)+n*.014*Math.sin(t*3)
    cam.quaternion.copy(this.aim)
    cam.rotateZ(this.bob*.006*Math.sin(this.walk*4)+n*.012*Math.sin(2.8*t)+this.roll)
    cam.rotateY(n*.01*Math.cos(2*t))
    // Dolly toward the subject while widening just enough to preserve head size.
    const dolly=seated?this.panic*(.385+.14*Math.sin(t*1.74)+.024*this.pulse):0
    cam.translateZ(-dolly)
    this.focusPlane=Math.max(.3,this.distance-dolly)
    const angularSize=Math.tan(this.baseField*Math.PI/360)*this.distance/this.focusPlane
    cam.fov=Math.atan(angularSize)*360/Math.PI-n*(.52+.67*this.pulse+.21*Math.sin(3*t))
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
    this.scan()
  }
}
