import {arenaCentre} from '../arenaPlan.ts'
import type {ServerMode} from '../modes/server.ts'
import {idleLimit} from '../modes/wire.ts'
import {bot} from './bots.ts'
import {Match,type Input} from './rules.ts'
import {happened,lateTime,matchLength,ownOf,placeFor,readInput,seats,tickOf,walkOut,watchReach} from './wire.ts'

/** Five-a-side for the relay. */
export const football:ServerMode<Match,Input>={
  id:'football',seats,centre:arenaCentre,reach:watchReach,
  create(seed){const m=new Match({seed,bots:bot});m.wait=walkOut;return m},
  placeFor:(taken,m)=>placeFor(taken,m.score),
  seat(m,i,person,fresh){
    m.seat(i,person)
    // Fresh legs, and nothing of the person before.
    if(fresh)Object.assign(m.men[i],{stamina:1,tally:{goals:0,assists:0,tackles:0,saves:0,passes:0}})
  },
  open:m=>m.clock<matchLength-lateTime,
  quiet:{u:0,v:0,sprint:false,pass:false,tackle:false,shoot:0},
  read:readInput,
  held:c=>({...c,pass:false,tackle:false,shoot:0}),
  merge(next,old){next.pass||=old.pass;next.tackle||=old.tackle;next.shoot||=old.shoot},
  advance(m,inputs){m.advance(inputs)},
  over:m=>m.phase==='full',
  idle:(m,i)=>m.men[i].idle,
  score:m=>[...m.score],
  left:m=>Math.ceil(matchLength-m.clock),
  tick:tickOf,
  own:(m,i,answered,used)=>ownOf(m,i,answered,used,m.men[i].person&&m.men[i].idle<idleLimit),
  news:m=>happened(m.happenings.splice(0))
}
