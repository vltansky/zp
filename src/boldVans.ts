import type {Service} from './busNetwork.ts'

// How a minibus driver picks a line on a wide road: whichever moves faster,
// into any gap the van fits, across the player's bonnet when there is a
// chance. Pure decisions; traffic.ts moves the van. See docs/traffic.md.
export const bold=(s?:Service)=>!!s&&!s.coach&&!s.trolleybus&&!s.trolley

export type Weave={
  // Metres right of the axis to drive on, and when to think about it again.
  way?:number;next:number
  // No cutting in before this moment, no voluntary change of line before that.
  spare:number;keep:number
  // Speed the driver is after, m/s, and the horn while it lasts.
  want?:number;honk:number;quiet:number
}
export const calm=(way?:number):Weave=>({way,next:0,spare:0,keep:0,want:undefined,honk:0,quiet:0})

// Somebody on the road: metres ahead of the van between centres, metres right
// of the axis, half the length and half the width.
export type Neighbour={along:number;side:number;speed:number;long:number;wide:number;player?:boolean}
type Van={own:number;speed:number;long:number;wide:number;limit:number}

export const pace=1.32
const topPace=1.85
// Metres left between bumpers when squeezing in, and seconds of closing speed.
const squeeze=1.1,margin=.55
const think=.3
// Between two cuts across the same player by one driver, seconds.
const spite=4

// Lines a van may take on a road, left to right.
export function linesOf(road:{w:number;lanes?:number;oneway?:boolean|number}){
  const count=road.lanes??Math.round(road.w/3.4)
  if(count<2||road.w/count<3.05)return
  if(!road.oneway&&count<4)return
  const all=Array.from({length:count},(_,i)=>road.w*((i+.5)/count-.5))
  return road.oneway?all:all.filter(way=>way>0)
}

const nearest=(lines:readonly number[],at:number)=>{
  let best=0
  for(let i=1;i<lines.length;i++)if(Math.abs(lines[i]-at)<Math.abs(lines[best]-at))best=i
  return best
}

// `lines` is undefined where the van must keep to its usual line. `home` is
// set before a bus stop, a turn or a narrower road: it dives for the kerb.
export function weave(w:Weave,van:Van,others:readonly Neighbour[],lines:readonly number[]|undefined,home:boolean,now:number){
  w.next=now+think
  const usual=van.limit*pace
  let want=usual
  for(const o of others)if(o.player&&o.speed>6&&o.along>-75){
    const past=-o.along-van.long-o.long
    // Behind or beside: get in front. In front: just ahead of the bonnet. Far
    // ahead: dawdle, looking for passengers, until the player catches up.
    if(past<squeeze+1)want=Math.max(want,Math.min(van.limit*topPace,o.speed+6))
    else if(past<14)want=Math.max(usual,Math.min(van.limit*topPace,o.speed+1.5))
    else want=Math.min(want,Math.max(8,o.speed*.8))
  }
  w.want=want
  if(!lines){w.way=undefined;return}
  const on=nearest(lines,van.own)
  // Half way across, stay with the new line unless somebody has filled it.
  let at=w.way===undefined?on:nearest(lines,w.way)
  if(at!==on&&(Math.abs(at-on)>1||others.some(o=>Math.abs(o.side-lines[at])<van.wide+o.wide+.2&&
    Math.abs(o.along)<van.long+o.long+(o.along>0&&van.speed<1.5?1.8:.3))))at=on
  // The speed a line promises, or undefined when somebody is in the way.
  const promise=(i:number)=>{
    const way=lines[i]
    if(way===undefined)return
    let best=want
    for(const o of others){
      if(Math.abs(o.side-way)>van.wide+o.wide+.2)continue
      const bumpers=Math.abs(o.along)-van.long-o.long
      if(o.along>0){
        if(i!==at&&bumpers<.6+Math.max(0,van.speed-o.speed)*.35+Math.max(0,5-van.speed))return
        best=Math.min(best,o.speed+Math.max(0,bumpers-2)/2.4)
      }else if(i!==at&&bumpers<squeeze+Math.max(0,o.speed-van.speed)*margin)return
    }
    return best
  }
  if(home){
    // Towards the kerb one line at a time.
    const next=Math.min(lines.length-1,at+1)
    if(next===at)w.way=undefined
    else w.way=promise(next)===undefined?lines[at]:next===lines.length-1?undefined:lines[next]
    return
  }
  const here=promise(at)!
  let best=here+1.2,way=at
  const player=others.find(o=>o.player&&o.speed>4&&o.along<-van.long-o.long-squeeze&&o.along>-22)
  for(const i of [at-1,at+1]){
    if(i<0||i>=lines.length)continue
    const cut=!!player&&now>=w.spare&&Math.abs(player.side-lines[i])<1.2&&Math.abs(player.side-lines[at])>1.2
    // An ordinary change waits a moment; a chance to cut somebody up does not.
    if(!cut&&now<w.keep)continue
    let gain=promise(i)
    if(gain===undefined)continue
    // A free line beyond the next one is worth crossing it.
    gain=Math.max(gain,(promise(2*i-at)??0)-1.5)
    if(cut)gain+=30
    if(gain<=best)continue
    best=gain;way=i
  }
  if(way!==at){
    w.keep=now+1.6
    if(best>want+10){w.spare=now+spite;w.honk=now+.9}
  }else if(here<usual-5&&now>=w.quiet){w.honk=now+.9;w.quiet=now+9}
  w.way=lines[way]
}
