import {MathUtils} from 'three'
import type {FootTraffic} from './footTraffic.ts'

type Walker=FootTraffic['people'][number]
const leaning=1.9

/** What sitters do on top of the shared bench pose. */
export function manners(){
  const habits=new WeakMap<Walker,{seed:number;lean:number}>()
  let clock=0,dt=0
  return {
    tick(seconds:number){dt=MathUtils.clamp(seconds-clock,0,.1);clock=seconds},
    /** Which way this one settles: onto the knees, back with the legs out, or aside. */
    posture:(w:Walker)=>(w.seed>>>4)%3,
    /** How far a sitter has left the shared pose for their own, from 0 to 1. */
    lean(w:Walker){
      const hash=Math.imul(w.seed^(w.seed>>>13),0x5bd1e995)>>>0
      const left=w.seated&&!w.settling?w.waiting!-leaning-1.4:0
      // Change position every half a minute or so, and sit back before rising.
      const bent=left>0&&hash%4>0&&Math.sin(w.waiting!*.11+hash%63)>-.1
      let habit=habits.get(w)
      if(habit?.seed!==w.seed)habits.set(w,habit={seed:w.seed,lean:bent?1:0})
      habit.lean=w.seated&&!w.settling?MathUtils.clamp(habit.lean+(bent?dt:-dt)/leaning,0,1):0
      return MathUtils.smoothstep(habit.lean,0,1)
    }
  }
}
