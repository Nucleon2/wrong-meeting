import type {WebGLRenderer} from 'three'

/** Opt in with ?gpu. Don't block the GPU waiting for timestamps. */
export function profiler(renderer:WebGLRenderer) {
  const gl=renderer.getContext() as WebGL2RenderingContext
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  if(!ext)return
  type Batch={queries:WebGLQuery[],calls:number[],tris:number[]}
  const queue:Batch[]=[]
  const samples:{ms:number[],calls:number[],tris:number[]}[]=[]
  let batch:Batch
  const api={
    samples,
    begin(){
      const invalid=gl.getParameter(ext.GPU_DISJOINT_EXT)
      while(queue.length){
        const {queries,calls,tris}=queue[0]
        if(!invalid&&!gl.getQueryParameter(queries[queries.length-1],gl.QUERY_RESULT_AVAILABLE))break
        if(!invalid){
          samples.push({ms:queries.map(q=>gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6),calls,tris})
          if(samples.length>600)samples.shift()
        }
        queries.forEach(q=>gl.deleteQuery(q));queue.shift()
      }
      batch={queries:[],calls:[],tris:[]}
      api.start()
    },
    start(){
      renderer.info.autoReset=false;renderer.info.reset()
      const q=gl.createQuery()!
      batch.queries.push(q);gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
    },
    next(last=false){
      gl.endQuery(ext.TIME_ELAPSED_EXT)
      batch.calls.push(renderer.info.render.calls);batch.tris.push(renderer.info.render.triangles)
      if(last)queue.push(batch)
      else api.start()
    }
  }
  Object.assign(window,{__gpu:api})
  return api
}
export type Profile=ReturnType<typeof profiler>
