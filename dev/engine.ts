import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import {createEngine} from '../src/engine'
import {spots} from '../src/engine/greybox'
import type {HotspotId} from '../src/contracts'
const engine=createEngine(), params=new URLSearchParams(location.search)
const shot=params.get('shot'), status=document.querySelector('output')!
Object.assign(window,{engine})
await engine.init(document.querySelector('canvas')!,(_,s)=>status.value=s)
status.value=''
engine.setMode(shot?'cinematic':'walk')
engine.teleport(shot||'spawn.lift')
engine.setHotspots(Object.keys(spots) as HotspotId[])
engine.on('seat:near',n=>{status.value=n?'E   ·   Sit down':''})
engine.on('hotspot:focus',id=>{status.value=id?'E   ·   '+id:''})
engine.on('hotspot:use',id=>{engine.lookAt(id);engine.setInputEnabled(false);status.value='Escape   ·   Back'})
engine.on('seat:use',async()=>{
  engine.setMode('cinematic')
  await engine.openBoardroom(true); await engine.glideTo('player.seat',2.1); engine.setMode('seated');engine.openBoardroom(false)
})
window.addEventListener('keydown',e=>{
  if(e.key==='Escape'){engine.lookAt(null);engine.setInputEnabled(true);status.value=''}
  if(e.key==='1')engine.setMode('title')
  if(e.key==='2'){engine.setMode('walk');engine.teleport('office')}
  if(e.key==='3')engine.setMode('seated')
  if(e.key==='4')engine.dragOut()
  if(e.key==='5')engine.lightning()
  if(e.key==='6')engine.powerCut(true)
  if(e.key==='7')engine.powerCut(false)
})
engine.start()
if(!shot&&!params.has('fixed'))engine.lift.open()

if(params.has('standins')){
  const T=await import('three')
  for(const name of ['marjorie','anika','dale','colin']){
    const group=new T.Group()
    for(const [y,r,h,color] of [[.86,.29,.39,0x465462],[1.36,.19,.241,0xe1a276]]){
      const m=new T.Mesh(new T.SphereGeometry(r,24,15),new T.MeshStandardMaterial({color}))
      m.position.y=y-.485;m.scale.y=h/r;group.add(m)
    }
    engine.addPuppet(group,'seat.'+name)
  }
  if(shot)(window as any).__step(0)
}

// Load the public cast factory when available. Raw rigs are useful for lighting
// checks on branches where only the binary models have landed.
if(params.has('cast')){
  const loaders=import.meta.glob<{createCast:()=>import('../src/contracts').Cast}>('../src/cast/index.ts')
  const factory=Object.values(loaders)[0]
  if(factory){
    const cast=(await factory()).createCast()
    await cast.load(engine)
    engine.onFrame((dt,t)=>cast.update(dt,t))
    Object.assign(window,{cast})
  }else{
    const {GLTFLoader}=await import('three/examples/jsm/loaders/GLTFLoader.js')
    await Promise.all(['marjorie','anika','dale','colin'].map(async id=>{
      const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/cast/'+id+'.glb')
      scene.traverse(o=>{if('material' in o&&(o.material as {name:string}).name==='lens')o.visible=false})
      engine.addPuppet(scene,'seat.'+id)
    }))
  }
  if(shot)(window as any).__step(0)
}
