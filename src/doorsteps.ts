import type {Doorway} from './doorways.ts'
import type {Face} from './masonry.ts'

// A slab drawn before a door: its middle on the wall line, half its width, how
// far it reaches from the wall and the height of its top.
export type Doorstep=readonly [x:number,z:number,half:number,reach:number,top:number]

// Boxes low and deep enough to be stepped on, until the doors of the page are
// known. Parallel page generators must never share a list.
const slabs=new WeakMap<object,{x:number;z:number;half:number;reach:number;top:number}[]>()
export const collectSlabs=(batches:object)=>void slabs.set(batches,[])
export function noteSlab(f:Face,x:number,top:number,w:number,d:number,thickness:number){
  if(d<.35||d>4||w<.7||thickness<d-.12)return
  slabs.get(f.batches)?.push({x:f.x+x*f.u,z:f.z+x*f.v,half:w/2,reach:d,top})
}

/** Give every door the slabs drawn under it. */
export function settleSlabs(batches:object,doors:Doorway[]){
  const all=slabs.get(batches)
  if(!all)return
  for(const door of doors){
    const steps:Doorstep[]=[]
    for(const s of all){
      const dx=s.x-door.x,dz=s.z-door.z
      if(Math.abs(s.top-door.y)>climb||Math.abs(dx*door.nx+dz*door.nz)>.35||Math.abs(dz*door.nx-dx*door.nz)>s.half)continue
      steps.push([s.x,s.z,s.half,s.reach,s.top])
    }
    if(steps.length)door.steps=steps
  }
  slabs.delete(batches)
}

// Higher than this it is a railing or a bench, not a step.
const climb=.45
// People step up this far before the edge, so no shoe cuts through it.
const before=.34
/** The doors drawn now, page by page. */
export const drawnDoors:{lists():Iterable<readonly Doorway[]>}={lists:()=>[]}

/**
 * How far the slab drawn before a door rises over the walkable ground here. The
 * ground itself stays flat: routes and collisions never depend on loaded pages.
 */
export function doorstep(x:number,z:number,y:number){
  let lift=0
  for(const list of drawnDoors.lists())for(let i=0;i<list.length;i++){
    const door=list[i],{steps}=door
    if(!steps||Math.abs(door.x-x)>6||Math.abs(door.z-z)>6)continue
    for(const [sx,sz,half,reach,top] of steps){
      const rise=top-y
      if(rise<=lift||rise>climb)continue
      const dx=x-sx,dz=z-sz,out=dx*door.nx+dz*door.nz,along=Math.abs(dz*door.nx-dx*door.nz)
      if(out<-.3)continue
      const gap=Math.max(out-reach,along-half)
      if(gap>=before)continue
      const t=gap<=0?1:1-gap/before
      lift=Math.max(lift,rise*t*t*(3-2*t))
    }
  }
  return lift
}
