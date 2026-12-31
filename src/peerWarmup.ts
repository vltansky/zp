import * as T from 'three'

// Between two shaders. The driver gets idle time, and play keeps its frames.
const restMs=80
// A driver that never reports a finished link must not leave everybody a stand-in.
const patienceMs=4000

type Compile=(object:T.Object3D)=>Promise<unknown>

// One mesh for every shader the body may need. The proxies share geometry and
// skeleton with the garage, so nothing is cloned or uploaded here.
function samples(body:T.Object3D){
  const found=new Map<string,T.Object3D>()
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
export function peerWarmup(compile:Compile,pause=(ms:number)=>new Promise<void>(done=>setTimeout(done,ms))){
  const asked=new Set<T.Object3D>(),warm=new Set<T.Object3D>()
  let queue=Promise.resolve()
  async function prepare(body:T.Object3D){
    try{
      for(const mesh of samples(body)){
        await Promise.race([compile(mesh),pause(patienceMs)])
        await pause(restMs)
      }
    }catch{/* The first draw compiles whatever is missing, as on a desktop. */}
    warm.add(body)
  }
  return {ready(body:T.Object3D){
    if(warm.has(body))return true
    if(!asked.has(body)){
      asked.add(body)
      queue=queue.then(()=>prepare(body))
    }
    return false
  }}
}
