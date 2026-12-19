type Capture=(face:number,x:number,z:number)=>void
type Anchor={x:number;z:number;key:string}
const far=(p:Anchor,x:number,z:number,d:number)=>Math.hypot(x-p.x,z-p.z)>d

// Keep the previous cube readable while a nearby replacement streams.
// A teleport or sky change must hide it even if the load queue is busy.
export class StreetProbe{
  private current?:Anchor
  private pending?:Anchor
  private face=0
  mix=1
  get busy(){return !!this.pending||this.mix<1}
  get available(){return !!this.current}
  reset(){this.current=this.pending=undefined;this.face=0;this.mix=1}
  update(x:number,z:number,key:string,settled:boolean,capture:Capture,fast=false){
    const expire=fast?80:30
    const out=(a:Anchor)=>a.key!==key||far(a,x,z,expire)
    if(this.current&&out(this.current))this.current=undefined
    if(this.pending&&out(this.pending)){this.pending=undefined;this.face=0;this.mix=1}
    // Both renderer-owned textures are being sampled during a crossfade.
    // Delay the next write until the earlier cube has fully faded away.
    this.mix=this.current?Math.min(1,this.mix+.125):1
    if(!settled||this.mix<1)return
    if(fast&&!this.pending)return
    if(!this.pending&&this.current&&!far(this.current,x,z,15))return
    const anchor=this.pending??={x,z,key}
    capture(this.face,anchor.x,anchor.z)
    if(++this.face===6){
      this.mix=this.current?0:1
      this.current=anchor
      this.pending=undefined
      this.face=0
    }
  }
}
