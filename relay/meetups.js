import {meetupLimits,meetupTypes} from '../src/meetupWire.ts'

// Meetups of one city, kept by the relay. Keys are the relay's own marks of a
// player's address, so a reconnect keeps the creator and the cooldown.
const {perCity,cooldown,life,joins,joinWindow}=meetupLimits
const keyOf=p=>p.source??p.address??p.name

export class Meetups{
  list=[]
  cool=new Map()
  serial=0
  saved=''
  /** Meetups as CityMemory gave them back after a restart. */
  restore(saved){
    if(!Array.isArray(saved))return
    const now=Date.now()
    for(const m of saved){
      if(!m||!Number.isSafeInteger(m.id)||!Array.isArray(m.going))continue
      if(m.start+life<=now)continue
      this.list.push({...m,going:new Set(m.going)})
      this.serial=Math.max(this.serial,m.id)
    }
    this.saved=this.pack()
  }
  pack(){
    return JSON.stringify(this.list.map(m=>({...m,going:[...m.going]})))
  }
  prune(now){
    const before=this.list.length
    this.list=this.list.filter(m=>m.start+life>now)
    for(const [k,until] of this.cool)if(until<=now)this.cool.delete(k)
    return this.list.length!==before
  }
  view(p){
    const key=keyOf(p)
    return this.list.map(m=>({id:m.id,kind:m.kind,x:m.x,z:m.z,start:m.start,by:m.by,...m.nick&&{nick:m.nick},
      going:m.going.size,...m.going.has(key)&&{joined:true},...m.owner===key&&{mine:true}})).sort((a,b)=>a.start-b.start||a.id-b.id)
  }
  create(p,event,now){
    if(p.quiet>now)return {why:'muted'}
    const key=keyOf(p)
    if(this.list.some(m=>m.owner===key))return {why:'active'}
    const until=this.cool.get(key)??0
    if(until>now)return {why:'cooldown',until}
    if(this.list.length>=perCity)return {why:'full'}
    const m={id:++this.serial,kind:event.kind,x:Math.round(event.x),z:Math.round(event.z),start:now+event.wait*60000,
      by:p.name,...p.pose?.nick&&{nick:p.pose.nick},owner:key,going:new Set([key])}
    this.list.push(m)
    this.cool.set(key,now+cooldown)
    return {ok:true,meetup:m}
  }
  join(p,event,now){
    const times=p.meetupJoins??=[]
    while(times.length&&times[0]<=now-joinWindow)times.shift()
    if(!this.list.some(m=>m.id===event.id))return {why:'gone'}
    if(times.length>=joins)return {why:'rate'}
    times.push(now)
    const m=this.list.find(m=>m.id===event.id)
    if(!m)return {why:'gone'}
    const key=keyOf(p)
    // The creator always goes to their own meetup.
    if(m.owner===key)return {ok:true}
    if(event.on)m.going.add(key)
    else m.going.delete(key)
    return {ok:true,on:event.on}
  }
  /** The creator takes their own meetup back, or an admin removes any. */
  drop(p,event,admin){
    const m=this.list.find(m=>m.id===event.id)
    if(!m)return {why:'gone'}
    if(m.owner!==keyOf(p)&&!admin)return {why:'gone'}
    this.list=this.list.filter(x=>x!==m)
    return {ok:true,meetup:m}
  }
  remove(id){
    const m=this.list.find(m=>m.id===id)
    if(m)this.list=this.list.filter(x=>x!==m)
    return m
  }
  /** Owner moderation removes every meetup of a player, by their mark. */
  removeOwner(keys){
    const gone=this.list.filter(m=>keys.has(m.owner))
    this.list=this.list.filter(m=>!keys.has(m.owner))
    return gone
  }
  summary(){
    return this.list.map(m=>({id:m.id,kind:m.kind,by:m.by,...m.nick&&{nick:m.nick},x:m.x,z:m.z,start:new Date(m.start).toISOString(),going:m.going.size}))
  }
}
export const isMeetup=(type)=>meetupTypes.includes(type)
