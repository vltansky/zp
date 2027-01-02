// While alone the relay still needs fresh driving samples to verify impacts.
// The first other guest restores the negotiated cadence before their first pose.
export function posePeriod(interval:number,players:number,active:boolean,company=1){
  if(players<2)return Math.max(interval,active?100:1000)
  // Nobody can see this player yet: enough for the map and for noticing that two
  // of them are drawing together. The relay's capacity goes to those who meet.
  if(!company)return Math.max(interval,active?200:1000)
  // The relay thins a dense crowd out anyway.
  return company>crowded?Math.max(interval,100):interval
}
const crowded=40
// A pose that does not change is repeated this often, in case the last one was
// rate limited. The relay's choice of host counts on it (relay/hosts.js).
export const stillPeriod=5000
// Positions of far players are up to 2 s old, so this exceeds the 300 m within
// which they are drawn by what two fast cars cover meanwhile.
export const companyReach=600

// Legacy relays disconnect on frame 25 in one second. Streaming relays average
// over ten seconds, so a larger bounded backlog can cover 20 Hz plus traffic
// and acknowledgements. Keep a second of history after confirmed delivery.
export function sendBudget(stream=false){
  const limit=stream?44:21,period=1000,pingAfter=stream?12:6
  // Oldest first. `done` is when the frame is known to have arrived.
  const frames:{ping:boolean,done:number,at:number}[]=[]
  return {
    // Room for one more pose or traffic snapshot. Pings and chat never wait.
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
