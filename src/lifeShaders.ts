import * as T from 'three'

// A phone that sees the city for the first time builds every shader from
// scratch, about one after another. Cars and people nearly double their
// number, so such a phone opens on the city itself and gets traffic later.
const quickMs=8000
// A driver that never reports a finished link must not hold the other shaders.
const patienceMs=10_000

export function lifeTurn(){
  let cityBuilt!:(ms:number)=>void,opened!:()=>void,postpone!:()=>void
  const built=new Promise<number>(resolve=>{cityBuilt=resolve})
  const open=new Promise<void>(resolve=>{opened=resolve})
  const postponed=new Promise<void>(resolve=>{postpone=resolve})
  return {
    /** How long the shaders of the city itself took. */
    cityBuilt,
    opened,
    /** Settles only if the loading screen must not wait for traffic. */
    postponed,
    /** True when traffic shaders had to wait until the city was open. */
    async wait(){
      if(await built<=quickMs)return false
      postpone()
      await open
      return true
    },
    /** Runs `start` once: when the returned function is called, or when the city
     * opens if that is sooner. A slow, stuck or failed traffic build cannot hold it. */
    byOpening(start:()=>void){
      let started=false
      const once=()=>{
        if(started)return
        started=true
        start()
      }
      void open.then(once)
      return once
    }
  }
}

// What Three reads from a mesh, besides its material, to choose a program.
function variant(mesh:T.Mesh|T.Points,material:T.Material){
  const instanced=mesh instanceof T.InstancedMesh
  return [material.uuid,mesh.receiveShadow,mesh instanceof T.Points,mesh instanceof T.SkinnedMesh,instanced,
    instanced&&!!mesh.instanceColor,instanced&&!!mesh.morphTexture,
    ...Object.entries(mesh.geometry.attributes).map(([name,a])=>name+a.itemSize).sort(),
    ...Object.keys(mesh.geometry.morphAttributes)].join()
}

/** One shader in flight at a time: the player is already in the city, and a
 * queue of a hundred takes the memory and the GPU that its picture needs.
 * Returns how many failed or never finished; their first draw builds them. */
export async function buildInTurn(groups:T.Object3D[],compile:(mesh:T.Object3D)=>Promise<unknown>,pause:()=>Promise<unknown>,patience=patienceMs){
  const seen=new Set<string>(),turn:T.Object3D[]=[]
  for(const group of groups)group.traverse(mesh=>{
    if(!(mesh instanceof T.Mesh||mesh instanceof T.Points))return
    let fresh=false
    for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
      const key=variant(mesh,material)
      if(!seen.has(key)){seen.add(key);fresh=true}
    }
    if(fresh)turn.push(mesh)
  })
  let unfinished=0
  for(const mesh of turn){
    let timer:ReturnType<typeof setTimeout>|undefined
    const late=new Promise<boolean>(resolve=>{timer=setTimeout(resolve,patience,false)})
    if(!await Promise.race([compile(mesh).then(()=>true,()=>false),late]))unfinished++
    clearTimeout(timer)
    await pause()
  }
  return unfinished
}
