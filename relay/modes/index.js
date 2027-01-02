import {football} from '../../src/fiveaside/server.ts'
import {modeIds,modeOf,modes} from '../../src/modes/list.ts'
import {paintball} from '../../src/paintball/server.ts'
import {snowfight} from '../../src/snowfight/server.ts'
import {ModeHost} from './host.js'

// A new mode is one more name here, and one more line in src/modes/list.ts.
const running=[football,snowfight,paintball]

// All modes of one city. The city passes on connections, messages and the clock,
// and never names a mode itself.
export class Modes{
  hosts=new Map()
  constructor(city){
    for(const mode of running){
      // Two modes never share a venue at one moment.
      const taken=()=>[...this.hosts.values()].find(h=>h.mode!==mode&&modes[h.mode.id].venue===modes[mode.id].venue&&h.phase!=='idle')?.mode.id
      this.hosts.set(mode.id,new ModeHost(city,mode,taken))
    }
  }
  get(id){return this.hosts.get(id)}
  // What a page takes part in, from its address. Older pages name nothing.
  static wanted(params){return new Set(modeIds.filter(id=>params.get(id)==='1'))}
  // For the welcome, only the modes this page asked for.
  hello(now,p){return Object.fromEntries([...p.modes].map(id=>[id,this.hosts.get(id).hello(now,p.name)]))}
  tick(now){for(const host of this.hosts.values())host.tick(now)}
  // A player's stick, told apart before the frame is decoded: it has a budget of its own.
  stick(p,raw){return !!p.modes?.size&&typeof raw==='string'&&/^\{"type":"[a-z]+-input"/.test(raw)}
  // True when the message was about a mode.
  receive(socket,p,event,now,allow){
    const about=modeOf(event.type),host=about&&this.hosts.get(about.id)
    if(!host)return false
    if(about.kind==='input')host.input(p,event)
    // Cheers must not use up the answers about a place.
    else if(event.act==='cheer'?allow(p.cheers??=[],1,1400):allow(p.asks??=[],6,10000))host.request(socket,p,event,now)
    return true
  }
}
