import {Preload} from './preload'
import {Detail,visibleRooms} from './visibility'
import {profiler,type Profile} from './profile'
import {Lens} from './lens'
import {Stage} from './stage'
import {Reflection} from './reflection'
import {City} from './city'
import * as T from 'three'
import type {Engine} from '../contracts'
import {Director} from './director'
import {Room} from './room'
import {Glints} from './glint'

export function createEngine():Engine {
  const d=new Director(), room=new Room(d), {camera}=d, {scene}=room
  const detail=new Detail()
  const reflection=new Reflection(room), lens=new Lens()
  const params=new URLSearchParams(location.search)
  let gpu:Profile,preload:Preload
  let renderer:T.WebGLRenderer, started=false, fixed=params.has('fixed')||params.has('shot'),last=0
  const callbacks=new Set<(dt:number,t:number)=>void>()
  const glints=new Glints()
  let quality=2,city:City,stage:Stage,shadowPose=-1
  let automatic=true, sampleTime=0, frames=0, settle=.38, calibration=0
  // A single direction per session avoids alternating resolutions near a threshold.
  function adapt(dt:number){
    if(!automatic||fixed||document.hidden||dt<=0||!quality||calibration>=2.8)return
    calibration+=dt
    if(settle>0){settle-=dt;return}
    sampleTime+=dt;frames++
    if(sampleTime<.86)return
    const fps=frames/sampleTime
    if(fps<49){
      quality=fps<32?0:quality-1
      settle=.17;resize()
    }
    sampleTime=frames=0
  }
  function resize(){
    const canvas=renderer.domElement, w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight
    if(started&&d.mode==='title'&&camera.aspect!==w/h){camera.aspect=w/h;d.teleport('title')}
    camera.aspect=w/h;camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,1920/Math.max(w,h))*[.65,.82,1][quality])
    renderer.setSize(w,h,false)
    renderer.domElement.dataset.quality=['low','medium','high'][quality]
    lens.resize(renderer.domElement.width,renderer.domElement.height,quality)
    reflection.resize(renderer.domElement.width,renderer.domElement.height,quality)
    city?.resize(renderer.domElement.width,renderer.domElement.height,quality)
  }
  function frame(dt:number){
    d.update(dt,d.clock+dt);room.update()
    callbacks.forEach(f=>f(dt,d.clock));glints.update(d.clock,camera)
    stage.update()
    visibleRooms(d)
    const pose=Math.floor(d.clock*12+.0001)
    const reuse=lens.canReuse(room,pose)
    gpu?.begin()
    if(!reuse)city.render(renderer)
    gpu?.next()
    if(!reuse){
      detail.set(0,true)
      reflection.render(renderer)
      detail.set(quality,camera.position.z>3)
      if(camera.layers.isEnabled(7)){
        renderer.shadowMap.needsUpdate=pose!==shadowPose
        shadowPose=pose
      }
    }
    gpu?.next()
    lens.render(renderer,room,gpu,reuse,pose)
    gpu?.next(true)
    adapt(dt)
  }
  function tick(ms:number){
    if(fixed)return
    frame(last?Math.min(.08,(ms-last)*.001):0)
    last=ms;requestAnimationFrame(tick)
  }
  function step(ms:number){
    fixed=true
    if(!Number.isFinite(ms)||ms<0)return
    frame(ms*.001)
  }
  const engine:Engine={
    scene,camera,get renderer(){return renderer},
    async init(canvas,progress){
      progress(.02,'Switching on the lights')
      renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'})
      renderer.transmissionResolutionScale=.25
      renderer.shadowMap.enabled=true
      renderer.shadowMap.autoUpdate=false
      renderer.shadowMap.type=T.PCFShadowMap
      renderer.toneMapping=T.ACESFilmicToneMapping
      engine.setQuality('auto');window.addEventListener('resize',resize)
      await Promise.all([room.load(progress),detail.init()])
      room.scene.traverseVisible(o=>{if(o instanceof T.Mesh)detail.add(o)})
      room.scene.add(glints.group)
      city=new City(room);stage=new Stage(room,detail);resize()
      renderer.shadowMap.needsUpdate=true
      d.teleport('player.seat');room.update()
      progress(.82,'Warming the projector')
      preload=new Preload(renderer,room)
      await preload.rooms()
      city.render(renderer);stage.capture(renderer)
      if(params.has('gpu'))gpu=profiler(renderer)
      d.input(canvas);d.teleport(params.get('shot')||'title')
      Object.assign(window,{__step:step})
      progress(1,'Ready')
    },
    now:()=>d.clock,
    onFrame(fn){callbacks.add(fn);return ()=>{callbacks.delete(fn)}},
    start(){
      if(started)return
      preload.finish()
      started=true;frame(0);if(!fixed)requestAnimationFrame(tick)
    },
    setFloor:(floor,theme,seconds=1)=>room.floor(floor,theme,seconds),
    setMode:mode=>d.setMode(mode),
    setInputEnabled:on=>d.enable(on),
    teleport:spot=>d.teleport(spot),
    glideTo:(spot,seconds)=>d.glide(spot,seconds),
    lookAt:(id,seconds)=>d.look(id,seconds),
    zone:()=>d.zone,
    setSlide:c=>renderer.initTexture(room.setSlide(c)),
    setPaper:(id,c)=>{const texture=room.paper(id,c);if(texture)renderer.initTexture(texture)},
    setHotspots:(ids,bright=[])=>{d.active=ids;glints.set(bright.map(id=>d.point('hotspot.'+id).clone().add(new T.Vector3(0,id==='whiteboard'||id==='directory'?.82:.42,0))))},
    anchor:name=>d.anchors.get(name)??null,
    addPuppet:(o,seat)=>{shadowPose=-1;stage.add(o,seat);if(!started)preload.actor(o)},
    setNerves:v=>{d.nerves=T.MathUtils.clamp(v,0,1)},
    setSuspicion:v=>{d.suspicion=T.MathUtils.clamp(v,0,1)},
    powerCut:on=>room.power(on),lightning:()=>room.flash(),
    lift:{open:()=>d.doors(true,true),close:()=>d.doors(true,false),ride:(from,to,seconds)=>d.rideLift(from,to,seconds)},
    openBoardroom:open=>d.doors(false,open),
    dragOut:()=>d.drag(),
    on:d.on.bind(d),
    setQuality(q){
      const forced=({low:0,medium:1,high:2} as Record<string,number>)[params.get('q')||q]
      if(automatic&&forced===undefined&&city)return
      automatic=forced===undefined
      quality=forced??(innerWidth<760?1:2)
      settle=.38;calibration=sampleTime=frames=0
      if(renderer)resize()
    }
  }
  return engine
}
