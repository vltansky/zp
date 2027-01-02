import type {ModeId} from './list.ts'
import type {BaseTick} from './wire.ts'

// What the relay needs to know about a mode. relay/modes/host.js does the rest:
// sign-up, countdown, bots for empty places, lost connections, spectators.
// `M` is the running match and `I` what one person asks for in one step.
export interface ServerMode<M,I>{
  id:ModeId
  /** Most people in one match. Bots fill what is left. */
  seats:number
  /** Who stands this near gets the match and may cheer, in metres. */
  centre:readonly[number,number],reach:number
  create(seed:number):M
  /** The place a new person gets. */
  placeFor(taken:ReadonlySet<number>,m:M):number|undefined
  /** A person takes the place from a bot, or gives it back. `fresh` forgets what the last one did there. */
  seat(m:M,i:number,person:boolean,fresh?:boolean):void
  /** Whether somebody may still come on. */
  open(m:M):boolean
  /** Without news the stick stays where it was, but a press counts once. */
  quiet:I
  read(row:readonly number[]):I
  held(c:I):I
  /** The presses of a message that is skipped. */
  merge(next:I,skipped:I):void
  advance(m:M,inputs:readonly(I|undefined)[]):void
  over(m:M):boolean
  /** Seconds since this person did anything. */
  idle(m:M,i:number):number
  score(m:M):[number,number]
  left(m:M):number
  /** The state for everybody, the part of one player, and what happened since the last call. */
  tick(m:M,round:number):BaseTick
  own(m:M,i:number,answered:number,used:number):object
  news(m:M):number[][]
}
