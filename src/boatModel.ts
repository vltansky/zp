import * as T from 'three'
import {Parts,rider,skin,type V3} from './craftParts.ts'
import {finish} from './startupWork.ts'
import type {Craft} from './boatRoutes.ts'

// Vessels of the river. Proportions are typical of small river craft of the
// period, not a survey of particular boats, and carry no names, numbers or
// brands. y=0 is the waterline. The paint mesh takes the colour of the boat.
type Section=readonly [x:number,sheer:number,deck:number,chine:number,bilge:number,keel:number]
type HullTones={side?:'hull'|'rust';bottom:number;rail:number;railLook?:'paint'|'rubber'|'steel';lip?:number}

// Smooth sections between the given ones, so the sheer and the bow curve.
function fair(sections:readonly Section[],steps:number):Section[]{
  const out:Section[]=[],n=sections.length
  for(let i=0;i+1<n;i++)for(let k=0;k<steps;k++){
    const t=k/steps,[a,b,c,d]=[sections[Math.max(0,i-1)],sections[i],sections[i+1],sections[Math.min(n-1,i+2)]],run=c[0]-b[0]
    const at=(j:number)=>{
      if(j===0)return b[0]+run*t
      const slope=(p:Section,q:Section)=>(q[j]-p[j])/(q[0]-p[0]||1)*run
      // Clamp the tangents so a straight side never bulges.
      const one=c[j]-b[j],fit=(m:number)=>one===0||m*one<0?0:Math.sign(m)*Math.min(Math.abs(m),3*Math.abs(one))
      const m=fit(slope(a,c)),q=fit(slope(b,d))
      return b[j]*(2*t**3-3*t*t+1)+m*(t**3-2*t*t+t)+c[j]*(3*t*t-2*t**3)+q*(t**3-t*t)
    }
    out.push([at(0),at(1),at(2),at(3),at(4),at(5)])
  }
  return [...out,sections[n-1]]
}
// A point on the topsides: 0 at the sheer, 1 at the chine, with some flare.
const side=([x,y,w,c,b]:Section,t:number,s:number,out=0):V3=>
  [x,y+(b-y)*t,(w+(c-w)*(t*t*.35+t*.65)+out)*s]
const between=(sections:readonly Section[],x:number):Section=>{
  const i=Math.max(0,Math.min(sections.length-2,sections.findIndex(s=>s[0]>x)-1)),a=sections[i],b=sections[i+1],t=(x-a[0])/(b[0]-a[0])
  return a.map((v,j)=>v+(b[j]-v)*t) as unknown as Section
}

// Side planks from the sheer to the chine, then the bottom to the keel.
function hull(sections:readonly Section[],paint:Parts,trim:Parts,{side:look='hull',bottom,rail,railLook='paint',lip:size=1}:HullTones,fine=true){
  paint.as(look);trim.as(look)
  const rows=fine?[0,.3,.62,1]:[0,1]
  for(const s of [-1,1]){
    paint.add(skin(sections.map(p=>rows.map(t=>side(p,t,s))),s<0),0xffffff)
    trim.as(look).add(skin(sections.map(([x,,,c,b,k]):V3[]=>[[x,b,c*s],[x,k,0]]),s<0),bottom)
    // A half-round rubbing strake under the deck edge.
    trim.as(railLook)
    const lip=fine?[[.045,-.02],[.035,.06],[-.02,.1],[-.075,.06],[-.09,-.02]]:[[.045,.05],[-.075,.07]]
    trim.add(skin(sections.map(([x,y,w]):V3[]=>lip.map(([h,k]):V3=>[x+.02,y+h*size,Math.max(0,w+k*size)*s])),s<0),rail)
  }
  // The transom shares its edges with both sides.
  const o=sections[0],[x,,,,,k]=o
  paint.add(skin(rows.map(t=>[side(o,t,-1),side(o,t,1)]),true),0xffffff)
  paint.add(skin([[side(o,1,-1),side(o,1,1)],[[x,k,0],[x,k,0]]],true),0xffffff)
  // And the blunt stem closes the bow.
  const e=sections[sections.length-1]
  paint.add(skin([...rows.map(t=>[side(e,t,-1),side(e,t,1)]),[[e[0],e[5],0],[e[0],e[5],0]]]),0xffffff)
}
const deckOf=(sections:readonly Section[],drop=0)=>skin(sections.map(([x,y,w]):V3[]=>[[x,y-drop,-w],[x,y-drop,w]]))
// A painted band on the topsides that follows the sheer.
function band(p:Parts,sections:readonly Section[],color:number,from:number,to:number,out=.008){
  for(const s of [-1,1])p.add(skin(sections.map(o=>[side(o,from,s,out),side(o,to,s,out)]),s<0),color)
}

const openBoat:Section[]=[
  [-2.34,.5,.78,.7,.02,-.17],[-1.5,.5,.84,.74,0,-.2],[-.4,.51,.86,.74,-.01,-.22],[.6,.545,.82,.66,.03,-.22],
  [1.35,.6,.66,.46,.11,-.18],[1.95,.665,.4,.22,.24,-.07],[2.3,.72,.14,.05,.42,.18],[2.42,.745,.02,.01,.55,.4]
]
export const helmSeat:V3=[-.34,.3,-.34]
// The runabout of the player and of the ambient loops: a riveted light hull
// with a foredeck, a clear raked screen, two benches and an outboard motor.
function *motorboat(crew:boolean):Generator<void,BoatShape>{
  const paint=new Parts(),trim=new Parts(),glass=new Parts(),grey=0xa9b0b1,dark=0x1d2022,cream=0xd9d4c4,seat=0x7a3b2b
  const fine=fair(openBoat,3),cockpit=fine.filter(s=>s[0]<.7)
  hull(fine,paint,trim,{bottom:0x767f83,rail:0x22262a,railLook:'rubber',lip:.5})
  // Foredeck and side decks around an open cockpit.
  paint.as('hull').add(deckOf(fine.filter(s=>s[0]>.55)),0xffffff)
  // White flash along the topsides and a polished stem.
  trim.as('paint');band(trim,fine.slice(0,-2),0xe9e8e0,.2,.34)
  trim.as('chrome').tube(0xd8dcdc,[[2.32,.36,0],[2.43,.55,0],[2.45,.75,0],[2.36,.775,0]],.013,6,8)
  for(const s of [-1,1]){
    paint.add(skin(cockpit.map(([x,y,w]):V3[]=>[[x,y,w*s],[x,y+.012,(w-.17)*s]]),s>0),0xffffff)
    trim.as('interior').add(skin(cockpit.map(([x,y,w]):V3[]=>[[x,y+.012,(w-.17)*s],[x,.03,(w-.22)*s]]),s>0),grey)
    // Rolled coaming around the cockpit and two pressed spray rails.
    trim.as('vinyl').tube(0x2a2523,cockpit.filter((_,i)=>i%2===0).map(([x,y,w]):V3=>[x,y+.022,(w-.17)*s]),.018,6,10)
    for(const [t,k] of [[.62,.03],[.86,.042]])trim.as('alloy').add(skin(fine.slice(0,-3).map(o=>[side(o,t-.05,s,.002),side(o,t,s,k),side(o,t+.035,s,.002)]),s<0),0xc4c9c8)
    // Ribs inside, below the side decks.
    trim.as('interior')
    for(const x of [-1.95,-1.05,-.05,.4])trim.box(0x8f9798,x,.28,(between(fine,x)[2]-.205)*s,.035,.46,.03)
  }
  yield
  // Slatted floor, bulkhead, dashboard.
  trim.as('planks').box(0x8a6a45,-.85,.05,0,2.95,.05,1.24)
  trim.as('interior').box(grey,.6,.29,0,.05,.5,1.3)
  trim.as('vinyl').soft(0x26221f,.53,.57,0,.14,.13,1.2,.04,-.25)
  for(const [z,r] of [[-.45,.036],[-.36,.045],[-.26,.036]]){
    trim.as('chrome').add(new T.TorusGeometry(r,.006,5,14).rotateY(-Math.PI/2).rotateZ(-.25).translate(.458,.585,z),0xd8dcdc)
    trim.as('dial').add(new T.CircleGeometry(r,12).rotateY(-Math.PI/2).rotateZ(-.25).translate(.457,.585,z),0xc8c9ba)
  }
  // Two upholstered benches on painted boxes. The front one has a back.
  for(const [x,back] of [[-.44,1],[-1.45,1]]){
    trim.as('interior').box(grey,x+.05,.13,0,.36,.2,1.12)
    trim.as('vinyl')
    for(const s of [-1,1]){
      trim.soft(seat,x+.05,.285,.3*s,.44,.12,.595,.045)
      if(back)trim.soft(seat,x-.2,.49,.3*s,.09,.34,.595,.04,.16).soft(cream,x-.232,.625,.3*s,.095,.065,.597,.03,.16)
    }
  }
  yield
  // Raked screen: two clear panes in a polished frame with side braces.
  trim.as('chrome')
  for(const s of [-1,1]){
    glass.add(skin([[[.92,.57,.01*s],[.68,.93,.01*s]],[[.7,.57,.63*s],[.47,.9,.57*s]]],s>0),0xffffff)
    glass.add(skin([[[.7,.57,.63*s],[.47,.9,.57*s]],[[.2,.57,.71*s],[.22,.78,.655*s]]],s>0),0xffffff)
    trim.rod(0xd8dcdc,[.92,.575,0],[.7,.575,.63*s],.014,6).rod(0xd8dcdc,[.68,.935,0],[.47,.905,.57*s],.014,6)
      .rod(0xd8dcdc,[.7,.57,.63*s],[.47,.905,.57*s],.014,6).rod(0xd8dcdc,[.47,.905,.57*s],[.22,.785,.655*s],.012,6)
      .rod(0xd8dcdc,[.22,.785,.655*s],[.2,.55,.71*s],.012,6)
  }
  trim.rod(0xd8dcdc,[.92,.57,0],[.68,.935,0],.014,6)
  // Wheel with three spokes and a boss, throttle beside the seat.
  const wheel=(g:T.BufferGeometry,color:number)=>trim.add(g.rotateY(Math.PI/2).rotateZ(.42).translate(.34,.67,-.34),color)
  trim.as('plastic');wheel(new T.TorusGeometry(.155,.015,7,24),dark)
  trim.as('chrome')
  for(let k=0;k<3;k++)wheel(new T.BoxGeometry(.018,.15,.008).translate(0,.075,0).rotateZ(Math.PI/2+k*2*Math.PI/3),0xd0d4d4)
  trim.as('plastic').rod(dark,[.52,.59,-.34],[.33,.665,-.34],.026,8)
  trim.soft(dark,-.05,.52,-.66,.12,.1,.05,.015,0,1).as('chrome').rod(0xd0d4d4,[-.05,.55,-.64],[.02,.69,-.63],.009,6).as('rubber').ball(0x8c1d17,.022,.7,-.63,.04,.04,.04,8,6)
  yield
  // Bow rail, cleats, anchor well, a coiled line and the fenders.
  trim.as('chrome').tube(0xd8dcda,[[1.12,.6,.57],[1.3,.78,.5],[1.95,.86,.3],[2.24,.87,0],[1.95,.86,-.3],[1.3,.78,-.5],[1.12,.6,-.57]],.012,6,26)
  for(const s of [-1,1])trim.rod(0xd8dcda,[1.72,.65,.44*s],[1.72,.83,.38*s],.01,5).rod(0xd8dcda,[2.14,.7,.2*s],[2.14,.868,.17*s],.01,5)
  for(const [x,z] of [[2.05,0],[-2.14,.7],[-2.14,-.7]]){
    const y=between(fine,x)[1]
    trim.rod(0xc7cccb,[x-.075,y+.045,z],[x+.075,y+.045,z],.012,6).rod(0xc7cccb,[x,y,z],[x,y+.045,z],.014,6)
  }
  trim.as('cloth')
  for(let k=0;k<3;k++)trim.ring(0xb9a67d,1.45,.625+k*.022,0,'y',.13-k*.012,.013,14,5)
  for(const [x,z] of [[-1.6,.93],[.3,.955]]){
    trim.as('plastic').add(new T.CapsuleGeometry(.065,.24,4,10).translate(x,.28,z),0xe2dfd2).as('rubber').rod(0x2a4a63,[x,.44,z],[x,.49,z],.03,8)
    trim.as('cloth').tube(0xb9a67d,[[x,.48,z],[x,.55,z-.06],[x+.02,.53,z-.16]],.008,5,5)
  }
  // Fuel tank with its hose, a life jacket and the stern light mast.
  trim.as('paint').soft(0xa3261c,-2.02,.2,-.38,.3,.22,.42,.05).as('plastic').rod(dark,[-2.02,.3,-.38],[-2.02,.35,-.38],.035,10)
  trim.as('rubber').tube(dark,[[-2.0,.32,-.3],[-2.1,.42,-.12],[-2.3,.5,-.08]],.01,5,6)
  trim.as('cloth').soft(0xd8551f,-2.05,.17,.3,.34,.14,.4,.06)
  trim.as('chrome').rod(0xd0d4d4,[-2.3,.5,-.45],[-2.3,1.06,-.45],.01,6).as('lens').ball(0xe8e7dc,-2.3,1.09,-.45,.05,.07,.05,8,6)
  for(const s of [-1,1])trim.as('lens').ball(s<0?0xa01310:0x0b7c3a,1.92,.72,.33*s,.09,.05,.05,8,6)
  if(crew){
    rider(trim,-.4,.33,-.34,0x9c3b32);rider(trim,-1.42,.33,.2,0x3d5f7c,0x77603f,0x4b4438)
    outboardParts(trim,outboardPivot)
  }
  return {paint:paint.merge(),trim:trim.merge(),glass:glass.merge()}
}
// The outboard turns with the helm on the player's boat, so it is separate.
// Its pivot is the transom clamp.
export const outboardPivot:V3=[-2.36,.5,0]
function outboardParts(p:Parts,[x,y,z]:V3){
  const cowl=0x1d2226,leg=0x4a5155
  // Cowl in two shells with a silver waist and a rear air intake.
  p.as('paint').soft(cowl,x-.17,y+.36,z,.42,.28,.31,.1,.06,4).soft(cowl,x-.17,y+.17,z,.36,.16,.27,.06,0,3)
  p.as('chrome').soft(0xc8ccca,x-.17,y+.245,z,.405,.022,.3,.01,0,1)
  p.as('paint').pair(0xa8231a,x-.17,y+.37,z+.155,.24,.025,.004)
  p.as('soot').box(0x07090a,x-.378,y+.38,z,.01,.07,.16)
  p.as('paint').soft(leg,x-.17,y-.04,z,.17,.3,.13,.04).soft(leg,x-.18,y-.36,z,.16,.44,.055,.025)
  p.soft(leg,x-.2,y-.42,z,.36,.016,.2,.007,0,1)
  // Gear case, skeg and a three-blade propeller.
  p.turn(leg,x-.36,y-.63,z,'x',[[0,.38],[.03,.35],[.05,.26],[.052,.08],[.04,0]],12).box(leg,x-.2,y-.74,z,.13,.16,.014,0,-.12)
  p.as('alloy').turn(0x9aa1a1,x-.45,y-.63,z,'x',[[0,-.02],[.03,0],[.04,.09]],10)
  for(let k=0;k<3;k++)p.add(new T.CircleGeometry(.075,8).scale(.7,1,1).translate(0,.095,0).rotateY(.95).rotateX(k*2*Math.PI/3).translate(x-.41,y-.63,z),0x9aa1a1)
  // Transom bracket with two clamp screws.
  p.as('alloy').box(0x7d8588,x-.05,y-.02,z,.05,.28,.24)
  for(const s of [-1,1])p.box(0x7d8588,x+.03,y+.05,z+s*.09,.14,.035,.03).rod(0x7d8588,[x+.03,y-.06,z+s*.09],[x+.12,y-.06,z+s*.09],.012,6).rod(0x7d8588,[x+.12,y-.1,z+s*.09],[x+.12,y-.02,z+s*.09],.009,5)
}
export function outboard(){
  const p=new Parts()
  outboardParts(p,[0,0,0])
  p.as('steel').rod(0x4a5155,[-.02,.2,0],[.28,.27,0],.016,7).as('rubber').rod(0x15181a,[.28,.27,0],[.42,.3,0],.024,8)
  return p.merge()
}

const launchHull:Section[]=[
  [-12.9,1.45,2.05,1.75,.1,-.5],[-11.5,1.42,2.45,2.15,-.12,-.8],[-6,1.4,2.66,2.4,-.2,-.9],[1,1.42,2.7,2.4,-.2,-.9],
  [6,1.55,2.52,2,-.12,-.88],[9.3,1.8,1.86,1.12,.06,-.78],[11.6,2.06,.92,.4,.34,-.5],[12.75,2.24,.16,.06,.72,.1]
]
// Round rails on round posts. `edge` bends the run along a deck edge.
function railing(p:Parts,color:number,x0:number,x1:number,y:number,edge:number|((x:number)=>number),h=.9,step=1.6){
  const n=Math.max(1,Math.round((x1-x0)/step)),at=(x:number)=>typeof edge==='number'?edge:edge(x)
  p.as('paint')
  for(const s of [-1,1])for(let i=0;i<=n;i++){
    const x=x0+(x1-x0)*i/n,z=at(x)*s
    p.rod(color,[x,y,z],[x,y+h,z],.022,5,.022,true)
    if(i<n){const q=x0+(x1-x0)*(i+1)/n;for(const k of [.36,.68,1])p.rod(color,[x,y+h*k,z],[q,y+h*k,at(q)*s],k===1?.027:.016,5,k===1?.027:.016,true)}
  }
}
// A window: the lit pane, a raised frame and a drip rail above.
function windows(p:Parts,frame:number,x:number,y:number,z:number,w:number,h:number){
  for(const s of [-1,1]){
    p.as('pane').box(0x22363d,x,y,z*s,w,h,.03).as('rubber')
    for(const k of [-1,1])p.box(0x191d1f,x,y+k*(h/2+.012),(z+.012)*s,w+.05,.03,.04).box(0x191d1f,x+k*(w/2+.012),y,(z+.012)*s,.03,h,.04)
    p.as('paint').box(frame,x,y+h/2+.055,(z+.03)*s,w+.12,.02,.07)
  }
}
// The same across the boat, on a front or a rear wall.
function port(p:Parts,x:number,y:number,z:number,h:number,w:number){
  p.as('pane').box(0x22363d,x,y,z,.03,h,w).as('rubber')
  for(const k of [-1,1])p.box(0x191d1f,x,y+k*(h/2+.012),z,.05,.03,w+.05).box(0x191d1f,x,y,z+k*(w/2+.012),.05,h,.03)
}
function lifebuoy(p:Parts,x:number,y:number,z:number,r=.33){
  p.as('plastic').ring(0xd9491c,x,y,z,'z',r,.075,20,7)
  for(let k=0;k<4;k++)p.add(new T.CylinderGeometry(.08,.08,.12,8,1,true).translate(r,0,0).rotateZ(k*Math.PI/2+Math.PI/4).translate(x,y,z),0xe8e6dc)
}
function bollard(p:Parts,x:number,y:number,z:number,k=1){
  p.as('steel').box(0x33393d,x,y+.02*k,z,.5*k,.04*k,.2*k)
  for(const s of [-1,1])p.turn(0x33393d,x+.14*k*s,y,z,'y',[[.055*k,.03*k],[.05*k,.24*k],[.075*k,.27*k],[.07*k,.31*k],[0,.32*k]],10)
}
function tyreFender(p:Parts,x:number,y:number,z:number,r=.32){
  p.as('rubber').ring(0x18191a,x,y,z,'z',r,.115,16,7)
  p.as('steel').rod(0x5a5148,[x,y+r,z],[x,y+r+.42,z-Math.sign(z)*.06],.014,4)
}
// A flag of two bands with a wave that grows outward.
function flag(p:Parts,x:number,y:number,w:number,h:number){
  p.as('cloth')
  for(const [k,color] of [[0,0x0f5aa8],[1,0xf2c21c]])p.add(skin(Array.from({length:9},(_,i)=>[0,.5,1].map((v):V3=>
    [x-w*i/8,y-h*(k+v)/2-.05*w*(i/8)**2,.09*(i/8)*Math.sin(i*1.25+v*.5+k*.5)]))),color)
}
function bench(p:Parts,x:number,y:number,z:number,w:number){
  p.as('wood')
  for(let i=0;i<4;i++)p.box(0x9a6636,x-.2+i*.125,y+.42,z,.105,.03,w)
  for(let i=0;i<3;i++)p.box(0x9a6636,x-.31-i*.02,y+.56+i*.12,z,.028,.09,w)
  p.as('steel')
  for(const s of [-1,1])p.box(0x4d5659,x-.02,y+.2,z+s*w*.38,.36,.4,.035).box(0x4d5659,x-.27,y+.62,z+s*w*.38,.035,.42,.035,0,.12)
}
function radar(p:Parts,x:number,y:number,w:number){
  p.as('paint').turn(0xdedcd2,x,y,0,'y',[[.16,0],[.17,.12],[.1,.2],[0,.2]],12).soft(0xe9e7de,x,y+.27,0,.14,.12,w,.04,0,1)
}
const outline=(sections:readonly Section[],inset:number)=>(x:number)=>between(sections,x)[2]-inset

function *launch():Generator<void,BoatShape>{
  const paint=new Parts(),trim=new Parts(),white=0xe6e3d8,blue=0x24638a
  const fine=fair(launchHull,3)
  hull(fine,paint,trim,{bottom:0x6d3226,rail:white})
  trim.as('planks').add(deckOf(fine,.02),0xa58f6d)
  // White boot line above the water and a thin line under the strake.
  trim.as('hull')
  for(const s of [-1,1])trim.add(skin(fine.map((o):V3[]=>[side(o,(o[1]-.42)/(o[1]-o[4]),s,.012),side(o,(o[1]-.28)/(o[1]-o[4]),s,.012)]),s<0),white)
  trim.as('paint');band(trim,fine,white,.13,.17)
  yield
  // Portholes, bow anchor, bulwark at the stem, bollards.
  for(const x of [-10.6,7.2,8.3])for(const s of [-1,1]){
    const [,,z]=side(between(fine,x),.42,s,.01),y=side(between(fine,x),.42,s)[1]
    trim.as('chrome').ring(0xb99a5b,x,y,z,'z',.15,.025,14,5).as('pane').add(new T.CircleGeometry(.14,14).rotateY(s>0?0:Math.PI).translate(x,y,z+.012*s),0x22363d)
  }
  trim.as('steel')
  for(const s of [-1,1]){
    const [ax,ay,az]=side(between(fine,11.2),.4,s,.05)
    trim.rod(0x2c3235,[ax,ay+.3,az],[ax-.05,ay-.24,az-.05*s],.04,7).rod(0x2c3235,[ax-.3,ay-.16,az+.02*s],[ax-.05,ay-.28,az-.05*s],.045,6,.03).rod(0x2c3235,[ax+.2,ay-.14,az-.1*s],[ax-.05,ay-.28,az-.05*s],.045,6,.03)
    bollard(trim,10.6,1.96,.62*s,.8);bollard(trim,-11.8,1.44,1.75*s,.8);trim.as('steel')
  }
  yield
  // Saloon: rounded corners, a run of tall framed windows, a sheer band.
  trim.as('paint').soft(white,-2.2,2.42,0,14.6,2.05,4.3,.22,0,3).soft(white,-2.2,3.52,0,16.6,.16,4.95,.07,0,2)
  trim.as('planks').box(0x8d8879,-2.2,3.605,0,16.3,.012,4.7)
  for(let i=0;i<10;i++)windows(trim,white,-8.6+i*1.42,2.66,2.15,1.06,1.02)
  for(const [x,s] of [[-9.51,-1],[5.11,1]])for(const z of [-1.35,1.35])port(trim,x+.005*s,2.6,z,1.02,.86)
  trim.as('paint').pair(blue,-2.2,1.78,2.158,14.1,.2,.02).pair(blue,-2.2,3.37,2.158,14.1,.07,.02)
  yield
  // Saloon doors fore and aft with a brass handle.
  for(const x of [-9.52,5.12]){
    trim.as('wood').soft(0x7a4b28,x,2.42,0,.06,1.86,.86,.02,0,1).as('chrome').rod(0xc9a55c,[x+.05*Math.sign(x),2.35,.32],[x+.05*Math.sign(x),2.6,.32],.018,6)
    trim.as('pane').box(0x22363d,x+.032*Math.sign(x),2.86,0,.01,.6,.55)
  }
  railing(trim,white,-10.2,2.9,3.6,2.36,.95,1.64)
  for(let i=0;i<6;i++)for(const s of [-1,1])bench(trim,-9.2+i*1.75,3.6,1.18*s,1.5)
  yield
  // Awning on posts: ribs below, a scalloped valance along the edges.
  trim.as('paint')
  for(let i=0;i<5;i++)for(const s of [-1,1])trim.rod(white,[-9.6+i*2.75,3.6,2.15*s],[-9.6+i*2.75,5.78,2.15*s],.032,7,.032,true)
  for(let i=0;i<5;i++)trim.tube(white,[-2.3,-1.2,0,1.2,2.3].map((z):V3=>[-9.6+i*2.75,5.91-.055*z*z,z]),.024,5,8)
  trim.as('cloth').add(skin(Array.from({length:12},(_,i)=>[-2.4,-1.6,-.8,0,.8,1.6,2.4].map((z):V3=>[-10+i*11.6/11,5.95-.055*z*z-.018*Math.sin(i*Math.PI/11*4)**2,z]))),0x2b6d95)
  for(const s of [-1,1])trim.add(skin(Array.from({length:47},(_,i):V3[]=>[[-10+i*11.6/46,5.635,2.4*s],[-10+i*11.6/46,5.44+.07*Math.abs(Math.cos(i*Math.PI/4)),2.42*s]])),0xe3e1d6)
  yield
  // Wheelhouse with raked visor, searchlight, horn, radar and mast.
  trim.as('paint').soft(white,4,4.6,0,2.7,2.05,3,.16,0,3).soft(white,3.95,5.7,0,3.3,.13,3.5,.06,0,2).box(blue,4,4.34,0,2.72,.06,3.02)
  for(const z of [-.88,0,.88])port(trim,5.355,4.98,z,.82,.78)
  for(const x of [3.55,4.65])windows(trim,white,x,4.98,1.5,.9,.8)
  port(trim,2.645,4.98,.7,.7,.9)
  trim.as('chrome').turn(0xcfd3d2,4.9,5.95,.9,'x',[[0,-.16],[.12,-.12],[.15,.1]],14).as('lens').turn(0xe4e6df,4.9,5.95,.9,'x',[[.145,.09],[0,.12]],14).as('steel').rod(0x5d6568,[4.9,5.75,.9],[4.9,5.85,.9],.03,6)
  trim.as('chrome').turn(0xcfb067,4.7,5.88,-.9,'x',[[.03,-.2],[.035,.1],[.1,.3]],12)
  radar(trim,3.9,5.76,1.4)
  trim.as('paint').rod(white,[3.2,5.7,0],[3,8,0],.07,9,.035).rod(white,[3.08,7.1,-.75],[3.08,7.1,.75],.03,6).rod(white,[3.12,6.7,-.45],[3.12,6.7,.45],.025,6)
  trim.as('steel').rod(0x30373a,[2.98,8,0],[2.95,9.1,0],.012,4,.006)
  for(const s of [-1,1])trim.rod(0x30373a,[3.05,7.5,0],[2.4,5.76,1.6*s],.008,4)
  for(const s of [-1,1])trim.as('lens').ball(s<0?0xa01310:0x0b7c3a,4,5.2,1.62*s,.2,.17,.13,8,6)
  yield
  railing(trim,white,6.4,11.4,1.68,outline(fine,.12),.85,1.25)
  railing(trim,white,-12.7,-10,1.44,outline(fine,.12),.85,1.35)
  yield
  // Ladder to the upper deck, a deck chest, a coiled hawser on the foredeck.
  trim.as('steel')
  for(const s of [-.28,.28])trim.rod(0xb9beba,[-11.1,1.44,.9+s],[-10.3,3.62,.9+s],.03,6)
  for(let k=1;k<8;k++)trim.box(0xb9beba,-11.1+k*.1,1.44+k*.272,.9,.17,.025,.54)
  trim.as('paint').soft(white,6.9,1.92,0,.7,.5,1.4,.05,0,1).as('cloth')
  for(let k=0;k<4;k++)trim.ring(0xb39d70,9.2,1.86+k*.045,0,'y',.34-k*.02,.035,16,5)
  for(const s of [-1,1]){
    for(const x of [-6.4,.8])lifebuoy(trim,x,4.12,2.43*s)
    for(let i=0;i<5;i++)tyreFender(trim,-9+i*3.9,.86,2.76*s)
  }
  yield
  // The national flag at the stern, as on the moored launch.
  trim.as('paint').rod(white,[-12.7,1.45,0],[-13.1,3.75,0],.032,7,.022)
  flag(trim,-13.08,3.68,1.15,.74)
  for(const [x,z,c,h,t] of [[-7.45,1.1,0xb63e35,0x3a2d22,0x34414f],[-5.7,-1.2,0x4d7fa6,0x15110f,0x6d6252],[-3.95,1.2,0xd9bb50,0x7c6242,0x2f3a48],[-2.2,-.9,0x5a7d59,0x9b9489,0x3b3a3a],[-.45,-1.1,0xdcd8cc,0x3a2d22,0x34414f]] as const)rider(trim,x,4.02,z,c,h,t)
  yield
  return {paint:paint.merge(),trim:trim.merge()}
}

const bargeHull:Section[]=[
  [-22.9,2.1,3.3,2.7,.3,-.9],[-20.5,1.7,4.2,3.9,-.4,-1.4],[-14,1.35,4.4,4.25,-.5,-1.5],[8,1.35,4.4,4.25,-.5,-1.5],
  [16,1.6,4.25,3.7,-.4,-1.45],[20,2.1,3.1,2,-.05,-1.2],[22.4,2.7,1.3,.5,.5,-.4],[22.9,2.85,.35,.12,.9,.2]
]
function *barge():Generator<void,BoatShape>{
  const paint=new Parts(),trim=new Parts(),white=0xdedacb,steel=0x59636a
  const fine=fair(bargeHull,3)
  hull(fine,paint,trim,{side:'rust',bottom:0x5e2b22,rail:0x2c3236,railLook:'steel'})
  trim.as('rust').add(deckOf(fine,.03),0x664438)
  // Pale draught marks at bow and stern, a chain locker and anchors.
  trim.as('matte')
  for(const x of [-20.6,17.6])for(const s of [-1,1])for(let k=0;k<6;k++){
    const o=between(fine,x),t=(o[1]-.28-k*.2)/(o[1]-o[4]),[,y,z]=side(o,t,s,.012)
    trim.box(0xd4d0c2,x,y,z,k%2?.12:.24,.05,.012)
  }
  trim.as('steel')
  for(const s of [-1,1]){
    const [ax,ay,az]=side(between(fine,20.9),.3,s,.06)
    trim.rod(0x23282b,[ax,ay+.4,az],[ax,ay-.4,az-.1*s],.07,7).rod(0x23282b,[ax-.45,ay-.2,az],[ax,ay-.45,az-.1*s],.08,6,.05).rod(0x23282b,[ax+.4,ay-.2,az-.2*s],[ax,ay-.45,az-.1*s],.08,6,.05)
    for(const x of [-21.4,-13.2,15.6,19.6])bollard(trim,x,between(fine,x)[1]-.02,(between(fine,x)[2]-.42)*s,1.2)
    for(let i=0;i<6;i++)tyreFender(trim,-12+i*5.2,.72,4.52*s,.42)
    trim.as('steel')
  }
  yield
  // Two open holds of river sand behind stiffened coamings with a top rail.
  for(const x of [-5.6,8.3]){
    trim.as('rust').pair(steel,x,1.86,3.42,12.9,1.05,.1).box(steel,x-6.45,1.86,0,.1,1.05,6.9).box(steel,x+6.45,1.86,0,.1,1.05,6.9)
    trim.pair(0x6b757b,x,2.4,3.44,13.1,.09,.24).box(0x6b757b,x-6.47,2.4,0,.24,.09,7.1).box(0x6b757b,x+6.47,2.4,0,.24,.09,7.1)
    for(let k=0;k<9;k++)trim.pair(steel,x-6+k*1.5,1.82,3.53,.07,.98,.16)
    const rows=Array.from({length:17},(_,i)=>-6.35+i*.794).map((d,i):V3[]=>Array.from({length:9},(_,j)=>-3.34+j*.835).map((z,j):V3=>
      [x+d,2.02+1.25*Math.cos(d/6.3*1.35)*Math.cos(z/3.3*1.3)+.07*Math.sin(i*1.9+j*2.6)+.09*Math.sin(d*1.35+z*.8),z]))
    trim.as('sand').add(skin(rows),0xc2a76f)
  }
  // Hatch between the holds and a mooring winch on the bow.
  trim.as('rust').soft(0x4c565c,1.35,1.62,0,.9,.6,1.5,.05,0,1)
  trim.as('steel').box(0x3f484d,18.4,2.05,0,1.5,.14,1.9)
  for(const s of [-1,1])trim.turn(0x4a555b,18.4,2.45,.32*s,'z',[[0,-.24],[.34,-.24],[.34,-.2],[.17,-.18],[.17,.18],[.34,.2],[.34,.24],[0,.24]],16).box(0x3f484d,18.4,2.3,.82*s,.7,.5,.08)
  trim.as('cloth').turn(0x9c8963,18.4,2.45,.32,'z',[[.27,-.17],[.27,.17]],14).as('paint').soft(0x2f5648,19.1,2.35,0,.5,.45,.6,.05,0,1)
  yield
  // Deckhouse and wheelhouse right aft, both with rounded edges.
  trim.as('paint').soft(white,-17.4,2.55,0,6.6,2.3,6.2,.2,0,3).soft(white,-17.4,3.75,0,7.3,.14,6.9,.06,0,2).pair(0x35586b,-17.4,1.95,3.105,6.2,.16,.02)
  for(const i of [0,1,3])windows(trim,white,-19.7+i*1.5,2.82,3.1,.72,.72)
  for(const s of [-1,1])trim.as('paint').soft(0x35586b,-16.7,2.42,3.11*s,.78,1.8,.05,.03,0,1).as('chrome').rod(0xb9bdb8,[-16.44,2.3,3.16*s],[-16.44,2.5,3.16*s],.02,6)
  for(const z of [-1.7,1.7])port(trim,-14.09,2.82,z,.72,.8)
  trim.as('paint').soft(white,-16.4,4.85,0,3,2.15,4,.16,0,3).soft(white,-16.4,6,0,3.6,.14,4.6,.06,0,2)
  for(const z of [-1.27,0,1.27])port(trim,-14.89,5.2,z,.86,1.12)
  for(const x of [-17,-15.75])windows(trim,white,x,5.2,2,1.02,.84)
  trim.as('steel').rod(steel,[-17.2,6,0],[-17.2,9.3,0],.09,9,.045).rod(steel,[-17.2,8.2,-.95],[-17.2,8.2,.95],.035,6).rod(steel,[-17.2,7.4,-.6],[-17.2,7.4,.6],.03,6)
  for(const s of [-1,1])trim.rod(0x30373a,[-17.2,8.9,0],[-19.8,3.85,2.9*s],.01,4)
  radar(trim,-15.7,6.07,1.9)
  trim.as('chrome').turn(0xcfd3d2,-14.9,6.3,1.5,'x',[[0,-.2],[.16,-.14],[.19,.12]],14).as('lens').turn(0xe4e6df,-14.9,6.3,1.5,'x',[[.185,.11],[0,.14]],14)
  yield
  // Funnel with a red band, a lip and two pipes, sooted at the top.
  trim.as('paint').turn(0x2b3135,-19.6,3.8,1.7,'y',[[.5,0],[.46,.2],[.43,1.62],[.46,1.68],[.4,1.7]],20).turn(0xa8301f,-19.6,3.8,1.7,'y',[[.452,1],[.444,1.36]],20)
  trim.as('soot').turn(0x0c0c0c,-19.6,3.8,1.7,'y',[[.41,1.66],[0,1.6]],16)
  for(const z of [-.13,.14])trim.as('pipe').rod(0x4b433b,[-19.6,5.3,1.7+z],[-19.7,5.85,1.7+z],.085,9)
  yield
  // Ventilators, a skylight, a dinghy under canvas and lifebuoys.
  for(const z of [-2.2,-1.2])trim.as('paint').tube(white,[[-19.7,3.8,z],[-19.7,4.4,z],[-19.6,4.62,z],[-19.42,4.66,z]],.11,9,8).as('soot').ball(0x9b2a1e,-19.42,4.66,z,.05,.3,.3,10,8)
  const dinghy:Section[]=[[-1.5,.5,.5,.4,.1,0],[0,.48,.7,.55,.06,-.04],[1.1,.56,.5,.3,.12,0],[1.7,.68,.03,.02,.4,.3]]
  const boat=skin(fair(dinghy,2).map(o=>[0,.4,1].map(t=>side(o,t,1)))),other=skin(fair(dinghy,2).map(o=>[0,.4,1].map(t=>side(o,t,-1))))
  trim.as('paint').add(boat.translate(-18.4,3.9,-.2),0xc65a22).add(other.translate(-18.4,3.9,-.2),0xc65a22)
  trim.as('cloth').add(skin(fair(dinghy,2).map(([x,y,w])=>[-1,-.5,0,.5,1].map((k):V3=>[x-18.4,3.92+y+.16*(1-k*k)*(w>.1?1:.2),k*w*1.03-.2]))),0x55694f)
  for(const s of [-1,1])lifebuoy(trim,-18.9,2.45,3.16*s,.34)
  railing(trim,white,-22.2,-14.3,1.72,outline(fine,.22),.9,1.6)
  railing(trim,white,17.2,21.6,2.05,outline(fine,.25),.9,1.45)
  trim.as('steel').rod(steel,[21.2,2.6,0],[21.2,4.7,0],.05,7,.035)
  flag(trim,-23.05,4.2,1.3,.84);trim.as('paint').rod(white,[-22.7,2.1,0],[-23.03,4.3,0],.035,7,.025)
  return {paint:paint.merge(),trim:trim.merge()}
}

// Silhouettes beyond a couple of hundred metres: the hull and main volumes.
function distant(kind:Craft):BoatShape{
  const paint=new Parts(),trim=new Parts(),white=0xdfdcd0,glass=0x22363d,few=(s:Section[])=>s.filter((_,i)=>i%2===0||i===7)
  if(kind==='motorboat'){
    hull(few(openBoat),paint,trim,{bottom:0x767f83,rail:0x22262a},false)
    paint.add(deckOf(few(openBoat),.04),0xd8d6cc)
    trim.as('plastic').box(0x1d2226,-2.52,.8,0,.42,.45,.3).as('cloth').box(0x9c3b32,-.4,.75,-.3,.3,.7,.4).box(0x3d5f7c,-1.42,.75,.2,.3,.7,.4)
    trim.as('plastic').box(0x5d747b,.62,.76,0,.05,.32,1.15)
  }else if(kind==='launch'){
    hull(few(launchHull),paint,trim,{bottom:0x6d3226,rail:white},false)
    trim.as('paint').box(white,-2.2,2.5,0,14.6,2.2,4.3).as('pane').pair(glass,-2.2,2.66,2.16,13.6,.95,.03).as('cloth').box(0x2b6d95,-4.2,5.75,0,11.6,.16,4.8)
    trim.as('paint').box(white,4,4.7,0,2.7,2.2,3.1).as('pane').box(glass,4,5,0,2.76,.7,3.16)
    trim.as('paint').pair(white,-4.2,4.55,2.36,13,.06,.05).pair(white,-4.2,4.1,2.36,13,.05,.04).box(white,3.05,6.9,0,.1,2.3,.1)
    trim.as('planks').add(deckOf(few(launchHull),.02),0xa58f6d)
  }else{
    hull(few(bargeHull),paint,trim,{side:'rust',bottom:0x5e2b22,rail:0x2c3236},false)
    trim.as('rust').add(deckOf(few(bargeHull),.03),0x664438)
    for(const x of [-5.6,8.3])trim.as('rust').box(0x59636a,x,1.86,0,13,1.05,7).as('sand').add(new T.ConeGeometry(1,1.1,8,1,true).scale(6,1,3.2).translate(x,2.9,0),0xc2a76f)
    trim.as('paint').box(white,-17.4,2.55,0,6.6,2.4,6.2).box(white,-16.4,4.9,0,3,2.2,4).as('pane').box(glass,-16.4,5.2,0,3.06,.8,4.06).as('paint').box(0x2b3135,-19.6,4.6,1.7,.8,1.7,.8).box(0x59636a,-17.2,7.6,0,.14,3.3,.14)
  }
  return {paint:paint.merge(),trim:trim.merge()}
}

// Clear glazing is a separate transparent draw, close up only.
export type BoatShape={paint:T.BufferGeometry;trim:T.BufferGeometry;glass?:T.BufferGeometry}
const detailed=(kind:Craft,crew:boolean)=>kind==='launch'?launch():kind==='barge'?barge():motorboat(crew)
// Shapes built ahead in idle slices. The first fleet takes them over.
const ready=new Map<string,BoatShape>()
export function *prepareBoats():Generator<void>{
  for(const kind of ['launch','barge','motorboat'] as const)for(const far of [false,true]){
    ready.set(kind+far+true,far?distant(kind):yield* detailed(kind,true))
    yield
  }
}
// The player's runabout comes without its crew and motor. Both are separate there.
export function boatShape(kind:Craft,far=false,crew=true):BoatShape{
  const key=kind+far+crew,shape=ready.get(key)??(far?distant(kind):finish(detailed(kind,crew)))
  ready.delete(key)
  return shape
}
