import {arenaCentre} from '../arenaPlan.ts'
import type {ServerMode} from '../modes/server.ts'
import {idleLimit} from '../modes/wire.ts'
import {bot} from './bots.ts'
import {Fight,most,quiet,roundSeconds,winning,type Input} from './rules.ts'
import {happened,ownOf,placeFor,readInput,seats,tickOf,walkOut,watchReach} from './wire.ts'

/** The snow fight for the relay. */
export const snowfight:ServerMode<Fight,Input>={
  id:'snowfight',seats,centre:arenaCentre,reach:watchReach,
  create(seed){const f=new Fight({seed,bots:bot});f.wait=walkOut;return f},
  placeFor:(taken,f)=>placeFor(taken,f.score),
  seat(f,i,person,fresh){
    f.seat(i,person)
    if(fresh)f.men[i].tally={hits:0,froze:0,thawed:0}
  },
  // Nobody comes on for what may be the last round.
  open:f=>Math.max(...f.score)<winning-1&&f.round<most,
  quiet,
  read:readInput,
  held:c=>({...c,throw:false}),
  merge(next,old){next.throw||=old.throw},
  advance(f,inputs){f.advance(inputs)},
  over:f=>f.phase==='full',
  idle:(f,i)=>f.men[i].idle,
  score:f=>[...f.score],
  left:f=>Math.ceil(roundSeconds-f.clock),
  tick:tickOf,
  own:(f,i,answered,used)=>ownOf(f,i,answered,used,f.men[i].person&&f.men[i].idle<idleLimit),
  news:f=>happened(f.happenings.splice(0))
}
