import type {Pose} from './cityWire.ts'
import type {Player} from './motion.ts'
import {afoot} from './pastimes/solid.ts'
import {festSeat} from './newYear/gifts.ts'

// Hello and a dance, for the players around. No new kind of message: both ride
// on the number that carries the festive hat and the sparkler. An older game
// reads a tens digit as "no sparkler" and still draws the hat.
export type Move='wave'|'dance'
const codes={wave:10,dance:20} as const
export const waving=2600

type Fields={seat:number;sip:number;cheer:number}
export const gestureFields=(move:Move|undefined,party?:Fields):Fields|undefined=>
  move?{seat:festSeat,sip:(party?.sip??0)+codes[move],cheer:party?.cheer??0}:party
export function readGesture(p:Pick<Pose,'seat'|'sip'>):{move?:Move;spark:number}{
  if(p.seat!==festSeat||!p.sip)return {spark:0}
  const tens=p.sip-p.sip%10,spark=p.sip%10
  return {spark:spark<=3?spark:0,move:tens===codes.wave?'wave':tens===codes.dance?'dance':undefined}
}

const standing=(p:Player)=>afoot(p)&&Math.hypot(p.speed,p.side)<.3&&Math.abs(p.vertical)<.1
export class Gesture{
  move?:Move
  private until=0
  // A wave works on the go. Dancing needs both feet and free hands.
  start(move:Move,p:Player,now:number){
    if(!(move==='wave'?afoot(p):standing(p)))return false
    this.move=move
    this.until=move==='wave'?now+waving:Infinity
    return true
  }
  stop(){this.move=undefined}
  frame(p:Player,now:number,busy:boolean){
    if(this.move&&(now>=this.until||!afoot(p)||this.move==='dance'&&(busy||!standing(p))))this.move=undefined
    p.dancing=this.move==='dance'
  }
}
