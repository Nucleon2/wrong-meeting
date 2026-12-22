import * as T from 'three'
import type {Room} from './room'

/** Compile for the linear HDR target used by the room and mirror. Compiling
 * against the display instead produces a different tone mapping program. */
export class Preload {
  private target=new T.WebGLRenderTarget(32,18,{type:T.HalfFloatType})
  private camera=new T.PerspectiveCamera()
  private seen=new Set<T.Texture>()
  constructor(private renderer:T.WebGLRenderer,private room:Room){
    this.camera.layers.enableAll()
    this.camera.position.set(0,1.42,-1)
    this.camera.updateMatrixWorld()
  }
  private upload(t:unknown){
    if(!(t instanceof T.Texture)||t.isRenderTargetTexture||this.seen.has(t)||!t.image)return
    this.renderer.initTexture(t);this.seen.add(t)
  }
  private materials(root:T.Object3D){
    root.traverse(o=>{
      const mat=(o as T.Mesh).material
      if(!mat)return
      for(const m of Array.isArray(mat)?mat:[mat]){
        for(const value of Object.values(m))this.upload(value)
        if(m instanceof T.ShaderMaterial)for(const entry of Object.values(m.uniforms))this.upload(entry.value)
      }
    })
  }
  async rooms(){
    const {renderer:r,room}=this
    r.setRenderTarget(this.target)
    const ready=r.extensions.has('KHR_parallel_shader_compile')?r.compileAsync(room.scene,this.camera):r.compile(room.scene,this.camera)
    r.setRenderTarget(null)
    this.materials(room.scene)
    for(const map of room.baked)this.upload(map)
    // A lost context would leave this waiting for good. Late shaders only cost a hitch.
    await Promise.race([ready,new Promise(done=>setTimeout(done,9000))])
  }
  actor(o:T.Object3D){
    this.materials(o)
    const r=this.renderer
    r.setRenderTarget(this.target)
    // Issue the links while the other characters are still downloading.
    r.compile(o,this.camera,this.room.scene)
    r.setRenderTarget(null)
  }
  finish(){
    // start() is synchronous and runs behind the loader after cast.load.
    // A tiny draw also initializes skinning, depth variants, VAOs and night desks.
    const {renderer:r,room:{scene}}=this
    const culled:T.Object3D[]=[]
    scene.traverseVisible(o=>{
      if(o.frustumCulled){culled.push(o);o.frustumCulled=false}
    })
    r.shadowMap.needsUpdate=true
    r.setRenderTarget(this.target)
    try{r.render(scene,this.camera)}
    finally{
      r.setRenderTarget(null)
      for(const o of culled)o.frustumCulled=true
      this.target.dispose();this.seen.clear()
    }
  }
}
