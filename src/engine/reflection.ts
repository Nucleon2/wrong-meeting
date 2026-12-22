import {layers} from './visibility'
import * as T from 'three'
import type { Room } from './room'

/** One active plane per zone. Replace the near plane so the underside never shows. */
export class Reflection {
  private camera=new T.PerspectiveCamera()
  private buffer=new T.WebGLRenderTarget(768,432,{type:T.HalfFloatType,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true})
  private q=2
  private last=-1
  private mode=0
  constructor(private room:Room){}
  resize(w:number,h:number,q:number){
    this.q=q
    const k=[.18,.25,.38][q]
    this.buffer.setSize(Math.floor(w*k),Math.floor(h*k));this.last=-1
  }
  render(renderer:T.WebGLRenderer){
    const {scene,d,uniforms:u}=this.room, cam=d.camera
    const dir=cam.getWorldDirection(new T.Vector3()), eye=cam.position
    const mode=eye.z<3&&eye.y>.77&&dir.z<.47?1:eye.z>16.9&&dir.z>.14?3:eye.z>9&&this.q>0?2:0
    if(!mode){u.reflectMix.value=0;this.mode=0;return}
    if(this.last>=0&&d.clock>this.last&&this.mode===mode&&d.clock-this.last< [1/10,1/15,1/26][this.q])return
    this.last=d.clock;this.mode=mode
    const plane=mode===3?new T.Plane(new T.Vector3(0,0,-1),18.95):new T.Plane(new T.Vector3(0,1,0),mode===1?-.762:-.005)
    const mirror=this.camera.copy(cam)
    if(mode!==3){
      mirror.layers.set(0)
      mirror.layers.enable(mode===1?layers.tableImage:layers.floorImage)
    }
    mirror.position.addScaledVector(plane.normal,-2*plane.distanceToPoint(eye))
    mirror.up.set(0,1,0).applyQuaternion(cam.quaternion).reflect(plane.normal)
    mirror.lookAt(dir.reflect(plane.normal).add(mirror.position))
    mirror.updateMatrixWorld()
    const proj=mirror.projectionMatrix
    u.reflectMatrix.value.multiplyMatrices(proj,mirror.matrixWorldInverse)
    plane.applyMatrix4(mirror.matrixWorldInverse)
    const clip=new T.Vector4(...plane.normal.toArray(),plane.constant)
    const corner=new T.Vector4(Math.sign(clip.x),Math.sign(clip.y),1,1).applyMatrix4(mirror.projectionMatrixInverse)
    clip.multiplyScalar(2/clip.dot(corner))
    const m=proj.elements
    m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1;m[14]=clip.w
    mirror.projectionMatrixInverse.copy(proj).invert()
    u.reflection.value=null;u.reflectMix.value=0
    renderer.setRenderTarget(this.buffer);renderer.render(scene,mirror);renderer.setRenderTarget(null)
    u.reflection.value=this.buffer.texture;u.reflectMix.value=mode
  }
}
