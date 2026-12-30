import {markDoor} from './doorways.ts'
import {krutLanding,krutDepth,krutStairs,krutCheek,riser,tread} from './entrances.ts'
import type {Face,Vertex} from './masonry.ts'
import type {Building,Elevation,Point} from './types.ts'
import {strip} from './fittings.ts'

type Lod=0|1|2
const steel=0x46413f
const concrete=0xaaa69e

// The 2014 photograph shows a metal hood below the rolled plinth.
// Keep both feet above local grade, especially on the two long sloping walls.
export function krutLight(f:Face,x:number,cap:number,height:Elevation,lod:Lod){
  const grade=Math.max(...[-.87,.87].map(k=>height(f.x+f.u*(x+k),f.z+f.v*(x+k))))
  const y=grade+.128,t=Math.min(cap-.24,y+.58)
  if(t-y<.33||lod===2)return
  const w=1.56,a=x-w/2,b=x+w/2
  f.panel(x,y-.036,w+.091,t-y+.07,.073,steel)
  f.pane(x,y,w,t-y,.081,5,0x606973)
  f.box(x,y-.125,w+.165,.127,.337,.39,concrete)
  for(const end of [a,b])f.box(end,y,.047,t-y,.127,.16,steel)
  const e=a-.099,h=b+.099,lip=t-.116
  f.poly([e,lip,.584],[h,lip,.584],[h,t+.07,.031],[e,t+.07,.031],0x827873)
  f.box(x,lip-.038,w+.203,.039,.589,.06,0x675750)
  if(lod)return
  for(let i=1;i<10;i++)f.box(a+i*w/10,y,.017,t-y,.13,.025,steel,true)
  for(const j of [.28,.7])f.box(x,y+(t-y)*j,w,.021,.143,.033,steel,true)
  for(const k of [a,b]){
    const low=y+.074
    f.poly([k-.014,low,.113],[k+.014,low,.113],[k+.014,lip+.03,.489],[k-.014,lip+.03,.489],steel)
    f.box(k-.02,y-.12,.12,.149,.363,.378,0x8c8578)
  }
  f.patina(x,y-.05,w+.307,t-y+.305,.059,2)
}

// Retain the original staircase axes used by the approach masks. Only the
// service door seen at No 3 is evidenced, the repeat spacing is procedural.
export function krutDoor(f:Face,x:number,y:number,lod:Lod){
  const foot=y+krutStairs*riser
  markDoor(f,'stair',x,foot)
  f.box(x,y,1.203,2.505,.123,.151,0xaea99c)
  f.box(x,foot,1.064,1.977,.14,.122,0x332f2d)
  f.panel(x,foot+.035,.98,1.903,.154,0x48454a)
  f.box(x,foot+1.98,1.184,.055,.198,.21,0x764934)
  if(lod===2)return
  for(let i=0;i<krutStairs;i++){
    f.box(x,y-.24,1.44,.24+riser*(krutStairs-i),krutLanding+tread*i,i?tread+.004:krutLanding+.03,i===3?0x8f8882:concrete)
  }
  for(const sign of [-1,1]){
    const side=x+sign*krutCheek
    f.box(side,y-.23,.159,1.113,krutDepth,krutDepth+.03,0xb3b2ab)
    f.box(side,y+.883,.172,.044,krutDepth+.011,krutDepth+.044,0x918e87)
  }
  if(lod)return
  f.box(x-.389,foot+.871,.07,.176,.218,.083,0x80796d)
  f.box(x-.37,foot+.996,.181,.026,.265,.078,0x928673)
  f.box(x+.464,foot+.294,.039,.129,.187,.062,steel)
  f.box(x+.464,foot+1.563,.039,.129,.187,.062,steel)
  for(const sign of [-1,1])f.patina(x+sign*.697,y+.77,.268,1.821,.068,1)
  f.patina(x-.19,foot+.035,.392,.217,.158,1)
}

function roll(f:Face,start:number,end:number,y:number){
  const point=(x:number,i:number):Vertex=>[x,y-.012+.104*Math.sin(i*Math.PI/8),.081+.104*Math.cos(i*Math.PI/8)]
  const tint=0xb8b4ac
  for(let i=-4;i<4;i++){
    const a=point(start,i),b=point(end,i),c=point(end,i+1),d=point(start,i+1)
    f.poly(a,b,c,d,tint)
    const lo:Vertex=[start,y-.012,.081],hi:Vertex=[end,y-.012,.081]
    f.poly(a,d,lo,lo,tint)
    f.poly(c,b,hi,hi,tint)
  }
}

export function krutLintel(f:Face,y:number,lod:Lod,doors:number[]){
  if(lod===2)return
  const w=f.length
  // Use the completed bays in wall order. Repeating their placement from
  // a nominal pitch would run the plinth through redistributed doorways.
  let start=0
  for(const x of [...doors,w+.61]){
    const end=x-.61,span=end-start,mid=start+span/2
    if(span>.01){
      f.box(mid,y-.117,span,.12,.119,.143,0x827a70)
      if(lod)f.box(mid,y-.077,span,.129,.17,.182,0xb8b4ac)
      else roll(f,start,end,y)
      if(!lod)f.box(mid,y-.196,span,.043,.088,.096,0x97968d)
    }
    start=x+.61
  }
  if(lod)return
  const rail=y+1.887
  f.box(w/2,rail,w,.072,.24,.075,0x7c4c37,true)
  const n=Math.max(1,Math.round(w/4.8))
  for(let i=0;i<n;i++){
    const x=(i+.16)*w/n
    if(doors.some(at=>Math.abs(at-x)<1.49))continue
    f.box(x,rail-.04,.062,.14,.246,.254,steel)
    if(i%4===3){
      f.box(x+.319,rail-.642,.055,.665,.171,.066,0x754a38,true)
      strip(f,x+.325,rail-.639,x+.126,rail-.703,.157,.055,0x754a38)
    }
  }
}

// The northern block has no mapped door. Centre one on the recessed wall
// facing the service lane. An actual doorway always supersedes this fit.
export function krutRecess(b:Building):Point[]|undefined{
  if(b.id!==118587608||b.number!=='3-А'||b.p.length!==12||b.entrances?.length)return
  const [[x,z],[a,c]]=[b.p[2],b.p[3]]
  if(Math.hypot(x-109.07,z+322.9)>.2||Math.hypot(a-118.3,c+334.75)>.2)return
  return [[(x+a)/2,(z+c)/2]]
}

// No 3-A has no tenant assignment by doorway. Keep both steel leaves unbranded.
export function krutYardEntry(f:Face,x:number,y:number,lod:Lod){
  markDoor(f,'stair',x,y)
  f.box(x,y-.018,1.991,2.46,.156,.18,0x8f8375)
  f.pane(x,y+.117,1.704,2.232,.193,12,0xbecbc5)
  f.box(x,y-.22,2.141,.318,.79,.83,0x938b81)
  f.box(x,y+2.519,2.61,.083,1.129,1.164,0x527274)
  if(lod===2)return
  const frame=0x435956
  for(const t of [-1,0,1])f.box(x+t*.838,y+.109,.059,2.256,.233,.073,frame)
  for(const t of [.129,.81,2.05,2.339])f.box(x,y+t,1.717,.054,.243,.081,frame)
  for(const t of [-1,1]){
    const leaf=x+t*.423
    f.panel(leaf,y+.167,.769,.625,.212,0x465d5b)
    f.box(x+t*1.051,y+2.45,.041,.082,1.07,1.108,frame)
    f.box(x+t*.117,y+.962,.035,.301,.281,.056,0xc0af8c)
  }
  if(lod)return
  for(let i=-8;i<=8;i++)f.box(x+i*.15,y+2.602,.029,.031,1.098,1.119,0x56736e)
  f.box(x,y+2.497,2.63,.083,1.144,.058,frame)
  f.box(x,y+2.411,.324,.077,.312,.182,0xd8d0a7)
  f.box(x+1.178,y+1.224,.188,.337,.14,.173,0x483f39)
  for(let i=0;i<4;i++)f.panel(x+1.178,y+1.275+i*.056,.129,.013,.153,0x8c8a80)
  f.patina(x-1.115,y+.03,.468,1.161,.062,3)
}
