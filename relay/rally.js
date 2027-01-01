import {aloneGap,cityGap,full,joinEnd,kindGap,open,phaseOf,plans,progressEvery,resultTime,starterGap} from '../src/rally/plan.ts'
import {mayStart,runs} from './rallyKinds.js'

// Others need not hear about each new member at once: a crowd joins in seconds.
const countEvery=500

// The one rally of a city. It lives in memory: a relay restart loses it, and the
// next welcome without a rally tells the client so. Members are kept by guest
// name, which outlives a dropped connection, so a reconnect keeps the place.
export class Rally{
  state=undefined
  members=[]
  // Sources that started one lately, by address so a new guest name does not help.
  starters=new Map()
  rest=0
  // When each kind may run again, so a city does not get the same one in a row.
  kinds=new Map()
  own=new Map()
  running=false
  told=0
  counted=0
  changed=false
  constructor(city){this.city=city}
  // What a new player has to know. Settling first ends a rally that ran out while
  // the city was empty and its timer stood still.
  hello(now,name){
    this.tick(now,name)
    return this.state&&this.view(name)
  }
  // Names stay here: each player gets the count and only their own place.
  view(name,board=this.board()){
    const s=this.state,place=this.members.indexOf(name)
    return {...s,people:this.members.length,
      ...place>=0&&{place,...board.of(name),...s.over===undefined&&this.run.known()}}
  }
  // The standings at this moment, made once for a whole round of messages. Equal scores share a rank.
  board(){
    const list=this.members.map(name=>[name,Math.round(this.own.get(name)??0)]).filter(s=>s[1]>0).sort((a,b)=>b[1]-a[1])
    const scores=new Map(list),ranks=new Map()
    for(const [i,[,score]] of list.entries())if(!ranks.has(score))ranks.set(score,i+1)
    return {top:list.slice(0,3),of:name=>{
      const mine=scores.get(name)??0
      return {mine,rank:ranks.get(mine),lead:list[0]}
    }}
  }
  // Older clients do not know these messages.
  tell(make,only){
    for(const [socket,p] of [...this.city.peers])if(p.rally&&(!only||this.members.includes(p.name)))this.city.send(socket,JSON.stringify(make(p.name)))
  }
  show(){
    this.changed=false
    const board=this.board()
    this.tell(name=>this.view(name,board))
  }
  request(socket,p,{kind,act},now){
    if(!p.rally)return
    this.tick(now)
    const s=this.state,answer=event=>this.city.send(socket,JSON.stringify(event)),view=()=>answer(this.view(p.name))
    const active=s&&s.over===undefined,member=this.members.includes(p.name)
    if(act==='leave'){
      if(!active||!member)return
      this.members=this.members.filter(n=>n!==p.name)
      this.own.delete(p.name)
      this.run.left(p.name)
      // The one who started it is a member like any other. Only an empty rally ends.
      if(!this.members.length)return this.clear()
      this.changed=true
      return view()
    }
    // Starting the same one again means joining it. The answer shows a full or known list.
    if(active&&s.kind===kind&&open(s,now)){
      if(!member&&!full({...s,people:this.members.length})){
        this.members.push(p.name)
        this.changed=true
      }
      return view()
    }
    if(act==='join')return s?view():answer({type:'rally-clear'})
    if(active)return answer({type:'rally-wait',until:s.ends+(s.kind===kind?kindGap:cityGap)})
    if(!mayStart[kind](p.pose))return
    for(const [source,until] of this.starters)if(until<=now)this.starters.delete(source)
    const shared=this.city.peers.size>1,source=p.source??p.name
    const until=Math.max(this.rest,shared?Math.max(this.starters.get(source)??0,this.kinds.get(kind)??0):0)
    if(until>now)return answer({type:'rally-wait',until})
    const starts=now+plans[kind].joinTime,ends=starts+plans[kind].runTime
    if(shared)this.starters.set(source,ends+starterGap)
    this.state={type:'rally',kind,by:p.name,starts,ends}
    this.members=[p.name]
    this.run=new runs[kind]()
    this.own.clear()
    this.running=false
    this.show()
  }
  clear(){
    this.state=undefined
    this.members=[]
    this.own.clear()
    this.tell(()=>({type:'rally-clear'}))
  }
  finish(now){
    const s=this.state,over=Math.min(now,s.ends),shared=this.city.peers.size>1
    this.state={...s,over,top:this.board().top}
    this.rest=over+(shared?cityGap:aloneGap)
    if(shared)this.kinds.set(s.kind,over+kindGap)
    this.show()
  }
  // `arriving` is a player whose welcome is being written and who is not in the city yet.
  tick(now,arriving){
    const s=this.state
    if(!s)return
    // Every client removes an old result by itself.
    if(s.over!==undefined){if(now>=s.over+resultTime)this.state=undefined;return}
    if(phaseOf(s,now)==='running'){
      if(now>=s.ends&&this.running)return this.finish(now)
      if(!this.running){
        const here=[...this.city.peers.values()].some(p=>this.members.includes(p.name))
        if(now>=s.ends||!here&&!this.members.includes(arriving))return this.clear()
        this.running=true
        this.told=now
        return this.show()
      }
      if(now-this.told>=progressEvery){
        this.told=now
        const news=this.run.news(),board=this.board()
        this.tell(name=>({type:'rally-progress',starts:s.starts,people:this.members.length,...board.of(name),...news}),true)
      }
    }
    // Members of a run read the count from its updates, so only the gathering is shared with all.
    if(this.changed&&now-this.counted>=countEvery){
      this.counted=now
      this.changed=false
      if(now<joinEnd(s)&&!this.running)this.show()
    }
  }
  // A player's new position, after the relay has measured its speed.
  pose(p,now){
    const s=this.state
    if(!s||!this.running||s.over!==undefined||now>=s.ends||!this.members.includes(p.name))return
    const earned=this.run.earn(p,now)
    if(earned)this.own.set(p.name,(this.own.get(p.name)??0)+earned)
  }
}
