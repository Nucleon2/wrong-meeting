import * as T from 'three'
import type {Director} from './director'

export const layers = { boardroom:1, office:2, lobby:3, lift:4, tableImage:5, floorImage:6, actors:7 }
const names=/^(bd|office|lobby|lift)\./
const roomPlanes=[
  new T.Box3(new T.Vector3(-4.58,-.2,-9.2),new T.Vector3(4.58,3.5,.3)),
  new T.Box3(new T.Vector3(-8.2,-.2,-.3),new T.Vector3(8.2,3.5,11.25)),
  new T.Box3(new T.Vector3(-5.2,-.2,10.7),new T.Vector3(5.2,3.6,17.3)),
  new T.Box3(new T.Vector3(-1.24,-.2,16.8),new T.Vector3(1.24,2.85,19.2))
]
const forward=new T.Vector3()
const frustum=new T.Frustum(), vp=new T.Matrix4()
export function visibleRooms(d:Director){
  const c=d.camera
  frustum.setFromProjectionMatrix(vp.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))
  c.layers.set(0)
  for(let i=0;i<4;i++)if(frustum.intersectsBox(roomPlanes[i]))c.layers.enable(i+1)
  if((d.mode==='seated'||d.mode==='title')&&c.position.z<0&&c.getWorldDirection(forward).z<-.55){
    c.layers.mask=1|(1<<layers.boardroom)
  }
  // The closed lift cab occludes everything beyond it.
  if(c.position.z>17.35 && d.liftOpening===0)c.layers.mask=1|(1<<layers.lift)
  if(c.layers.isEnabled(layers.boardroom))c.layers.enable(layers.actors)
}

/** Bundle small painted, untextured parts that use the same baked atlas.
 * Convert quantized GLB local positions to metres once, preserving UV1. */
function paintBatch(nodes:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[],layer:number){
  const pos:number[]=[],normal:number[]=[],uv:number[]=[],rgb:number[]=[],indices:number[]=[]
  const point=new T.Vector3(),nm=new T.Matrix3()
  for(const o of nodes){
    const g=o.geometry, {position,normal:n,uv1}=g.attributes, base=pos.length/3
    const col=o.material.color
    nm.getNormalMatrix(o.matrixWorld)
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld)
      pos.push(point.x,point.y,point.z)
      point.fromBufferAttribute(n,i).applyNormalMatrix(nm)
      normal.push(point.x,point.y,point.z)
      uv.push(uv1.getX(i),uv1.getY(i));rgb.push(col.r,col.g,col.b)
    }
    if(g.index)for(let i=0;i<g.index.count;i++)indices.push(base+g.index.getX(i))
    else for(let i=0;i<position.count;i++)indices.push(base+i)
    o.visible=false
  }
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geom.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  geom.setAttribute('uv1',new T.Float32BufferAttribute(uv,2))
  geom.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geom.setIndex(indices)
  const source=nodes[0].material, mat=source.clone()
  mat.vertexColors=true;mat.color.set(0xffffff)
  mat.onBeforeCompile=source.onBeforeCompile;mat.customProgramCacheKey=source.customProgramCacheKey
  const combined=new T.Mesh(geom,mat)
  combined.name='paint.'+layer;combined.layers.set(layer);combined.receiveShadow=true
  combined.matrixAutoUpdate=false;combined.matrixWorldAutoUpdate=false
  return combined
}

export function prepareRoom(root:T.Group,zone:string,scene:T.Scene){
  const batches=new Map<string,T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[]>()
  root.traverse(o=>{
    const name:string=o.userData.name||o.name
    if(!/^(lift\.door\.|door\.|printer\.tray|chair\.|prop\.|movable\.)/.test(name)){
      o.matrixAutoUpdate=false
      if(!o.parent?.matrixAutoUpdate&&!o.parent?.matrixWorldAutoUpdate)o.matrixWorldAutoUpdate=false
      if(o===root)o.matrixWorldAutoUpdate=false
    }
    if(!(o instanceof T.Mesh)||!o.visible)return
    const m=o.material
    const id=o.userData.zone||o.parent?.userData.zone||name.split('.')[0]
    const layer=zone==='boardroom'?layers.boardroom:!zone?0:id==='lift'?layers.lift:id==='lobby'?layers.lobby:layers.office
    o.layers.set(layer)
    if(layer===1&&/^(glass.window|screen.slide|emit\.|plaster|stone|walnut$|leather.green|print|enamel|ceramic)/.test(m.name))
      o.layers.enable(layers.tableImage)
    if(layer!==1&&/^(glass.window|emit\.|plaster|stone|walnut$|ceiling|decals|paint_green)/.test(m.name))
      o.layers.enable(layers.floorImage)
    if(!name.match(names)||name.startsWith('lift.button.')||!m.isMeshStandardMaterial||m.map||m.transparent||!m.lightMap||
      m.vertexColors||m.metalness>.3||m.emissiveMap||m.emissive.getHex()||m.normalMap||m.roughnessMap||
      !o.geometry.attributes.normal||!o.geometry.attributes.uv1||o.matrixWorld.determinant()<0||
      o.children.length||o.matrixAutoUpdate||o.layers.isEnabled(5)||o.layers.isEnabled(6))return
    const k=[layer,m.side,m.lightMap.uuid].join('/')
    if(!batches.has(k))batches.set(k,[])
    batches.get(k)!.push(o)
  })
  for(const group of batches.values())if(group.length>2)scene.add(paintBatch(group,Math.log2(group[0].layers.mask)))
}

// Keep skinning, morphs, material assignments and all original vertex attributes.
// Only switch the element buffer. This also keeps the cast's bone references valid.
import {MeshoptSimplifier} from 'three/examples/jsm/libs/meshopt_simplifier.module.js'
export class Detail {
  private meshes=new Map<T.BufferGeometry,[T.BufferAttribute,T.BufferAttribute,boolean]>()
  private ready=false
  async init(){
    if(MeshoptSimplifier.supported){await MeshoptSimplifier.ready;this.ready=true}
  }
  add(mesh:T.Mesh,actor=false){
    const g=mesh.geometry, p=g.attributes.position, idx=g.index
    if(!this.ready||!idx||idx.count<10500||this.meshes.has(g)||g.groups.length)return
    const vertices=new Float32Array(p.count*3)
    for(let i=0;i<p.count;i++){vertices[3*i]=p.getX(i);vertices[3*i+1]=p.getY(i);vertices[3*i+2]=p.getZ(i)}
    const indices=new Uint32Array(idx.array)
    const [small]=MeshoptSimplifier.simplify(indices,vertices,3,3*Math.floor(idx.count*.075),actor?.007:.0018)
    if(small.length<indices.length*.9)this.meshes.set(g,[idx,new T.BufferAttribute(small,1),actor])
  }
  set(q:number,far:boolean){
    for(const [g,[full,small,actor]] of this.meshes)g.index=q===0||actor&&far?small:full
  }
}
