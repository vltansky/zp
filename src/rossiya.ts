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
export const rossiyaId=469896875

const concrete=0x8f8b82,fascia=0xa19d93,fin=0xaaa69b,slot=0x3b3a37,hollow=0x1f1f1d,rail=0x4a4b48
const roofTint=0x5f5c57
// Ground storey with its terrace parapet, second-tier glazing band and
// fascia, finned top block. Metres above the averaged grade.
const terrace=4.4,parapet=5.0,band=7.0,second=8.2,top=12.0

// Clockwise in x/z as the generic shell expects, so +d faces outward.
const clockwise=(p:Point[])=>T.ShapeUtils.isClockWise(p.map(([x,z])=>new T.Vector2(x,z)))?p:p.slice().reverse()

// Upper tiers in the frame of the main block: s east along the north wall
// from the north-west corner, t south along the west wall. The corner and
// its neighbours are found by position, so the frame holds whichever vertex
// the outline starts from and whichever way it winds.
function tier(p:Point[],s0:number,t0:number,s1:number,t1:number):Point[]{
  const i=p.reduce((best,q,k)=>q[0]+q[1]<p[best][0]+p[best][1]?k:best,0)
  const a=p[i],[n0,n1]=[p[(i+1)%p.length],p[(i+p.length-1)%p.length]]
  const [h,bb]=n0[0]-a[0]>n1[0]-a[0]?[n0,n1]:[n1,n0]
  const su=[h[0]-a[0],h[1]-a[1]],sl=Math.hypot(su[0],su[1])
  const tu=[bb[0]-a[0],bb[1]-a[1]],tl=Math.hypot(tu[0],tu[1])
  const at=(s:number,t:number):Point=>[a[0]+su[0]/sl*s+tu[0]/tl*t,a[1]+su[1]/sl*s+tu[1]/tl*t]
  return [at(s0,t0),at(s1,t0),at(s1,t1),at(s0,t1)]
}

export function drawRossiya(building:Building,b:Batches,grade:Elevation,lod:0|1|2,cap:Cap){
  const {p}=building
  if(p.length!==8)return false
  const heights=p.map(q=>grade(...q))
  const floor=heights.reduce((sum,y)=>sum+y,0)/heights.length
  const bottom=Math.min(...heights)-.4
  const ring=clockwise(p)

  // Ground storey: bare concrete, small barred windows, graffiti and a
  // parapet around the former summer terrace on the roof.
  cap(b,ring,floor+terrace,roofTint)
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b)
    f.panel(f.length/2,bottom,f.length,floor+parapet-bottom,0,concrete,b.stucco,3.2)
    // The back face closes the parapet seen from the terrace.
    f.box(f.length/2,floor+terrace,f.length,parapet-terrace-.12,.01,.26,concrete,true)
    f.box(f.length/2,floor+parapet-.12,f.length,.12,.04,.3,fascia)
    if(lod===2)continue
    f.patina(f.length/2,bottom+.2,f.length-.3,floor+2.6-bottom,.02,i%4)
    const count=Math.floor((f.length-2)/6)
    for(let k=0;k<count;k++){
      const x=(f.length-(count-1)*6)/2+k*6
      f.panel(x,floor+1.4,2.2,1.3,.02,hollow)
      if(lod===0)for(let j=0;j<6;j++)f.box(x-.95+j*.38,floor+1.4,.04,1.3,.06,.04,rail)
      // Tags sit below reach height between the windows.
      if((i*5+k)%3!==1&&x+3.2<f.length)f.tag(x+3,floor+.15,2.4,1.6,.03,(i+k)%3)
    }
    // Roof terrace railing on top of the parapet.
    if(lod===0)for(let x=.2;x<f.length;x+=1.8)f.box(x,floor+parapet,.05,1,-.1,.05,rail)
    if(lod===0)f.box(f.length/2,floor+parapet+.95,f.length,.05,-.1,.05,rail)
  }

  // Second tier: a gutted glazing band under a deep fascia.
  const middle=clockwise(tier(p,4,3,57.5,35.5))
  cap(b,middle,floor+second,roofTint)
  for(const [i,a] of middle.entries()){
    const f=new Face(a,middle[(i+1)%middle.length],b)
    f.panel(f.length/2,floor+terrace,f.length,band-terrace,-.6,hollow)
    f.box(f.length/2,floor+band,f.length+.6,second-band,.3,.9,fascia)
    for(let x=0;x<=f.length+.01;x+=lod===2?f.length/4:1.6){
      f.box(Math.min(Math.max(x,.15),f.length-.15),floor+terrace,.3,band-terrace,0,.6,concrete)
      // A few frames still hold glass; most were broken out by 2016.
      if(lod===0&&x+1.6<f.length&&Math.round(x*7+i*3)%5===0)f.pane(x+.8,floor+terrace+.2,1.2,band-terrace-.4,-.55,(i+Math.round(x))%12,0x8a948f)
    }
  }

  // Top block: wide concrete fins in front of a dark recessed wall.
  const upper=clockwise(tier(p,8,6,36,32))
  cap(b,upper,floor+top,roofTint)
  for(const [i,a] of upper.entries()){
    const f=new Face(a,upper[(i+1)%upper.length],b)
    f.panel(f.length/2,floor+second,f.length,top-second,-.25,slot)
    f.box(f.length/2,floor+top-.85,f.length+.8,.85,.4,1.25,fascia)
    const step=lod===2?f.length/6:2
    for(let x=step/2;x<f.length;x+=step)f.box(x,floor+second,lod===2?step*.6:1.3,top-.85-second,.15,.4,fin)
  }
  return true
}
