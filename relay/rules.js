// In a dense crowd only the nearest players arrive every tick, the rest five
// times a second. It bounds what one phone receives however many people meet.
// Kept here because a Worker's entry file may export only classes and handlers.
export const focus=48

// What the relay refuses to believe. A client owns its own pose, so these are
// limits on physics and distance, not a simulation of the game.

// Nothing in the game travels faster: a diving stork and a helicopter stay well
// below. The allowance refills while a phone is silent, so the backlog after
// lost signal is accepted like ordinary driving.
const top=130,burst=300
export function plausible(p,event,now){
  if(!p.pose||event.jump){p.reach={left:burst,at:now};return true}
  const r=p.reach??={left:burst,at:p.sample??now}
  const left=Math.min(burst,r.left+Math.max(0,now-r.at)*top/1000)
  const far=Math.hypot(event.x-p.pose.x,event.z-p.pose.z)
  const ok=far<=left
  p.reach={left:ok?left-far:burst,at:now}
  return ok
}

// Hosts simulate around themselves and the players who mirror them, 220 m away
// at most. Rows farther than this can only be invented.
const trafficReach=700
export const nearHost=(pose,npc)=>!!pose&&
  npc.cars.every(c=>Math.hypot(c[1]-pose.x,c[2]-pose.z)<trafficReach)&&
  npc.people.every(w=>Math.hypot(w[1]-pose.x,w[3]-pose.z)<trafficReach)

// One bad sample can be a bug. A minute of them is a modified client.
export function repeated(times,now,limit=20){
  while(times.length&&times[0]<=now-60000)times.shift()
  return times.push(now)>limit
}

// A newcomer's place on the map. The usual street, first in the list, fills
// before the others. Guests still loading the city have no pose yet, so each
// answer reserves its street for about as long as a phone needs to arrive.
const crowded=12,around=80,arriving=75000,mostArriving=600
export function spawnPicker(){
  let given=[]
  return (streets,poses,now)=>{
    given=given.filter(g=>g.at>now-arriving).slice(-mostArriving)
    const load=streets.map(s=>given.filter(g=>g.id===s.id).length+
      poses.filter(p=>Math.hypot(p.x-s.x,p.z-s.z)<around).length)
    const at=load[0]<crowded?0:load.indexOf(Math.min(...load)),{id}=streets[at]
    given.push({id,at:now})
    return id
  }
}

// A home IPv6 line owns a whole /64, so its addresses count as one source.
export function sourceOf(ip){
  if(!ip)return 'local'
  if(!ip.includes(':'))return ip
  const [head,tail]=ip.toLowerCase().split('::'),a=head?head.split(':'):[],b=tail?tail.split(':'):[]
  const full=tail===undefined?a:[...a,...Array(Math.max(0,8-a.length-b.length)).fill('0'),...b]
  return full.slice(0,4).map(g=>g.replace(/^0+(?=.)/,'')).join(':')+'::/64'
}

// Mobile operators and schools put many players behind one address, so it may hold this many places in a city.
// The next one from there goes to another city.
export const perSource=30
// With the whole city over its budget, only a connection this far above steady driving (24 messages a second) is cut.
export const greedy=64

// Three different sources within ten minutes remove a player for half an hour.
// The caller saves the ban (relay/memory.js). Votes live in memory only, without
// message text, and do not survive a restart.
export const reportWindow=600000,banTime=1800000,reportsNeeded=3,reportAge=60000
export function reports(){
  const bans=new Map(),against=new Map()
  return {
    banned(source,now){
      for(const [key,until] of bans)if(until<=now)bans.delete(key)
      return bans.has(source)
    },
    ban(source,until){bans.set(source,until)},
    // Tells whether this report was the deciding one.
    add(target,reporter,now){
      for(const [key,list] of against)if(list.every(r=>r.at<=now-reportWindow))against.delete(key)
      const list=(against.get(target)??[]).filter(r=>r.at>now-reportWindow&&r.source!==reporter)
      list.push({source:reporter,at:now})
      against.set(target,list)
      if(list.length<reportsNeeded)return false
      against.delete(target)
      bans.set(target,now+banTime)
      return true
    }
  }
}
