import {profiler,type Profile} from './profile'
import {Lens} from './lens'
import {Stage} from './stage'
import {Reflection} from './reflection'
import {City} from './city'
import * as T from 'three'
import type {Engine} from '../contracts'
import {Director} from './director'
import {Room} from './room'

export function createEngine():Engine {
  const d=new Director(), room=new Room(d), {camera}=d, {scene}=room
  const reflection=new Reflection(room), lens=new Lens()
  const params=new URLSearchParams(location.search)
  let gpu:Profile
  let renderer:T.WebGLRenderer, started=false, fixed=params.has('fixed')||params.has('shot'),last=0
  const callbacks=new Set<(dt:number,t:number)=>void>()
  let quality=2,city:City,stage:Stage,shadowPose=-1
  let automatic=true, sampleTime=0, frames=0, fastSeconds=0, settle=2
  // Measure several seconds at a time, and wait longer before increasing cost.
  function adapt(dt:number){
    if(!automatic||fixed||document.hidden||dt<=0)return
    if(settle>0){settle-=dt;return}
    sampleTime+=dt;frames++
    if(sampleTime<2)return
    const fps=frames/sampleTime
    fastSeconds=fps>57?fastSeconds+sampleTime:0
    const next=quality+(fps<51&&quality>0?-1:fastSeconds>14&&quality<2?1:0)
    if(next!==quality){
      quality=next;settle=3;fastSeconds=0;resize()
    }
    sampleTime=frames=0
  }
  function resize(){
    const canvas=renderer.domElement, w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight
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
    callbacks.forEach(f=>f(dt,d.clock))
    stage.update()
    gpu?.begin()
    city.render(renderer)
    gpu?.next()
    // Puppets move at twelve poses per second. Reuse the same shadow for
    // both views and between poses.
    const pose=Math.floor(d.clock*12+.0001)
    renderer.shadowMap.needsUpdate=pose!==shadowPose||dt===0
    shadowPose=pose
    reflection.render(renderer)
    gpu?.next()
    lens.render(renderer,room,gpu)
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
      renderer.shadowMap.enabled=true
      renderer.shadowMap.autoUpdate=false
      renderer.shadowMap.type=T.PCFShadowMap
      renderer.toneMapping=T.ACESFilmicToneMapping
      engine.setQuality('auto');window.addEventListener('resize',resize)
      await room.load(progress)
      city=new City(room);stage=new Stage(room);resize()
      renderer.shadowMap.needsUpdate=true
      d.teleport('player.seat');room.update();city.render(renderer);stage.capture(renderer)
      if(params.has('gpu'))gpu=profiler(renderer)
      d.input(canvas);d.teleport(params.get('shot')||'title')
      Object.assign(window,{__step:step})
      progress(1,'Ready')
    },
    now:()=>d.clock,
    onFrame(fn){callbacks.add(fn);return ()=>{callbacks.delete(fn)}},
    start(){
      if(started)return
      started=true;frame(0);if(!fixed)requestAnimationFrame(tick)
    },
    setFloor:(floor,theme,seconds=1)=>room.floor(floor,theme,seconds),
    setMode:mode=>d.setMode(mode),
    setInputEnabled:on=>d.enable(on),
    teleport:spot=>d.teleport(spot),
    glideTo:(spot,seconds)=>d.glide(spot,seconds),
    lookAt:(id,seconds)=>d.look(id,seconds),
    zone:()=>d.zone,
    setSlide:c=>room.setSlide(c),
    setPaper:(id,c)=>room.paper(id,c),
    setHotspots:ids=>{d.active=ids},
    anchor:name=>d.anchors.get(name)??null,
    addPuppet:(o,seat)=>stage.add(o,seat),
    setNerves:v=>{d.nerves=T.MathUtils.clamp(v,0,1)},
    setSuspicion:v=>{d.suspicion=T.MathUtils.clamp(v,0,1)},
    powerCut:on=>room.power(on),lightning:()=>room.flash(),
    lift:{open:()=>d.doors(true,true),close:()=>d.doors(true,false),ride:(from,to,seconds)=>d.rideLift(from,to,seconds)},
    openBoardroom:open=>d.doors(false,open),
    dragOut:()=>d.drag(),
    on:d.on.bind(d),
    setQuality(q){
      const forced=({low:0,medium:1,high:2} as Record<string,number>)[params.get('q')||q]
      automatic=forced===undefined
      quality=forced??(innerWidth<760?1:2)
      settle=2;fastSeconds=sampleTime=frames=0
      if(renderer)resize()
    }
  }
  return engine
}
