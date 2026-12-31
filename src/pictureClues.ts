type Spot={id:string;p:readonly number[]}
const windowMs=10_000

// Counts what was added in the last ten seconds of a running total.
function recent(){
  const steps:{at:number;added:number}[]=[]
  let total:number|undefined
  return {
    last:undefined as number|undefined,
    see(now:number,next:number){
      if(total!==undefined&&next>total){steps.push({at:now,added:next-total});this.last=now}
      total=next
    },
    sum(now:number){
      while(steps.length&&now-steps[0].at>windowMs)steps.shift()
      return steps.reduce((sum,s)=>sum+s.added,0)
    }
  }
}

// What happened just before the browser dropped the picture. Only counts, times
// and the id of the nearest landmark: never a player's name or coordinates.
export function pictureClues(places:readonly Spot[]){
  const peers=recent(),shaders=recent()
  let x=0,z=0,seen=false
  return {
    // Runs every frame. The loss event itself can no longer ask the renderer.
    frame(now:number,px:number,pz:number,arrived:number,programs:number){
      x=px;z=pz;seen=true
      peers.see(now,arrived)
      shaders.see(now,programs)
    },
    report(now:number):Record<string,string|number>{
      if(!seen)return {}
      let place='',best=Infinity
      for(const {id,p} of places){
        const range=Math.hypot(p[0]-x,p[1]-z)
        if(range<best){best=range;place=id}
      }
      return {place,peers_10s:peers.sum(now),programs_10s:shaders.sum(now),
        ...peers.last!==undefined&&{peer_age_s:Math.round((now-peers.last)/1000)}}
    }
  }
}
