declare module 'three/examples/jsm/libs/meshopt_simplifier.module.js' {
  export const MeshoptSimplifier:{
    supported:boolean
    ready:Promise<void>
    simplify(index:Uint32Array,position:Float32Array,stride:number,target:number,error:number):[Uint32Array,number]
  }
}
