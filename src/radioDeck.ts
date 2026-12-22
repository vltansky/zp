// Plays a composed station through WebAudio. Notes are scheduled from a
// short look-ahead on a timer, so a slow frame does not disturb the rhythm.
import {radioDeck} from './radioMixer.ts'
import {compose} from './radioScore.ts'
import type {Station} from './radioStations.ts'

const ahead=.8,pause=2.2
export type Cue={kind:'track';title:string}|{kind:'break'}
// Keeps a station on the air until stop(). Tracks follow each other in a
// shuffled order and never repeat until the whole list has been played.
export function onAir(ctx:AudioContext,out:AudioNode,station:Station,room:boolean,tell:(cue:Cue)=>void,random:()=>number=Math.random){
  const deck=radioDeck(ctx,out,station.level,room),ducking=station.style==='dance'
  let order:number[]=[],last=-1
  const draw=()=>{
    if(!order.length){
      order=station.tracks.map((_,i)=>i)
      for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
      if(order.length>1&&order[0]===last)order.push(order.shift()!)
    }
    last=order.shift()!
    const track=station.tracks[last]
    return {title:track.title,...compose(track,station.style,station.seed+last)}
  }
  let now=draw(),next:typeof now|undefined,origin=0,at=0
  const tick=()=>{
    if(ctx.state!=='running')return
    if(!origin){
      if(!deck.prepare(now.notes,7))return
      origin=ctx.currentTime+.12
      tell({kind:'track',title:now.title})
    }
    // A long stall delays the music instead of dropping a handful of notes.
    const late=at<now.notes.length?ctx.currentTime-origin-now.notes[at].at:0
    if(late>.03)origin+=late+.05
    const until=ctx.currentTime-origin+ahead
    while(at<now.notes.length&&now.notes[at].at<until){deck.play(now.notes[at],origin+now.notes[at].at,ducking);at++}
    if(at<now.notes.length)return
    // The next score and its samples are made while the last chord fades.
    if(!next){next=draw();tell({kind:'break'})}
    if(!deck.prepare(next.notes,7)||ctx.currentTime<origin+now.seconds+pause-ahead)return
    origin+=now.seconds+pause
    now=next;next=undefined;at=0
    tell({kind:'track',title:now.title})
  }
  const timer=setInterval(tick,70)
  tick()
  return {stop(){clearInterval(timer);deck.close()}}
}
