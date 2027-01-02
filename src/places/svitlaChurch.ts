import {Face,type Vertex} from '../masonry.ts'
import {halfDisc,turned} from '../turnedForms.ts'
import {riser,tread} from '../stairDimensions.ts'
import type {Place} from './place.ts'
import {churchId,landing,pillars,stair} from './entrances/svitlaChurch.ts'

// Світла, 10. The T plan, pink walls, barrel roofs and entrance are visible
// in the references listed in docs/places/svitla-church.md. Heights and
// hidden window bays are approximate. No lettering is dated to 2015–16.
const pink=0xd79895,frontPink=0xecc5c1,trim=0xd8d6ca,redBrick=0xab5f50
const metal=0xb9b9b1,iron=0x8b9091,glass=0x52636c,stone=0xa79d91,wood=0x805037
const segs=(lod:number)=>lod===0?24:lod===1?16:10

function archWindow(f:Face,x:number,y:number,w:number,h:number,lod:number,d=.055){
  const r=w/2,spring=y+h-r,n=lod===0?10:6
  f.panel(x,y,w,h-r,d,glass)
  halfDisc(f,x,spring,r,d,glass,n)
  halfDisc(f,x,spring,r+.12,d+.025,trim,n,r-.035)
  for(const s of [-1,1])f.panel(x+s*(r+.045),y,.13,h-r,d+.025,trim)
  f.panel(x,y-.04,w+.24,.12,d+.035,trim)
  if(lod<2){
    f.panel(x,y,.075,h-.035,d+.035,trim)
    f.panel(x,spring-.055,w,.07,d+.035,trim)
  }
}

// Always face the sky, independent of the orientation of the roof frame.
function roofQuad(f:Face,a:Vertex,b:Vertex,c:Vertex,d:Vertex,col=metal){
  const up=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])
  if(up>0)f.poly(a,b,c,d,col)
  else f.poly(d,c,b,a,col)
}
type End=readonly [number,number,number,number]
// Each end stores the left and right point in the local roof frame. The
// end widths differ a little in the actual OSM outline.
function barrel(f:Face,front:End,rear:End,y:number,rise:number,lod:number){
  const n=segs(lod)
  const v=(i:number,t:number,lift=0):Vertex=>{
    const a=Math.PI*i/n,k=(1-Math.cos(a))*.5
    const x0=front[0]+(front[2]-front[0])*k,x1=rear[0]+(rear[2]-rear[0])*k
    const d0=front[1]+(front[3]-front[1])*k,d1=rear[1]+(rear[3]-rear[1])*k
    return [x0+(x1-x0)*t,y+rise*Math.sin(a)+lift,d0+(d1-d0)*t]
  }
  for(let i=0;i<n;i++){
    roofQuad(f,v(i,0),v(i+1,0),v(i+1,1),v(i,1))
    if(lod<2)for(let k=1;k<12;k++){
      const t=k/12
      roofQuad(f,v(i,t-.003,.025),v(i+1,t-.003,.025),v(i+1,t+.003,.025),v(i,t+.003,.025),0xa2a39f)
    }
  }
}

function gable(f:Face,x:number,w:number,y:number,rise:number,lod:number,col:number,d=0){
  const n=segs(lod)
  const at=(i:number,outer=0):Vertex=>{
    const a=Math.PI*i/n
    return [x-(w/2+outer)*Math.cos(a),y+(rise+outer)*Math.sin(a),d+.035]
  }
  for(let i=0;i<n;i++){
    const a=at(i),b=at(i+1)
    f.poly([a[0],y,d], [b[0],y,d], b,a,col)
    f.poly(a,b,at(i+1,.16),at(i,.16),redBrick)
  }
}

function dome(f:Face,x:number,d:number,y:number,r:number,lod:number){
  const n=segs(lod)
  turned(f,[x,d],[[r*.43,y-.17],[r*.43,y+.45],[r*.65,y+.48],[r*.85,y+.67],
    [r,y+.95],[r*.97,y+1.23],[r*.72,y+1.56],[r*.32,y+1.72],[r*.13,y+1.8],[0,y+1.8]],n,iron,.12)
  turned(f,[x,d],[[.075,y+1.75],[.075,y+2.42],[0,y+2.55]],Math.max(6,n/2),metal)
}

function quoins(f:Face,y:number,h:number,lod:number){
  for(const s of [0,f.length]){
    const x=s===0?.19:f.length-.19
    f.box(x,y,.38,h,.11,.14,trim)
    if(lod<2)for(let z=y+.25;z<y+h-.1;z+=.37)f.panel(x,z,.38,.035,.125,0xb6b4aa)
  }
}
function doors(f:Face,x:number,y:number,w:number,h:number,lod:number){
  const r=w/2,sh=y+h-r,n=lod===0?10:6
  f.panel(x,y,w,h-r,.09,wood)
  halfDisc(f,x,sh,r,.09,wood,n)
  halfDisc(f,x,sh,r+.10,.12,trim,n,r)
  f.panel(x,y,.07,h-r,.12,0xb78a60)
  if(lod<2){
    for(const s of [-1,1])for(let i=0;i<2;i++)f.panel(x+s*w*.25,y+.24+i*.85,w*.37,.7,.13,0x966841)
    f.panel(x,sh-.08,w,.1,.13,trim)
    for(const s of [-1,1])f.panel(x+s*.11,y+1.05,.05,.22,.14,0xcfb07e)
  }
}

function porch(f:Face,y:number,bottom:number,lod:number){
  const m=f.length/2,d=2.1,top=y+4.48,spring=y+2.25
  const n=lod===0?12:6
  // A landing and a continuous broad flight, with the same toe and treads
  // used by the physical approach. Only the photographed main flight.
  f.box(m,bottom,stair.width,y-bottom,stair.landing,stair.landing,stone,true)
  for(let j=1;j<=stair.count;j++){
    const h=y-j*riser,edge=stair.landing+j*tread
    f.box(m,bottom,stair.width,h-bottom,edge,tread,stone,true)
    if(!lod)f.panel(m,h-.04,stair.width,.04,edge+.004,0xb9aea1)
  }
  const back=0x6a6158
  f.panel(m,y,15.2,4.35,.025,back)
  for(const [x,w,h] of [[m-4.9,1.8,3.15],[m,3.5,3.75],[m+4.9,1.8,3.15]])doors(f,x,y,w,h,lod)
  for(const x of pillars){
    f.box(m+x,y,.58,spring-y,d+.29,.58,0xb9c3b6,true)
    f.box(m+x,y,.78,.18,d+.39,.78,trim,true)
    f.box(m+x,spring-.17,.75,.22,d+.38,.75,trim,true)
  }
  // Three real arch openings, not dark shapes stuck to a solid wall.
  for(let j=0;j<3;j++){
    const a=m+pillars[j]+.29,b=m+pillars[j+1]-.29,rise=j===1?1.95:1.55
    const arc=(i:number):Vertex=>[a+(b-a)*i/n,spring+rise*Math.sin(Math.PI*i/n),d+.3]
    for(let i=0;i<n;i++){
      const l=arc(i),r=arc(i+1)
      f.poly(l,r,[r[0],top,d+.3],[l[0],top,d+.3],trim)
      f.poly([l[0],l[1],d-.15],[r[0],r[1],d-.15],r,l,0xb0a99b)
      f.poly([r[0],top,d-.15],[l[0],top,d-.15],[l[0],l[1],d-.15],[r[0],r[1],d-.15],trim)
    }
  }
  f.box(m,top,15.6,.38,d+.65,d+.65,trim,true)
  // The brick scalloped parapet and central masonry cross are part of the
  // building itself. The undated inscriptions are deliberately omitted.
  for(const [x,w,h] of [[m-5.3,4.9,1.15],[m,5.7,1.6],[m+5.3,4.9,1.15]])
    gable(f,x,w,top+.38,h,lod,trim,d+.58)
  f.panel(m,top+.47,.17,.87,d+.65,redBrick)
  f.panel(m,top+.99,.65,.16,d+.65,redBrick)
}

export const place:Place={name:'svitla-church',buildings:[[churchId,{
  shell({building,b,y,bottom,elevation,lod}){
    const p=building.p
    if(p.length!==8)return false
    const main=y+7.6,wing=y+6.85,rise=5.1,wingRise=3.5
    const f=new Face(p[7],p[6],b),m=f.length/2
    for(let i=0;i<p.length;i++){
      const wall=new Face(p[(i+1)%p.length],p[i],b),w=wall.length
      if(i===6){
        wall.panel(m,bottom,w,wing-bottom,0,frontPink,b.stucco)
        wall.panel(m,wing,15.5,main-wing,0,frontPink,b.stucco)
        for(const x of [m-12.4,m+12.4])archWindow(wall,x,y+2.7,1.5,2.8,lod)
        continue
      }
      const hall=i===1||i===2||i===3,top=hall?main:wing
      wall.panel(w/2,bottom,w,top-bottom,0,pink,b.stucco)
      wall.panel(w/2,bottom,w,y+.4-bottom,.025,stone,b.basement)
      wall.box(w/2,top-.24,w,.24,.14,.15,trim)
      quoins(wall,y+.4,top-y-.4,lod)
      const count=Math.max(2,Math.round(w/(hall?3.5:3.8)))
      for(let j=0;j<count;j++){
        const x=(j+.5)*w/count
        wall.panel(x,y+.58,1.12,1.36,.055,glass)
        if(lod<2)wall.panel(x,y+.53,1.28,.09,.075,trim)
        archWindow(wall,x,y+2.55,1.45,hall?3.7:3.0,lod)
      }
    }
    // Long barrel, running from the street-facing gable to the end of the T.
    const left=10.12,right=25.5
    barrel(f,[left,0,right,0],[9.43,-32.92,24.09,-33.18],main,rise,lod)
    gable(f,(left+right)/2,right-left,main,rise,lod,frontPink)
    const rear=new Face(p[3],p[2],b)
    gable(rear,rear.length/2,rear.length,main,rise,lod,pink)
    for(const x of [-4.35,0,4.35]){
      archWindow(f,m+x,main+.6,1.35,2.55,lod)
      archWindow(rear,rear.length/2+x,main+.35,1.2,2.3,lod)
    }
    // Low perpendicular vaults over the two wings. Gables close the ends.
    for(const [a,c,depth] of [[0,7,10.15],[6,5,10.1]] as const){
      const side=new Face(p[a],p[c],b),w=side.length
      barrel(side,[0,0,w,0],[0,-depth,w,-depth],wing,wingRise,lod)
      gable(side,w/2,w,wing,wingRise,lod,pink)
      archWindow(side,w/2,wing+.45,1.15,1.8,lod)
      dome(side,w/2,-depth*.47,wing+wingRise,1.13,lod)
    }
    // Main side walls close the junction where the lower transverse roof
    // meets the taller vault, with no second building or changed outline.
    for(const x of [left,right]){
      const a:Vertex=[x,wing,0],c:Vertex=[x,wing,-10]
      const h:Vertex=[x,main,0],k:Vertex=[x,main,-10]
      if(x===left)f.poly(a,c,k,h,pink);else f.poly(c,a,h,k,pink)
    }
    for(const d of [-3.1,-16.3,-29.4])dome(f,m+(d/33)*.96,d,main+rise,1.58,lod)
    porch(f,landing(building,elevation),bottom,lod)
    return true
  }
}]]}
