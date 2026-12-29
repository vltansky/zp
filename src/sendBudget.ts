// The relay drops a player whose socket delivers more than 24 frames within a
// second. A stalled phone connection holds frames back and then delivers them
// together, so counting by send time is not enough: a frame counts until a
// second after a pong proves that it arrived.
const limit=21,period=1000,pingAfter=6

export function sendBudget(){
  // Oldest first. `done` is when the frame is known to have arrived.
  const frames:{ping:boolean,done:number,at:number}[]=[]
  return {
    // Room for one more pose or traffic snapshot. The rest of the relay's 24
    // stays free for the pings and chat, which never wait.
    free(now:number){
      while(frames.length&&frames[0].done<=now-period)frames.shift()
      return frames.length<limit
    },
    // Records a frame and tells whether a ping should follow it.
    sent(ping=false,at=ping?performance.now():0){
      frames.push({ping,done:Infinity,at})
      const open=frames.filter(f=>f.done===Infinity)
      return open.length>=pingAfter&&!open.some(f=>f.ping)
    },
    // Pongs come back in order, each covering everything sent up to its ping.
    pong(now:number){
      const end=frames.findIndex(f=>f.ping&&f.done===Infinity)
      if(end<0)return
      for(let i=0;i<=end;i++)frames[i].done=Math.min(frames[i].done,now)
      return now-frames[end].at
    }
  }
}
