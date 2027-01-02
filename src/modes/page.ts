import type {Scene} from 'three'
import type {Job} from '../games/index.ts'
import type {Game} from '../games/types.ts'
import type {Pastimes} from '../pastimes/index.ts'
import type {InputRow,ModeId} from './list.ts'
import type {Lobby} from './lobby.ts'
import type {BaseTick} from './wire.ts'

// What a page needs to know about a mode. src/modes/lobby.ts does the rest: the
// card, the sign-up, the way to the venue, the view for those who stand by.

/** The relay's match on this page: a `line` of netcode.ts with the mode's own picture on top. */
export interface ModeMirror{
  /** The first state has come. */
  readonly ready:boolean
  /** The newest state says that the match has ended. */
  readonly over:boolean
  /** What I did in this match, for the result page. */
  readonly tally:unknown
  /** The newest state, with the numbers about me. */
  readonly last?:{a?:number[],s:[number,number]}
  readonly meter:{rtt:number,answers:number,gap:number,fix:number,fixes:number}
  take(t:BaseTick,now:number):void
  steer(c:unknown,dt:number,now:number):InputRow[]
  reset():void
}
export interface Watch<M extends ModeMirror=ModeMirror>{frame(mirror:M,dt:number):void;roar(n:number):void;dispose():void}

export interface PageMode<M extends ModeMirror=ModeMirror>{
  id:ModeId
  seats:number
  /** Seconds of a whole match, when it is known and the relay's `left` counts down to its end. */
  length?:number
  /** Called when a text is drawn, so that it follows the language. */
  words:{
    title():string
    /** In the list of things to do: nobody has called it yet. */
    call():string
    /** The action key beside the venue. */
    sign():string,enter():string
    /** What the number `left` of the relay counts down to. */
    left():string
    /** Added to "you are in" for somebody far away. */
    carry():string
  }
  /** Where it is played, in metres from the middle. Nobody else is let onto it while a match runs. */
  ground:{half:number,side:number}
  /** Who stands this near gets the match, in metres. */
  reach:number
  mirror(seat?:number):M
  run(lobby:Lobby<M>,pastimes:Pastimes):Promise<{job:Job,game:Game}>
  watch(lobby:Lobby<M>,scene:Scene,pastimes:Pastimes):Promise<Watch<M>>
}
