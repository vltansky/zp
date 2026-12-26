import * as T from 'three'
import type {World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import type {Point} from '../types.ts'
import {hangarFloor} from '../places/entrances/horseTheatre.ts'
import {boards,box,corrugated,disc,drape,gabled,hangarShell,hipped,hull,hullWood,logs,matte,planks,pole,ring,rod,sand,signboard,stake,steel,thatch} from './horseTheatreParts.ts'
import {arenaRing,at,axis,carts,gate,hangar,hitching,hulls,huts,inHangar,mill,palisade,rails,show,stable,stalls,stands,tavern,tower,track,yardRing} from './plans/horseTheatre.ts'
import {troupe,troupePoints} from './cossacks.ts'
import type {IslandSite} from './site.ts'

const wood=0x85776a,dark=0x584c42,straw=0xa3947a,lime=0xded8ca,hole=0x211e1b,shingle=0x6b625a
const lay=(angle:number)=>new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),angle)
const flat=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2)

function seat(w:World,s:Site,u:number,n:number,yaw=0){
  const [x,z]=at(u,n)
  s.at(x,w.height(x,z),z,axis+yaw)
}
/** Level a larger footprint on its highest corner and return the fall below it. */
function level(w:World,s:Site,u:number,n:number,width:number,depth:number){
  const ys=[-1,1].flatMap(a=>[-1,1].map(b=>w.height(...at(u+a*width/2,n+b*depth/2))))
  const y=Math.max(...ys),[x,z]=at(u,n)
  s.at(x,y,z,axis)
  return y-Math.min(...ys)+.3
}

function house(s:Site,fall:number,width:number,depth:number,eave:number,rise:number,limed:boolean){
  s.put(0,eave/2,0,width,eave,depth,limed?lime:wood,box,limed?matte:logs)
  s.put(0,-fall/2+.06,0,width+.16,fall+.12,depth+.16,0x7d766a,box,matte)
  s.put(0,eave-.12,0,width+1.5,rise,depth+1.5,straw,hipped,thatch)
}
function opening(s:Site,x:number,y:number,z:number,width:number,height:number,color:number){
  s.put(x,y+height/2,z,width+.2,height+.2,.12,dark,box,matte)
  s.put(x,y+height/2,z,width,height,.17,color,box,color===hole?matte:planks)
}

function yard(w:World,s:Site){
  // Seating on open timber steps under a light shingled canopy.
  const {rows,rise,tread,front,width}=stands,deep=rows*tread
  for(const u of stands.at){
    const fall=level(w,s,u,front+deep/2,width,deep)
    for(let i=0;i<rows;i++){
      const y=rise*(i+1),z=deep/2-tread*(i+.5)
      s.put(0,y,z,width,.07,.36,0x998c7d,box,planks)
      s.put(0,y-rise*.55,z-.2,width,.05,tread,dark,box,matte)
      for(const x of [-1,-.34,.34,1])s.put(x*width*.48,(y-fall)/2-.04,z,.1,y+fall,.1,dark,box,matte)
    }
    for(const x of [-1,-.34,.34,1])for(const z of [-deep/2-.15,deep/2+.05])s.put(x*width*.48,1.9-fall/2,z,.18,3.8+fall,.18,wood,rod,matte)
    s.put(0,3.7,-.05,width+1,1.35,deep+1.5,shingle,gabled,planks)
    s.put(0,1.1+rows*rise-.4,-deep/2-.15,width,1,.06,wood,box,planks)
  }
  for(const h of huts){
    const fall=level(w,s,h.u,h.n,h.w,h.d),z=h.d/2
    house(s,fall,h.w,h.d,2.45,2.7,!h.forge)
    s.put(h.w*.22,3.9,-.5,.6,2.2,.6,0xb5a995,box,matte)
    if(h.forge){
      opening(s,-.6,0,z,3.4,2,hole)
      s.put(1.6,.3,z+1.2,.5,.6,.5,dark,rod,matte);s.put(1.6,.7,z+1.2,.7,.2,.24,0x3c4043,box,steel)
      continue
    }
    opening(s,0,0,z,1,1.95,wood)
    for(const x of [-.31,.31])opening(s,x*h.w,.95,z,.8,.8,hole)
  }
  {
    const {l,boxes}=stable,fall=level(w,s,stable.u,stable.n,stable.w,l)
    s.put(0,1.45,0,stable.w,2.9,l,wood,box,logs)
    s.put(0,-fall/2,0,stable.w+.1,fall,l+.1,0x7d766a,box,matte)
    s.put(0,2.82,0,l+1,2.1,stable.w+1.5,shingle,gabled,planks,Math.PI/2)
    for(let i=0;i<boxes;i++){
      const z=(i+.5)/boxes*l-l/2
      s.put(stable.w/2,1.2,z,.14,2.2,1.5,dark,box,matte)
      s.put(stable.w/2+.02,1.2,z,.16,2.1,1.34,hole,box,matte)
      s.put(stable.w/2+.05,.68,z,.18,1.2,1.34,0x8d7a66,box,planks)
    }
  }
  {
    const {w:width,d:depth}=tavern,fall=level(w,s,tavern.u,tavern.n,width,depth)
    house(s,fall,width,depth,3.1,5.1,false)
    // Both long sides carry a door. The yard side has a covered porch.
    for(const side of [-1,1]){
      const z=side*depth/2
      opening(s,0,0,z,1.9,2.25,0x8d7a66)
      for(let i=1;i<=4;i++)for(const x of [-1,1])opening(s,x*(i*3.4),.95,z,1.25,1.15,hole)
      s.put(0,2.85,side*(depth/2+1.02),3.4,.62,.09,0xffffff,boards[2],signboard,side<0?Math.PI:0)
    }
    for(let i=0;i<8;i++)s.put((i-3.5)*4.3,1.4-fall/2,-depth/2-.62,.2,2.9+fall,.2,dark,rod,matte)
    s.put(width*.3,6.2,0,.9,4.2,.9,0xb5a995,box,matte)
  }
  for(const {u,n} of stalls){
    seat(w,s,u,n)
    for(const a of [-1,1])for(const b of [-1,1])s.put(a*1.7,1.2,b*.9,.13,2.6,.13,dark,rod,matte)
    s.put(0,.86,0,3.2,.09,.9,0x998c7d,box,planks);s.put(0,.42,.4,3.2,.8,.05,wood,box,planks)
    s.put(0,2.4,0,4.3,1.15,2.9,straw,hipped,thatch)
    for(const [x,c] of [[-1,0xa9633f],[-.5,0xc07a4d],[.2,0x8d4f35],[.9,0xd9c8a4]])s.put(x,1.05,0,.26,.3,.26,c,disc,matte)
  }
  // Watch tower named by visitors. Its height and joinery are estimates.
  seat(w,s,tower.u,tower.n)
  const {half,deck}=tower
  for(const a of [-1,1])for(const b of [-1,1])s.bar(a*half,-.4,b*half,a*half*.82,deck+2.3,b*half*.82,.27,wood,rod)
  for(let i=0;i<3;i++)for(let k=0;k<4;k++){
    const c=Math.cos(k*Math.PI/2),d=Math.sin(k*Math.PI/2),y=.5+i*2.15,r=half*(1-i*.05),t=half*(1-(i+1)*.05)
    s.bar(r*c-r*d,y,r*d+r*c,t*c+t*d,y+2.1,t*d-t*c,.11,dark,rod)
  }
  s.put(0,deck,0,half*2.3,.16,half*2.3,0x998c7d,box,planks)
  for(const a of [-1,1]){
    s.put(a*half*1.1,deck+.6,0,.08,1,half*2.2,wood,box,planks);s.put(0,deck+.6,a*half*1.1,half*2.2,1,.08,wood,box,planks)
    s.bar(a*.28,0,half+1.5,a*.28,deck+.1,half*.95,.09,wood,rod)
  }
  for(let i=1;i<17;i++)s.put(0,i*deck/17,half+1.5-i*(half*.05+1.5)/17,.56,.05,.05,wood,box,matte)
  s.put(0,deck+2.2,0,half*2.9,1.9,half*2.9,shingle,hipped,planks)
  // Main gate: twin log posts, a lintel and a small ridge roof.
  seat(w,s,103.7,gate.n,Math.PI/2)
  for(const x of [-1,1]){
    for(const z of [-.45,.45])s.put(x*(gate.half+.3),2.1,z,.42,5,.42,wood,rod,matte)
    // Open leaf, folded back along the inside of the palisade.
    s.put(x*(gate.half+1.85),1.35,-.6,2,2.5,.1,0x8d7a66,box,planks)
  }
  for(const z of [-.45,.45])s.put(0,3.95,z,5.6,.4,.36,dark,box,matte)
  s.put(0,4.5,0,6.4,1.5,2.5,shingle,gabled,planks)
  for(const z of [-1,1])s.put(0,3.3,z*.66,3.9,.74,1,0xffffff,boards[0],signboard,z<0?Math.PI:0)
}

function cart(s:Site){
  s.put(0,.85,0,2.6,.1,1.2,wood,box,planks)
  for(const z of [-1,1]){
    s.bar(-1.35,.95,z*.62,1.35,.95,z*.62,.07,dark,rod);s.bar(-1.35,1.45,z*.8,1.35,1.45,z*.8,.07,dark,rod)
    for(let i=0;i<6;i++)s.bar(-1.2+i*.48,.9,z*.6,-1.2+i*.48,1.45,z*.8,.05,wood,rod)
    for(const [x,r] of [[-.85,.5],[.85,.42]]){
      s.put(x,r,z*.78,r*2,r*2,r*2,dark,ring,matte)
      for(let k=0;k<4;k++)s.put(x,r,z*.78,.05,r*1.9,.05,wood,box,matte,0,lay(k*Math.PI/4))
    }
  }
  s.bar(1.3,.7,0,3.5,.25,0,.09,dark,rod)
}

function fences(w:World,s:Site){
  s.coating=matte
  const [cx,cz]=at((track.from+track.to)/2,track.n),cy=w.height(cx,cz)
  s.at(cx,cy,cz)
  s.put(0,0,0,1,1,1,0xdcd8d0,drape(52,10,(a,b)=>{
    const u=track.from+(track.to-track.from)*a,end=Math.max(0,track.half-Math.min(u-track.from,track.to-u))
    const [x,z]=at(u,track.n+(b*2-1)*Math.sqrt(Math.max(0,track.half**2-end**2)))
    return [x-cx,w.height(x,z)-cy+.045,z-cz]
  }),sand)
  const run=(a:Point,b:Point,pitch:number,each:(x:number,z:number,i:number)=>void)=>{
    const n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/pitch))
    for(let i=0;i<=n;i++)each(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,i)
  }
  const tones=[0x81756a,0x72655a,0x8d8071,0x685c51]
  for(const [a,b] of palisade)run(a,b,.36,(x,z,i)=>{
    const h=2.5+Math.sin(i*2.7+x)*.12
    s.at(x,w.height(x,z)-.25,z,i*1.3)
    s.put(0,0,0,.35,h+.25,.35,tones[(i*7+(i>>2))%4],stake,matte)
  })
  for(const [a,b] of rails){
    let last:[number,number,number]|undefined
    run(a,b,3,(x,z)=>{
      const y=w.height(x,z)
      s.at(0,0,0)
      s.put(x,y+.5,z,.17,1.4,.17,dark,rod,matte)
      if(last)for(const h of [.55,1.05])s.bar(last[0],last[1]+h,last[2],x,y+h,z,.11,0x92867a,pole)
      last=[x,y,z]
    })
  }
  for(const {u,n,l} of hitching){
    seat(w,s,u,n)
    for(const x of [-1,0,1])s.put(x*l/2,.5,0,.15,1.3,.15,dark,rod,matte)
    s.bar(-l/2-.2,1.1,0,l/2+.2,1.1,0,.12,wood,rod)
  }
  for(const {u,n,yaw} of carts){seat(w,s,u,n,yaw);cart(s)}
  // Pole with presents from the published programme.
  seat(w,s,show.gift.u,show.gift.n)
  s.put(0,3.4,0,.2,7.4,.2,0xa89a88,rod,matte);s.put(0,6.9,0,1.5,1.5,1.5,wood,ring,matte,0,flat)
  for(let i=0;i<4;i++)s.put(Math.cos(i*1.57)*.72,6.55,Math.sin(i*1.57)*.72,.24,.3,.24,[0xb0392e,0xd8b23c,0x2f62a3,0xb0392e][i],box,matte)
  for(const u of show.jumps){
    seat(w,s,u,13,Math.PI/2)
    for(const x of [-2,2])s.put(x,.6,0,.16,1.5,.16,dark,rod,matte)
    for(const [y,c] of [[.4,0xd9d2c2],[.75,0xb0392e]])s.bar(-2,y,0,2,y,0,.11,c,rod)
  }
  for(const {u,n} of show.stakes){
    seat(w,s,u,n)
    s.put(0,.7,0,.09,1.6,.09,wood,rod,matte);s.put(0,1.55,0,.22,.35,.22,straw,disc,matte)
  }
  for(const [u,n] of show.butts){
    seat(w,s,u,n,Math.PI/2)
    for(const x of [-.4,.4])s.bar(x,0,.35,x*.6,1.7,0,.07,dark,rod)
    s.put(0,1.1,0,1.15,.24,1.15,straw,disc,matte,0,flat)
    s.put(0,1.1,-.13,.72,.04,.72,0xe7e1d2,disc,matte,0,flat);s.put(0,1.1,-.16,.3,.04,.3,0xb0392e,disc,matte,0,flat)
  }
}

function museum(w:World,s:Site){
  const {length:l,width,eave,ridge,door,lintel,yaw}=hangar,[x,z]=inHangar(0,0),y=hangarFloor(w.height)
  s.at(x,y,z,yaw)
  s.put(0,0,0,1,1,1,0xc3c7c4,hangarShell(hangar),corrugated)
  s.put(l/2,-.8,0,l-.1,1.6,width-.1,0x8f8b83,box,matte)
  const red=0xa63a28,yellow=0xe0ae1c,h=width/2,n=8
  const beam=(a:readonly [number,number,number],b:readonly [number,number,number],d:number,c=red)=>s.bar(...a,...b,d,c,box)
  s.coating=steel
  for(let k=0;k<=6;k++){
    const u=.25+(l-.5)*k/6,top=(t:number)=>eave+(ridge-eave)*(1-Math.abs(t)/h)-.16,base=eave-.3
    for(const side of [-1,1]){
      beam([u,0,side*(h-.16)],[u,eave-.1,side*(h-.16)],.18)
      beam([u,eave-.16,side*(h-.1)],[u,ridge-.16,0],.12)
    }
    beam([u,base,-h+.1],[u,base,h-.1],.1)
    for(let i=1;i<n;i++){
      const a=-h+width*i/n,b=a+width/n*(a<0?1:-1)
      beam([u,base,a],[u,top(a),a],.06)
      if(Math.abs(a)>.01)beam([u,base,a],[u,top(b),b],.06)
    }
  }
  for(const t of [-h*.66,-h*.33,h*.33,h*.66])beam([0,eave+(ridge-eave)*(1-Math.abs(t)/h)-.08,t],[l,eave+(ridge-eave)*(1-Math.abs(t)/h)-.08,t],.07)
  // Yellow braced leaf of the photo, slid aside along the end wall.
  const leaf=(u:number,t:number)=>{
    const a=t-door,b=t+door
    for(const v of [a,b])beam([u,.05,v],[u,lintel,v],.12,yellow)
    for(const v of [.1,lintel/2,lintel])beam([u,v,a],[u,v,b],.1,yellow)
    beam([u,.1,a],[u,lintel,b],.08,yellow);beam([u,.1,b],[u,lintel,a],.08,yellow)
  }
  leaf(-.16,door*2+.3);leaf(l-.45,0)
  s.put(-.08,lintel+.45,0,4.6,.58,1,0xffffff,boards[1],signboard,-Math.PI/2)
  const black=0x24272a
  for(const [i,v] of hulls.entries()){
    const t=-v.t,from=v.s-v.length/2,lift=.62
    s.put(v.s,lift,t,v.length,v.height,v.beam,i?0x94765c:0x7f6a57,hull(v.gaps),hullWood)
    for(const e of [-.55,.55])beam([from+.8,.28,t+e],[from+v.length-.8,.28,t+e],.2,black)
    for(let k=0;k<7;k++){
      const u=from+1.6+(v.length-3.2)*k/6
      beam([u,.12,t-v.beam*.5],[u,.12,t+v.beam*.5],.18,black)
      if(k%2)for(const e of [-1,1])beam([u,.15,t+e*v.beam*.5],[u,v.height*.7+lift,t+e*v.beam*.49],.07,black)
    }
  }
  // Part of the anchor collection leans on the cradles and the wall.
  for(let i=0;i<12;i++){
    const u=14+i*2.2,t=i%2?h-.75:-h+.75,side=Math.sign(t),iron=i%3?0x3d3a37:0x5b4636
    s.bar(u,.1,t,u,1.75,t+side*.35,.09,iron,rod)
    s.put(u,1.85,t+side*.37,.34,.34,.34,iron,ring,steel)
    s.bar(u-.45,.5,t,u,.12,t,.09,iron,rod);s.bar(u+.45,.5,t,u,.12,t,.09,iron,rod)
    s.bar(u-.42,1.5,t+side*.3,u+.42,1.5,t+side*.3,.07,0x6d5a45,rod)
  }
}

function windmill(w:World,s:Site){
  const {w:width,d:depth,floor,eave,ridge,hub,sail,yaw}=mill,[x,z]=mill.p
  s.at(x,w.height(x,z),z,yaw)
  // The body turns on a post, so it rests on a crib of crossed beams.
  for(let i=0;i<4;i++)for(const e of [-1,1]){
    const y=.12+i*.3
    if(i%2)s.put(e*1.2,y,0,.3,.3,3,dark,box,logs)
    else s.put(0,y,e*1.2,3,.3,.3,dark,box,logs)
  }
  s.put(0,.6,0,.7,1.6,.7,dark,rod,matte)
  s.put(0,floor,0,width+.3,.24,depth+.3,dark,box,matte)
  s.put(0,(floor+eave)/2,0,width,eave-floor,depth,0x8e8072,box,planks)
  for(const a of [-1,1]){
    for(const b of [-1,1])s.put(a*width/2,(floor+eave)/2,b*depth/2,.2,eave-floor,.2,dark,box,matte)
    s.put(0,(floor+eave)/2,a*depth/2,width,.16,.12,dark,box,matte)
    s.put(a*width/2,(floor+eave)/2,0,.12,.16,depth,dark,box,matte)
  }
  s.put(0,eave-.05,0,depth+.8,ridge-eave,width+.9,shingle,gabled,planks,Math.PI/2)
  // Rear door, stair and the tail pole that turns the body into the wind.
  opening(s,0,floor+.1,-depth/2,.9,1.75,0x75593f)
  for(let i=0;i<5;i++)s.put(0,floor-.1-i*.25,-depth/2-.35-i*.34,1,.07,.3,wood,box,matte)
  for(const e of [-.5,.5])s.bar(e,floor+.05,-depth/2-.1,e,.05,-depth/2-2,.1,dark,rod)
  s.bar(.95,floor+.4,-depth/2,.95,.35,-depth/2-4.2,.17,dark,rod)
  opening(s,0,floor+1.1,depth/2,.6,.6,hole)
  const face=depth/2+.72
  s.bar(0,hub,0,0,hub,face+.2,.34,dark,rod)
  for(let k=0;k<4;k++){
    const a=Math.PI/4+k*Math.PI/2,q=lay(a),dx=-Math.sin(a),dy=Math.cos(a)
    // `along` from the hub and `side` across the arm.
    const lath=(along:number,side:number,sx:number,sy:number,c:number,thick=.05)=>
      s.put(along*dx+side*dy,hub+along*dy-side*dx,face,sx,sy,thick,c,box,matte,0,q)
    lath(sail/2,0,.17,sail,dark,.17)
    for(const e of [.5,1])lath(sail*.6,e,.055,sail*.78,wood)
    lath(sail*.6,-.3,.055,sail*.78,wood)
    for(let i=0;i<11;i++)lath(sail*(.22+i*.077),.35,1.32,.05,wood)
  }
}

const corners=[...yardRing,...arenaRing]
export const sites:IslandSite[]=[
  {name:'horse-theatre',points:yardRing,margin:12,draw:yard},
  {name:'horse-theatre-fences',points:corners,margin:4,draw(w,s){s.shadows=false;fences(w,s)}},
  {name:'horse-theatre-troupe',points:troupePoints,margin:6,draw:troupe},
  {name:'navigation-museum',points:[inHangar(0,-10),inHangar(0,10),inHangar(hangar.length,-10),inHangar(hangar.length,10)],margin:4,draw:museum},
  {name:'horse-theatre-mill',points:[mill.p],margin:9,draw:windmill}
]
