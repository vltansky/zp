import {arenaCentre} from '../arenaPlan.ts'
import type {ServerMode} from '../modes/server.ts'
import {idleLimit} from '../modes/wire.ts'
import {bot} from './bots.ts'
import {Game,most,quiet,roundSeconds,winning,type Input} from './rules.ts'
import {happened,ownOf,placeFor,readInput,seats,tickOf,walkOut,watchReach} from './wire.ts'

/** Paintball for the relay. */
export const paintball:ServerMode<Game,Input>={
  id:'paintball',seats,centre:arenaCentre,reach:watchReach,
  create(seed){const g=new Game({seed,bots:bot});g.wait=walkOut;return g},
  placeFor:(taken,g)=>placeFor(taken,g.score),
  seat(g,i,person,fresh){
    g.seat(i,person)
    if(fresh)g.men[i].tally={outs:0,flags:0,shots:0}
  },
  // Nobody comes on for what may be the last round.
  open:g=>Math.max(...g.score)<winning-1&&g.round<most,
  quiet,
  read:readInput,
  // The trigger stays pressed until the page says otherwise. A page that is gone gets `quiet`.
  held:c=>c,
  merge(next,old){next.fire||=old.fire;next.load||=old.load},
  advance(g,inputs){g.advance(inputs)},
  over:g=>g.phase==='full',
  idle:(g,i)=>g.men[i].idle,
  score:g=>[...g.score],
  left:g=>Math.ceil(roundSeconds-g.clock),
  tick:tickOf,
  own:(g,i,answered,used)=>ownOf(g,i,answered,used,g.men[i].person&&g.men[i].idle<idleLimit),
  news:g=>happened(g.happenings.splice(0))
}
