import * as T from 'three'

// Between two shaders. The driver gets idle time, and play keeps its frames.
const restMs=80
// A driver that never reports a finished link must not leave everybody a stand-in.
const patienceMs=4000
const slowMs=50

/** May resolve with the milliseconds for which it held the GPU. */
export type Compile=(object:T.Mesh)=>Promise<unknown>

// One mesh for every shader the body may need. The proxies share geometry and
// skeleton with the garage, so nothing is cloned or uploaded here.
function samples(body:T.Object3D){
  const found=new Map<string,T.Mesh>()
  function visit(o:T.Object3D){
    if(o instanceof T.Mesh)for(const material of [o.material].flat() as T.Material[]){
      const {color,tangent}=o.geometry.attributes
      const key=[o.type,!!color,!!tangent,material.uuid].join('/')
      if(!found.has(key))found.set(key,Object.assign(Object.create(o) as T.Mesh,{material,children:[]}))
    }
    // The original may carry this player's own passengers, which peers never get.
    for(const child of o.children)if(child.visible&&child.name!=='Seated passenger')visit(child)
  }
  visit(body)
  return [...found.values()]
}

// The first car of a model, or the first ghost, used to link all its shaders in
// one frame, and an iPhone may drop the picture under such a burst. Compile them one
// by one while the street draws a stand-in. `ready` turns true once and stays so.
export function peerWarmup(compile:Compile,calm=()=>true,pause=(ms:number)=>new Promise<void>(done=>setTimeout(done,ms))){
  const asked=new Set<T.Object3D>(),warm=new Set<T.Object3D>()
  let queue=Promise.resolve()
  async function prepare(body:T.Object3D){
    try{
      for(const mesh of samples(body)){
        const held=await Promise.race([compile(mesh),pause(patienceMs)])
        const slow=typeof held==='number'&&held>slowMs
        await pause(slow?Math.min(held*3,1500):restMs)
        // A driver that builds a shader for the first time stops the picture.
        // Nobody needs the next one while driving: the stand-in stays until a calm
        // moment. A driver that knows them all never gets here.
        if(slow)while(!calm())await pause(250)
      }
    }catch{/* The first draw compiles whatever is missing, as on a desktop. */}
    warm.add(body)
  }
  function ready(body:T.Object3D){
    if(warm.has(body))return true
    if(!asked.has(body)){
      asked.add(body)
      queue=queue.then(()=>prepare(body))
    }
    return false
  }
  return {ready,
    /** Prepares bodies nobody wears yet, one after another, until `open` says no. */
    async ahead(bodies:T.Object3D[],open:()=>boolean){
      for(const body of bodies){
        if(!open())return
        ready(body)
        await queue
      }
    }
  }
}
