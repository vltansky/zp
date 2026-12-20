import * as T from 'three'
import {Face,type Batches} from './masonry.ts'
import type {Building,Elevation,Point} from './types.ts'

type Cap=(b:Batches,ring:Point[],y:number,tint:number)=>void

// The former restaurant «Россия» in Labour Glory park (OSM 469896875,
// building=ruins, abandoned=yes, 3 levels). Opened 08.03.1974, closed 1992,
// a gutted shell by 2016. The OSM outline sets the ground storey. The two
// stepped upper tiers, their insets and heights are estimates from the 1984
// postcard and the 061.ua photos of May 2019; the outline gives no parts.
// Notes: docs/places/labour-park.md
export {rossiyaId} from './rossiyaPlan.ts'
import {basin,flights,terrace} from './rossiyaPlan.ts'
import {riser,tread} from './entrances.ts'

const concrete=0x8f8b82,fascia=0xa19d93,fin=0xaaa69b,slot=0x3b3a37,hollow=0x1f1f1d,rail=0x563b2b
const roofTint=0x5f5c57
// Ground storey with its terrace parapet, second-tier glazing band and
// fascia, finned top block. Metres above the averaged grade.
const parapet=4.86,band=7.65,second=8.75,top=12.8

// Clockwise in x/z as the generic shell expects, so +d faces outward.
const clockwise=(p:Point[])=>T.ShapeUtils.isClockWise(p.map(([x,z])=>new T.Vector2(x,z)))?p:p.slice().reverse()

// Upper tiers in the frame of the main block: s east along the north wall
// from the north-west corner, t south along the west wall. The corner and
// its neighbours are found by position, so the frame holds whichever vertex
// the outline starts from and whichever way it winds.
function frame(p:Point[]){
  const i=p.reduce((best,q,k)=>q[0]+q[1]<p[best][0]+p[best][1]?k:best,0)
  const a=p[i],[n0,n1]=[p[(i+1)%p.length],p[(i+p.length-1)%p.length]]
  const [h,bb]=n0[0]-a[0]>n1[0]-a[0]?[n0,n1]:[n1,n0]
  const su=[h[0]-a[0],h[1]-a[1]],sl=Math.hypot(su[0],su[1])
  const tu=[bb[0]-a[0],bb[1]-a[1]],tl=Math.hypot(tu[0],tu[1])
  const at=(s:number,t:number):Point=>[a[0]+su[0]/sl*s+tu[0]/tl*t,a[1]+su[1]/sl*s+tu[1]/tl*t]
  const tier=(s0:number,t0:number,s1:number,t1:number)=>[at(s0,t0),at(s1,t0),at(s1,t1),at(s0,t1)]
  return {nw:a,ne:h,tier}
}

export function drawRossiya(building:Building,b:Batches,grade:Elevation,lod:0|1|2,cap:Cap){
  const {p}=building
  if(p.length!==8)return false
  const heights=p.map(q=>grade(...q))
  const floor=heights.reduce((sum,y)=>sum+y,0)/heights.length
  const bottom=Math.min(...heights)-.4
  const ring=clockwise(p)

  const {nw,ne,tier}=frame(p)
  const front=new Face(ne,nw,b)
  flight(front,floor,bottom,lod)
  dryBasin(front,grade,lod)
  // Ground storey: bare concrete, small barred windows, graffiti and a
  // parapet around the former summer terrace on the roof.
  cap(b,ring,floor+terrace,roofTint)
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b)
    f.panel(f.length/2,bottom,f.length,floor+parapet-bottom,0,concrete,b.stucco,3.2)
    // The back face closes the parapet seen from the terrace.
    f.box(f.length/2,floor+terrace,f.length,parapet-terrace-.12,.01,.26,concrete,true)
    f.box(f.length/2,floor+parapet-.12,f.length,.12,.04,.3,fascia)
    const north=f.u<-.99&&f.length>60
    if(north){
      f.box(34,floor+.08,2.5,3.2,.06,.08,hollow)
      for(const x of [33.4,34.6])f.box(x,floor+.1,1.16,3.12,.1,.04,0x554a41)
    }
    if(lod===2)continue
    f.patina(f.length/2,bottom+.2,f.length-.3,floor+2.6-bottom,.02,i%4)
    const count=Math.floor((f.length-2)/6)
    for(let k=0;k<count;k++){
      const x=(f.length-(count-1)*6)/2+k*6
      if(north&&(Math.abs(x-34)<3||x<19))continue
      if(f.v>.99&&k>2){
        f.box(x,bottom,5.42,floor+3.35-bottom,.045,.09,hollow)
        f.box(x,floor+2.65,5.42,.1,.11,.08,rail)
        if(!lod)for(const dx of [-1.38,0,1.38])f.box(x+dx,bottom,.09,floor+3.35-bottom,.11,.08,rail)
        if(k%2===0)f.tag(x,floor-.7,4,2.3,.13,k%3)
        continue
      }
      const sill=floor+1.15
      f.panel(x,sill,3.84,1.36,.035,hollow)
      f.box(x,sill-.1,4,.1,.16,.18,fascia)
      f.box(x,sill+.66,3.84,.04,.065,.04,rail)
      if(lod===0)for(let j=0;j<11;j++)f.box(x-1.8+j*.36,sill,.04,1.36,.06,.04,rail)
      // Tags sit below reach height between the windows.
      if((i*5+k)%3!==1&&x+3.2<f.length)f.tag(x+3,floor-.16,2,1.95,.03,(i+k)%3)
    }
    if(!lod)for(let k=0;k<f.length*1.3;k++){
      const x=.5+(f.length-1)*Math.abs(Math.sin(k*12.3+i)),y=floor+4.69
      const h=.12+.83*Math.abs(Math.cos(k*2.1))
      f.poly([x-.06,y-h,.03],[x+.07,y-h*.81,.03],[x+.23,y,.03],[x-.11,y,.03],k%3?0x787269:0x696154)
    }
    // Roof terrace railing on top of the parapet.
    for(let x=.2;x<f.length;x+=lod?4:2)f.box(x,floor+parapet,.065,.69,-.1,.065,rail,true)
    if(!lod)for(let x=1;x<f.length;x+=3.6){
      f.box(x,floor+parapet-.13,.025,.134,.05,.33,slot,true)
      if(Math.sin(x+i)>.38)weeds(f,x,floor+terrace,-.43)
    }
    f.box(f.length/2,floor+parapet+.65,f.length,.065,-.1,.065,rail,true)
  }

  // Open gallery on the alley side. Leave a deep shadow behind the
  // structural grid even at distance, when the thin ironwork disappears.
  const middle=clockwise(tier(3,7,49,38))
  cap(b,middle,floor+second,roofTint)
  const deck=floor+terrace
  for(const [i,a] of middle.entries()){
    const f=new Face(a,middle[(i+1)%4],b),w=f.length,h=band-terrace
    // The alley backdrop stays opaque from the park. A front-facing panel
    // lets the club look out through the gallery without a second interior wall.
    if(f.v<-.99)f.panel(w/2,deck,w-5,h,-2.5,hollow)
    else f.box(w/2,deck,w-5,h,-2.5,2.5,hollow,true)
    f.box(w/2,floor+band,w+1.6,second-band,.8,4.2,fascia,true)
    const bays=Math.round(w/5.6),span=(w-.42)/bays
    for(let k=0;k<=bays;k++){
      const x=.21+k*span
      f.box(x,deck,.42,h,.1,.52,concrete,true)
      if(k===bays||lod===2)continue
      const mid=x+span/2
      f.panel(mid,floor+band,span,second-band,.815,fascia,b.stucco)
      f.patina(mid,floor+band,span,1.05,.83,k%4)
      f.box(mid,deck+2.5,span,.07,-.19,.08,rail,true)
      if(lod)continue
      for(let j=1;j<=3;j++){
        if((j+k+i)%5===1)continue
        f.box(x+span*j/4,deck,.06,h,-.19,.08,rail,true)
      }
      if(k%4===2)f.pane(mid+span/8,deck+2.57,span/4,.66,-.235,(i+k)%12,0x839093)
      if(k%3===1)f.tag(mid,deck+.17,2.8,2,-2.46,k%3)
    }
  }

  if(!lod){
    for(let i=1;i<31;i++)front.box(i*2,deck,.024,.016,-.28,6.6,slot,true)
    for(let j=1;j<4;j++)front.box(31,deck,61,.012,-j*2,.025,slot,true)
    for(let j=0;j<34;j++){
      const x=2+Math.abs(Math.sin(j*3.7))*56,d=-1-Math.abs(Math.cos(j))*5
      front.box(x,deck,.21+j%4*.09,.055,d,.21,concrete,true)
      if(j%3===1)weeds(front,x,deck,d)
    }
  }

  // The postcard shows a continuous slot facing the fountain and
  // vertical ribs on the flank, with a projecting concrete brow.
  const upper=clockwise(tier(26,7,48,37))
  cap(b,upper,floor+top,roofTint)
  for(const [i,a] of upper.entries()){
    const f=new Face(a,upper[(i+1)%4],b),w=f.length,y=floor+second
    f.box(w/2,y,w,top-second,-.25,1,slot,true)
    f.box(w/2,floor+top-1.5,w+1.6,1.5,.8,1.8,fascia,true)
    f.box(w/2,floor+top,w,.28,.2,.27,concrete,true)
    if(Math.abs(f.u)>.9){
      f.box(w/2,y,w,1,.33,.7,concrete,true)
      if(!lod)for(let x=.3;x<w;x+=1.6)f.box(x,y+1,.06,1.55,-.12,.14,rail)
    }else{
      const step=w/Math.round(w/3.6)
      for(let x=step/2;x<w;x+=step)f.box(x,y,step-.16,top-second,.15,.4,fin,true)
    }
    if(!lod)f.patina(w/2,floor+top-1.5,w,1.46,.815,i)
  }
  front.box(25,floor+top,4,1.1,-18,5,concrete,true)
  front.box(25,floor+top+1.1,4.35,.17,-17.85,5.3,roofTint,true)
  return true
}

// The 1984 postcard shows a line of jets. The dry bed sits above the
// uphill lip of the terrain mesh, with a deeper retaining wall downhill.
function dryBasin(f:Face,grade:Elevation,lod:number){
  const {offset,out,width,depth}=basin
  const x=f.length/2+offset,d=out+depth/2
  const y=grade(f.x+(x+width/2)*f.u-d*f.v,f.z+(x+width/2)*f.v+d*f.u)+.12
  f.box(x,y-1.8,width,1.8,d,depth,0x736e61,true)
  for(const sign of [-1,1]){
    const end=x+sign*(width/2-.17),edge=out+sign*(depth/2-.17)
    f.box(end,y,.34,.48,d,depth,concrete,true)
    f.box(x,y,width-.68,.48,edge+.17,.34,concrete,true)
    if(lod===2)continue
    f.box(end,y+.48,.42,.07,d+.04,depth+.08,fascia,true)
    for(let i=0;i<12;i++)f.box(x+(i-5.5)*1.43,y+.48,1.404,.07,edge+.21,.42,i===7?concrete:fascia,true)
  }
  if(lod===2)return
  f.box(x,y,width-2,.065,out+.045,.09,rail,true)
  for(let i=-3;i<=3;i++){
    f.box(x+i*2.35,y,.5,.12,out+.25,.5,0x514c42,true)
    f.box(x+i*2.35,y+.12,.105,i===1?.07:.27,out+.05,.105,rail,true)
  }
  if(lod)return
  for(let k=0;k<46;k++){
    const u=x+Math.sin(23*k)*8.22,v=out+Math.cos(13*k)*2.66
    f.box(u,y,.09+k%6*.06,.025+k%4*.025,v,.16,k%3?0x504d40:concrete,true)
    if(k%4===0)weeds(f,u,y,v)
  }
}

function weeds(f:Face,x:number,y:number,d:number){
  for(let i=-3;i<=3;i++){
    const a=x+i*.065,t=a+i*.078,h=y+.24+Math.cos(i*4+x)*.13
    f.poly([a,y,d],[a+.09,y,d],[t+.01,h,d-.13],[t,h,d-.13],i%2?0x686633:0x52542e)
  }
}

function flight(f:Face,floor:number,bottom:number,lod:number){
  for(const s of flights(f.length,tread,riser)){
    const x=f.length*s.center,y=floor+s.rise,w=s.width,len=tread*s.count
    f.box(x,bottom,s.landing*2,y-bottom,w,w,concrete,true)
    if(s.rise===terrace)f.box(x+s.landing,y+.96,.08,.07,w,w,rail,true)
    for(let k=0;k<s.count;k++){
      const u=x-s.landing-(k+.5)*tread,h=y-riser*(k+1)
      f.box(u,bottom,tread,h-bottom,w,w,concrete,true)
      if(!lod)f.box(u,h-.055,tread+.035,.055,w+.01,w,fascia,true)
    }
    for(const d of [w,.13]){
      f.box(x,y+.97,2*s.landing,.07,d,.07,rail,true)
      const a=x-s.landing,b=a-len
      for(const h of [.46,.97]){
        const t=y+h,r=t-s.count*riser
        f.poly([b,r,d],[a,t,d],[a,t+.075,d],[b,r+.075,d],rail)
        f.poly([a,t,d-.06],[b,r,d-.06],[b,r+.075,d-.06],[a,t+.075,d-.06],rail)
        f.poly([b,r+.075,d],[a,t+.075,d],[a,t+.075,d-.06],[b,r+.075,d-.06],rail)
      }
      for(let k=0;k<=4;k++)f.box(a-len*k/4,y-s.count*riser*k/4-.15,.075,1.18,d,.075,rail,true)
      f.box(x+s.landing,y,.075,1.03,d,.075,rail,true)
    }
    if(!lod)f.tag(x,y-2.1,1.95,1.38,w+.025,2)
  }
}
