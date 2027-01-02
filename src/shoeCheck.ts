import {MathUtils} from 'three'
import type {Person} from './footTraffic.ts'

// Now and then somebody who waits for a bus bends down to look at a shoe.
// How often is a guess: a third of them, every half a minute or more.
export const shoeSeconds=4.85
const ease=.45,settled=.8
type Waiter=Pick<Person,'seed'|'waiting'|'seated'|'ride'|'reaction'|'cover'|'raise'|'garb'>

/** How far into the check this person is, from 0 to 1, and how much of it shows. */
export function shoeCheck(w:Waiter){
  const left=w.waiting
  if(!left||w.seated||w.ride||w.reaction||w.cover||w.raise||w.garb!==undefined)return
  const hash=Math.imul(w.seed^(w.seed>>>11),0x9e3779b1)>>>0
  if(hash%3)return
  // The wait counts down, so the last check is over before the first step.
  const every=29+(hash>>>8)%17,ahead=left-settled-(hash>>>16)%7
  const t=shoeSeconds-MathUtils.euclideanModulo(ahead,every)
  if(ahead<0||t<=0)return
  return {t:t/shoeSeconds,weight:MathUtils.smoothstep(t,0,ease)*(1-MathUtils.smoothstep(t,shoeSeconds-ease,shoeSeconds))}
}
