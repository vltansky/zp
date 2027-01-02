import type {Point} from '../types.ts'
import {longestStep,nearest,passes} from './checkpoints.ts'
import {spots} from './checkpointSpots.ts'

// The relay says within half a second who took a checkpoint. Until then the page trusts itself.
const confirmTime=2000
type Body={x:number,y:number,z:number}
/** The checkpoints of one run as this page sees them. */
export class Course{
  // Grows with every change, so the renderer and the map know when to look again.
  version=0
  private readonly gone=new Set<number>()
  private readonly guessed=new Map<number,number>()
  private last?:Body
  private dots:{version:number,list:Point[]}={version:-1,list:[]}
  left(i:number){return !this.gone.has(i)&&!this.guessed.has(i)}
  /** What the relay says is taken. */
  take(list:readonly number[]){
    for(const i of list){
      this.guessed.delete(i)
      this.gone.add(i)
    }
    if(list.length)this.version++
  }
  /** One frame of movement. Returns how many checkpoints the player has just reached. */
  step(to:Body,now:number,running:boolean){
    for(const [i,until] of this.guessed)if(now>=until){
      this.guessed.delete(i)
      this.version++
    }
    const from=this.last
    this.last={x:to.x,y:to.y,z:to.z}
    // A jump across the map takes nothing, as on the relay.
    if(!running||!from||Math.hypot(to.x-from.x,to.z-from.z)>longestStep)return 0
    let count=0
    for(const [i,spot] of spots.entries())if(passes(from,to,spot)&&this.left(i)){
      this.guessed.set(i,now+confirmTime)
      count++
    }
    if(count)this.version++
    return count
  }
  next(x:number,z:number):Point|undefined{
    const spot=nearest(spots,i=>!this.left(i),x,z)
    return spot&&[spot[0],spot[1]]
  }
  /** Whether the checkpoint at this point is still there. */
  stands([x,z]:Point){return this.left(spots.findIndex(s=>s[0]===x&&s[1]===z))}
  /** What is left, for the map. The map asks on every frame. */
  get points():readonly Point[]{
    if(this.dots.version!==this.version)this.dots={version:this.version,list:spots.filter((_,i)=>this.left(i)).map(([x,z])=>[x,z])}
    return this.dots.list
  }
}
