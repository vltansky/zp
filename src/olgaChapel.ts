import * as T from 'three'
import {Face,type Batches,type Vertex} from './masonry.ts'
import type {Building,Elevation,Point} from './types.ts'

type Cap=(b:Batches,ring:Point[],y:number,tint:number)=>void

// Chapel of St Olga in Labour Glory park (OSM 469896872), opened
// 12.10.2012. Two zabytki.in.ua photos and its description set the form: a
// Greek cross under segmental gables, paired columns and a mosaic saint on
// each arm, red granite plinth, cream walls, brown metal roofs and one
// central drum and dome. The OSM square sets the arm ends; arm width and
// all heights are estimates. Notes: docs/places/labour-park.md
export const olgaChapelId=469896872

const plinth=0x7a4236,wall=0xe6dbc2,trim=0xf1ece0,roof=0x5a3b2f,gold=0xc9a14a,glassDark=0x26303a
const icon=0x9b6b45
const base=1.0,cornice=5.3,rise=1.3,drum=1.7,domeRise=2.1

const clockwise=(p:Point[])=>T.ShapeUtils.isClockWise(p.map(([x,z])=>new T.Vector2(x,z)))?p:p.slice().reverse()

// Both windings, so a curved shell reads from any side without fixing
// the order of every generated quad.
function sheet(f:Face,a:Vertex,b:Vertex,c:Vertex,d:Vertex,col:number,shade=1){
  f.poly(a,b,c,d,col,shade)
  f.poly(d,c,b,a,col,shade)
}

// Segmental arch over [-half,half]: height above the springing line.
const archY=(x:number,half:number)=>{
  const r=(rise*rise+half*half)/(2*rise)
  return Math.sqrt(Math.max(0,r*r-x*x))-(r-rise)
}

export function drawOlgaChapel(building:Building,b:Batches,grade:Elevation,lod:0|1|2,cap:Cap){
  const {p}=building
  if(p.length!==4)return false
  const sq=clockwise(p)
  const floor=Math.max(...sq.map(q=>grade(...q)))
  const bottom=Math.min(...sq.map(q=>grade(...q)))-.3
  const [o,s1,,s3]=sq
  const L1=Math.hypot(s1[0]-o[0],s1[1]-o[1]),L2=Math.hypot(s3[0]-o[0],s3[1]-o[1])
  const at=(s:number,t:number):Point=>[o[0]+(s1[0]-o[0])*s/L1+(s3[0]-o[0])*t/L2,o[1]+(s1[1]-o[1])*s/L1+(s3[1]-o[1])*t/L2]
  const W=Math.min(L1,L2)*.55,c1=(L1-W)/2,c2=(L2-W)/2
  // The cross outline; every third edge from the first is an arm end.
  const cross=[[c1,0],[L1-c1,0],[L1-c1,c2],[L1,c2],[L1,L2-c2],[L1-c1,L2-c2],[L1-c1,L2],[c1,L2],[c1,L2-c2],[0,L2-c2],[0,c2],[c1,c2]].map(([s,t])=>at(s,t))
  const outline=clockwise(cross)
  const fronts=new Set(outline.map((q,i)=>[q,outline[(i+1)%outline.length]] as const)
    .filter(([a,c])=>Math.abs(Math.hypot(c[0]-a[0],c[1]-a[1])-W)<.05).map(([a])=>a))
  const centre=at(L1/2,L2/2)

  cap(b,outline,floor+cornice,roof)
  for(const [i,a] of outline.entries()){
    const f=new Face(a,outline[(i+1)%outline.length],b)
    f.box(f.length/2,bottom,f.length+.16,floor+base-bottom,.08,.3,plinth)
    f.panel(f.length/2,floor+base,f.length,cornice-base,0,wall,b.stucco,3)
    f.box(f.length/2,floor+cornice-.35,f.length+.3,.35,.15,.4,trim)
    if(!fronts.has(a))continue
    const half=f.length/2,mid=half
    // Segmental gable over the arm end and its barrel roof back to the crossing.
    const n=lod===2?4:10,depth=Math.min(L1,L2)/2
    for(let k=0;k<n;k++){
      const x0=-half+k*f.length/n,x1=x0+f.length/n
      const y0=floor+cornice+archY(x0,half),y1=floor+cornice+archY(x1,half)
      sheet(f,[mid+x0,floor+cornice,0],[mid+x1,floor+cornice,0],[mid+x1,y1,0],[mid+x0,y0,0],wall)
      sheet(f,[mid+x0,y0+.12,.3],[mid+x1,y1+.12,.3],[mid+x1,y1+.12,-depth],[mid+x0,y0+.12,-depth],roof,.92)
    }
    if(lod===2)continue
    // Paired columns at both corners of the arm end.
    for(const x of [.3,.82,f.length-.82,f.length-.3]){
      f.box(x,floor+base,.36,cornice-.35-base-.4,.42,.36,trim)
      f.box(x,floor+cornice-.75,.5,.4,.49,.5,trim)
    }
    // Arched window high in the arm, the mosaic saint below it.
    f.panel(mid,floor+3.3,1.1,1.25,.03,glassDark)
    for(let k=0;k<6;k++){
      const a0=Math.PI*k/6,a1=Math.PI*(k+1)/6
      f.poly([mid+.55*Math.cos(a0),floor+4.55+.55*Math.sin(a0),.03],[mid+.55*Math.cos(a1),floor+4.55+.55*Math.sin(a1),.03],
        [mid,floor+4.55,.03],[mid,floor+4.55,.03],glassDark)
    }
    f.box(mid,floor+1.45,1.35,1.65,.06,.06,gold)
    f.panel(mid,floor+1.55,1.1,1.45,.07,icon)
  }

  // Drum on the crossing, a brown dome, a gilt lantern and the cross.
  const c=new Face(centre,[centre[0]+1,centre[1]],b)
  const r=W*.36,seg=lod===2?8:16,y0=floor+cornice+rise-.2,y1=y0+drum
  for(let k=0;k<seg;k++){
    const a0=2*Math.PI*k/seg,a1=2*Math.PI*(k+1)/seg
    const ring=(a:number,rr:number,y:number):Vertex=>[rr*Math.cos(a),y,rr*Math.sin(a)]
    sheet(c,ring(a0,r,y0),ring(a1,r,y0),ring(a1,r,y1),ring(a0,r,y1),wall)
    if(lod<2&&k%2===0){
      const am=(a0+a1)/2
      sheet(c,ring(am-.08,r+.02,y0+.4),ring(am+.08,r+.02,y0+.4),ring(am+.08,r+.02,y1-.35),ring(am-.08,r+.02,y1-.35),glassDark)
    }
    sheet(c,ring(a0,r+.15,y1),ring(a1,r+.15,y1),ring(a1,r+.15,y1+.18),ring(a0,r+.15,y1+.18),trim)
    const rows=lod===2?3:6
    for(let j=0;j<rows;j++){
      const p0=Math.PI/2*j/rows,p1=Math.PI/2*(j+1)/rows
      const dome=(a:number,ph:number):Vertex=>[(r+.1)*Math.cos(ph)*Math.cos(a),y1+.18+domeRise*Math.sin(ph),(r+.1)*Math.cos(ph)*Math.sin(a)]
      sheet(c,dome(a0,p0),dome(a1,p0),dome(a1,p1),dome(a0,p1),roof)
    }
  }
  const crown=y1+.18+domeRise
  c.box(0,crown-.05,.5,.55,.25,.5,gold)
  c.box(0,crown+.5,.3,.35,.15,.3,gold)
  if(lod<2){
    c.box(0,crown+.85,.08,1.25,.04,.08,gold)
    c.box(0,crown+1.6,.6,.08,.04,.08,gold)
    c.box(0,crown+1.35,.36,.07,.04,.08,gold)
  }
  return true
}
