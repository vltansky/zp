// Returns false when the face is incomplete. It is drawn again for a while.
type Capture=(face:number,x:number,z:number)=>boolean|void
type Anchor={x:number;z:number;key:string}
// Frames one cube may spend waiting for shaders before it settles for gaps.
const patience=12
const far=(p:Anchor,x:number,z:number,d:number)=>Math.hypot(x-p.x,z-p.z)>d

// Keep the previous cube readable while a nearby replacement streams.
// A teleport or sky change must hide it even if the load queue is busy.
export class StreetProbe{
  private current?:Anchor
  private pending?:Anchor
  private face=0
  private waited=0
  // The current picture misses meshes, so draw this place once more.
  private patchy=false
  private gaps=false
  mix=1
  get busy(){return !!this.pending||this.mix<1}
  get available(){return !!this.current}
  reset(){this.current=undefined;this.drop()}
  private drop(){this.pending=undefined;this.face=this.waited=0;this.gaps=false;this.mix=1}
  update(x:number,z:number,key:string,settled:boolean,capture:Capture,swap?:()=>void){
    const out=(a:Anchor)=>a.key!==key||far(a,x,z,30)
    if(this.current&&out(this.current))this.current=undefined
    if(this.pending&&out(this.pending))this.drop()
    // Both renderer-owned textures are being sampled during a crossfade.
    // Delay the next write until the earlier cube has fully faded away.
    this.mix=this.current?Math.min(1,this.mix+.125):1
    if(!settled||this.mix<1)return
    if(!this.pending&&this.current&&!this.patchy&&!far(this.current,x,z,15))return
    const anchor=this.pending??={x,z,key}
    if(capture(this.face,anchor.x,anchor.z)===false){
      if(this.waited++<patience)return
      this.gaps=true
    }
    if(++this.face===6){
      this.mix=this.current?0:1
      this.current=anchor
      this.patchy=this.gaps
      this.pending=undefined
      this.face=this.waited=0
      this.gaps=false
      swap?.()
    }
  }
}
