import * as T from 'three'
import {Parts,skin,type V3} from './craftParts.ts'
import type {Craft} from './boatRoutes.ts'

// Low-poly vessels at the level of the moored launch in places/shore/fleet.ts.
// Proportions are typical of small river craft of the period, not a survey of
// particular boats, and carry no names, numbers or brands. y=0 is the waterline.
type Section=readonly [x:number,sheer:number,deck:number,chine:number,bilge:number,keel:number]
// Side planks from the sheer to the chine, then the bottom to the keel.
function hull(sections:readonly Section[],paint:Parts,trim:Parts,side:number,bottom:number,rail:number){
  for(const s of [-1,1]){
    paint.add(skin(sections.map(([x,y,w,c,b]):V3[]=>[[x,y,w*s],[x,(y+b)/2,(w*.56+c*.44)*s],[x,b,c*s]]),s<0),side)
    trim.add(skin(sections.map(([x,,,c,b,k]):V3[]=>[[x,b,c*s],[x,k,0]]),s<0),bottom)
    trim.add(skin(sections.map(([x,y,w]):V3[]=>[[x+.02,y+.045,w*s*1.02],[x+.02,y-.075,w*s*1.035]]),s<0),rail)
  }
  const [x,y,w,c,b,k]=sections[0]
  paint.add(skin([[[x,y,-w],[x,b,-c],[x,k,0]],[[x,y,w],[x,b,c],[x,k,0]]],true),side)
}
const deckOf=(sections:readonly Section[],drop=0)=>skin(sections.map(([x,y,w]):V3[]=>[[x,y-drop,-w],[x,y-drop,w]]),true)

// A seated person, facing forward. The colours stay in the vertex data.
export function rider(p:Parts,x:number,y:number,z:number,shirt:number,hair=0x3a2d22){
  p.box(0x34414f,x+.16,y+.07,z,.46,.15,.34).box(0x34414f,x+.37,y-.14,z,.14,.4,.32)
  p.add(new T.CylinderGeometry(.15,.19,.5,9).scale(.8,1,1.12).translate(x-.02,y+.36,z),shirt)
  for(const s of [-1,1])p.rod(shirt,[x,y+.52,z+s*.2],[x+.3,y+.33,z+s*.17],.052,5,.045)
  p.ball(0xd9a883,x+.03,y+.76,z,.2,.25,.19,10,7).ball(hair,x-.012,y+.81,z,.225,.2,.215,10,6)
}

const openBoat:Section[]=[
  [-2.34,.5,.78,.7,.02,-.17],[-1.5,.5,.84,.74,0,-.2],[-.4,.51,.86,.74,-.01,-.22],[.6,.545,.82,.66,.03,-.22],
  [1.35,.6,.66,.46,.11,-.18],[1.95,.665,.4,.22,.24,-.07],[2.3,.72,.14,.05,.42,.18],[2.42,.745,.02,.01,.55,.4]
]
export const helmSeat:V3=[-.34,.3,-.34]
// The runabout of the player and of the ambient loops: a riveted light hull
// with a foredeck, a raked screen, two benches and an outboard motor.
function motorboat(crew:boolean){
  const paint=new Parts(),trim=new Parts(),grey=0xb9bfc0,dark=0x24282c
  hull(openBoat,paint,trim,0xffffff,0x8f979a,0xdfe2de)
  // Foredeck and side decks around an open cockpit.
  paint.add(deckOf(openBoat.filter(s=>s[0]>.55)),0xffffff)
  for(const s of [-1,1]){
    paint.add(skin(openBoat.filter(o=>o[0]<.7).map(([x,y,w]):V3[]=>[[x,y,w*s],[x,y+.012,(w-.17)*s]]),s<0),0xffffff)
    trim.add(skin(openBoat.filter(o=>o[0]<.7).map(([x,y,w]):V3[]=>[[x,y+.012,(w-.17)*s],[x,.03,(w-.22)*s]]),s<0),grey)
    // Pressed spray rail along the topsides.
    trim.add(skin(openBoat.slice(0,7).map(([x,,w,c,b]):V3[]=>[[x,b+.14,(c*.7+w*.3+.012)*s],[x,b+.085,(c*.8+w*.2+.045)*s],[x,b+.05,(c*.86+w*.14)*s]]),s<0),0xe7e8e2)
  }
  trim.box(0x6d6a5f,-.85,.05,0,2.95,.05,1.24)
  trim.box(grey,.6,.29,0,.05,.5,1.33)
  for(const [x,back] of [[-.44,1],[-1.45,1]]){
    trim.box(0x7b3f2f,x+.05,.27,0,.42,.11,1.2).box(grey,x+.05,.13,0,.36,.2,1.12)
    if(back)trim.box(0x8d4a37,x-.19,.47,0,.09,.34,1.2,0,.16)
  }
  // Raked screen: two panes, a frame and a centre post.
  for(const s of [-1,1])trim.add(skin([[[.92,.57,.02*s],[.68,.93,.02*s]],[[.7,.57,.63*s],[.47,.9,.57*s]]],s>0),0x6f8d97)
    .rod(grey,[.92,.57,.0],[.7,.57,.63*s],.018,5).rod(0xe6e9e6,[.68,.935,0],[.47,.905,.57*s],.016,5)
    .rod(0xe6e9e6,[.7,.57,.63*s],[.47,.905,.57*s],.016,5)
  trim.add(new T.TorusGeometry(.155,.017,5,14).rotateY(Math.PI/2).rotateZ(.42).translate(.34,.67,-.34),dark)
  trim.rod(dark,[.58,.55,-.34],[.35,.67,-.34],.02,5)
  // Bow handrail, cleats and fenders on the shore side.
  for(const s of [-1,1])trim.rod(0xd8dcda,[1.2,.63,.52*s],[2.02,.83,.24*s],.013,4).rod(0xd8dcda,[2.02,.68,.3*s],[2.02,.83,.24*s],.013,4)
  trim.rod(0xd8dcda,[2.02,.83,-.24],[2.02,.83,.24],.013,4).box(dark,2.16,.735,0,.16,.04,.05)
  for(const x of [-1.6,.3])trim.add(new T.CapsuleGeometry(.065,.24,3,7).translate(x,.3,.93),0xd9d6c9)
  if(crew){rider(trim,-.4,.33,-.34,0x9c3b32);rider(trim,-1.42,.33,.2,0x3d5f7c,0x77603f);outboardParts(trim,outboardPivot)}
  return {paint:paint.merge(),trim:trim.merge()}
}
// The outboard turns with the helm on the player's boat, so it is separate.
// Its pivot is the transom clamp.
export const outboardPivot:V3=[-2.36,.5,0]
function outboardParts(p:Parts,[x,y,z]:V3){
  const cowl=0x2c3135
  p.add(new T.CapsuleGeometry(.155,.2,4,10).scale(1.18,1,1).rotateZ(.08).translate(x-.17,y+.29,z),cowl)
  p.box(0xc8ccca,x-.17,y+.25,z,.35,.05,.325).box(cowl,x-.16,y-.02,z,.17,.36,.12)
  p.box(0x51585c,x-.17,y-.42,z,.15,.5,.055).box(cowl,x-.17,y-.42,z,.36,.022,.2)
  p.add(new T.CapsuleGeometry(.05,.2,3,8).rotateZ(Math.PI/2).translate(x-.17,y-.63,z),cowl)
  p.box(0x51585c,x-.02,y+.02,z,.1,.2,.24)
}
export function outboard(){
  const p=new Parts()
  outboardParts(p,[0,0,0])
  p.rod(0x24282c,[-.02,.2,0],[.42,.27,0],.02,5)
  return p.merge()
}

const launchHull:Section[]=[
  [-12.9,1.45,2.05,1.75,.1,-.5],[-11.5,1.42,2.45,2.15,-.12,-.8],[-6,1.4,2.66,2.4,-.2,-.9],[1,1.42,2.7,2.4,-.2,-.9],
  [6,1.55,2.52,2,-.12,-.88],[9.3,1.8,1.86,1.12,.06,-.78],[11.6,2.06,.92,.4,.34,-.5],[12.75,2.24,.16,.06,.72,.1]
]
function railing(p:Parts,color:number,x0:number,x1:number,y:number,z:number,h=.9,step=1.6){
  const n=Math.max(1,Math.round((x1-x0)/step))
  for(const s of [-1,1]){
    for(let i=0;i<=n;i++)p.box(color,x0+(x1-x0)*i/n,y+h/2,z*s,.045,h,.045)
    for(const k of [.52,1])p.box(color,(x0+x1)/2,y+h*k,z*s,x1-x0,.05,.05)
  }
}
function launch(){
  const paint=new Parts(),trim=new Parts(),white=0xf1efe6,glass=0x223d4c,blue=0x2c7698
  hull(launchHull,paint,trim,0xffffff,0x7c3a2e,white)
  trim.add(deckOf(launchHull,.02),0x9a8f7c)
  // White boot line just above the water.
  for(const s of [-1,1])trim.add(skin(launchHull.map(([x,y,w,c,b]):V3[]=>{const k=(.34-b)/(y-b),z=(c+(w-c)*k+.03)*s;return [[x,.4,z],[x,.26,z]]}),s<0),white)
  // Saloon with a run of tall windows, then the open upper deck.
  trim.box(white,-2.2,2.42,0,14.6,2.05,4.3).box(white,-2.2,3.52,0,16.6,.16,4.95)
  for(let i=0;i<10;i++)trim.pair(glass,-8.6+i*1.42,2.66,2.16,1.06,1.02,.05)
  for(const x of [-9.52,5.12])trim.box(glass,x,2.6,.95,.05,1.05,1.1).box(glass,x,2.6,-.95,.05,1.05,1.1)
  trim.pair(blue,-2.2,1.78,2.17,14.4,.2,.04)
  railing(trim,white,-10.2,2.9,3.6,2.36,.95,1.9)
  for(let i=0;i<6;i++)trim.pair(0x9a6a3c,-9.2+i*1.75,3.98,1.18,.5,.08,1.5).pair(0x9a6a3c,-9.42+i*1.75,4.22,1.18,.06,.42,1.5)
  // Awning on posts.
  for(let i=0;i<5;i++)trim.pair(white,-9.6+i*2.75,4.7,2.15,.07,2.2,.07)
  trim.add(skin([-2.4,-1.3,0,1.3,2.4].map((z):V3[]=>[[-10,5.95-.055*z*z,z],[1.6,5.95-.055*z*z,z]])),blue)
  // Wheelhouse, funnel and mast.
  trim.box(white,4,4.6,0,2.7,2.05,3).box(white,3.95,5.7,0,3.3,.14,3.5)
  trim.box(glass,5.37,4.98,0,.05,.82,2.6).pair(glass,4.1,4.98,1.52,1.95,.8,.05)
  trim.rod(white,[3.2,5.7,0],[3,8,0],.07,6,.04).box(white,3.08,7.1,0,.07,.07,1.5)
  railing(trim,white,6.4,9.6,1.8,1.72,.85,1.6)
  railing(trim,white,-12.6,-10,1.45,2.05,.85,1.3)
  for(const s of [-1,1]){
    for(const x of [-6.4,.8])trim.add(new T.TorusGeometry(.33,.085,6,14).translate(x,4.1,2.42*s),0xe1582a)
    for(let i=0;i<5;i++)trim.add(new T.TorusGeometry(.32,.12,6,12).translate(-9+i*3.9,.86,2.78*s),0x232527)
  }
  // The national flag at the stern, as on the moored launch.
  trim.rod(white,[-12.7,1.45,0],[-13.1,3.7,0],.035,5).box(0x0869b6,-13.65,3.5,0,1.15,.36,.03).box(0xffcd27,-13.65,3.15,0,1.15,.36,.03)
  for(const [x,z,c] of [[-7.5,1.1,0xc7463c],[-5.8,-1.2,0x4d7fa6],[-4,1.2,0xe0c55a],[-.6,-1.1,0xe9e6dc]] as const)rider(trim,x,4,z,c)
  return {paint:paint.merge(),trim:trim.merge()}
}

const bargeHull:Section[]=[
  [-22.9,2.1,3.3,2.7,.3,-.9],[-20.5,1.7,4.2,3.9,-.4,-1.4],[-14,1.35,4.4,4.25,-.5,-1.5],[8,1.35,4.4,4.25,-.5,-1.5],
  [16,1.6,4.25,3.7,-.4,-1.45],[20,2.1,3.1,2,-.05,-1.2],[22.4,2.7,1.3,.5,.5,-.4],[22.9,2.85,.35,.12,.9,.2]
]
function barge(){
  const paint=new Parts(),trim=new Parts(),white=0xe9e6da,glass=0x25414f,steel=0x6c7377
  hull(bargeHull,paint,trim,0xffffff,0x6b3128,0x3a4146)
  trim.add(deckOf(bargeHull,.03),0x6e4a3f)
  // Two open holds of river sand behind raised coamings.
  for(const x of [-5.6,8.3]){
    trim.pair(steel,x,1.86,3.42,12.9,1.05,.14).box(steel,x-6.45,1.86,0,.14,1.05,6.9).box(steel,x+6.45,1.86,0,.14,1.05,6.9)
    const rows=[-6.3,-4.6,-2.6,0,2.4,4.5,6.3].map((d,i):V3[]=>[-3.3,-1.9,0,1.8,3.3].map((z,j):V3=>
      [x+d,2.05+1.25*Math.cos(d/6.3*1.35)*Math.cos(z/3.3*1.3)+.12*Math.sin(i*2.7+j*1.9),z]))
    trim.add(skin(rows,true),0xc9ae78)
    for(const d of [-3.2,0,3.2])trim.pair(steel,x+d,1.8,3.55,.16,.95,.12)
  }
  // Deckhouse and wheelhouse right aft.
  trim.box(white,-17.4,2.55,0,6.6,2.3,6.2).box(white,-17.4,3.75,0,7.3,.15,6.9)
  for(let i=0;i<4;i++)trim.pair(glass,-19.7+i*1.5,2.8,3.11,.72,.72,.05)
  trim.box(white,-16.4,4.85,0,3,2.15,4).box(white,-16.4,6,0,3.6,.15,4.6)
  trim.box(glass,-14.88,5.2,0,.05,.86,3.5).pair(glass,-16.4,5.2,2.01,2.3,.84,.05)
  trim.rod(steel,[-17.2,6,0],[-17.2,9.3,0],.09,6,.05).box(steel,-17.2,8.2,0,.08,.08,1.9)
  trim.add(new T.CylinderGeometry(.4,.46,1.7,10).translate(-19.6,4.6,1.7),0x373d41)
  trim.add(new T.CylinderGeometry(.42,.42,.3,10).translate(-19.6,5,1.7),0xb23a2c)
  railing(trim,white,-21.9,-14.3,1.75,3.75,.85,1.9)
  for(const s of [-1,1])trim.rod(steel,[17.4,2.1,3*s],[21.4,3.5,1.35*s],.035,4)
  trim.box(steel,18.4,2.35,0,1.3,.6,1.6).rod(steel,[21.2,2.6,0],[21.2,4.7,0],.05,5)
  return {paint:paint.merge(),trim:trim.merge()}
}

// Silhouettes beyond a couple of hundred metres: the hull and main volumes.
function distant(kind:Craft){
  const paint=new Parts(),trim=new Parts(),white=0xeceade,glass=0x35505e
  if(kind==='motorboat'){
    hull(openBoat.filter((_,i)=>i%2===0||i===7),paint,trim,0xffffff,0x8f979a,0xdfe2de)
    paint.add(deckOf(openBoat.filter((_,i)=>i%2===0||i===7),.04),0xd8d6cc)
    trim.box(0x2c3135,-2.52,.75,0,.4,.45,.34).box(0x8a4a3e,-.4,.75,-.3,.34,.7,.4).box(0x6f8d97,.62,.76,0,.2,.34,1.15)
  }else if(kind==='launch'){
    hull(launchHull.filter((_,i)=>i%2===0||i===7),paint,trim,0xffffff,0x7c3a2e,white)
    trim.box(white,-2.2,2.5,0,14.6,2.2,4.3).pair(glass,-2.2,2.7,2.16,13.6,.95,.03).box(0x2c7698,-4.2,5.75,0,11.6,.16,4.8)
    trim.box(white,4,4.7,0,2.7,2.2,3.1).box(glass,4,5,0,2.76,.7,3.16).pair(white,-4.2,4.7,2.1,11,.07,.07)
    trim.add(deckOf(launchHull.filter((_,i)=>i%2===0||i===7),.02),0x9a8f7c)
  }else{
    hull(bargeHull.filter((_,i)=>i%2===0||i===7),paint,trim,0xffffff,0x6b3128,0x3a4146)
    trim.add(deckOf(bargeHull.filter((_,i)=>i%2===0||i===7),.03),0x6e4a3f)
    for(const x of [-5.6,8.3])trim.box(0x6c7377,x,1.86,0,13,1.05,7).add(new T.ConeGeometry(1,1.3,8,1,true).scale(6,1,3.2).translate(x,3,0),0xc9ae78)
    trim.box(white,-17.4,2.55,0,6.6,2.4,6.2).box(white,-16.4,4.9,0,3,2.2,4).box(glass,-16.4,5.2,0,3.06,.8,4.06)
  }
  return {paint:paint.merge(),trim:trim.merge()}
}

export type BoatShape={paint:T.BufferGeometry;trim:T.BufferGeometry}
// The player's runabout comes without its crew and motor. Both are separate there.
export function boatShape(kind:Craft,far=false,crew=true):BoatShape{
  if(far)return distant(kind)
  return kind==='launch'?launch():kind==='barge'?barge():motorboat(crew)
}
