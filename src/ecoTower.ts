import {Face,type Batches} from './masonry.ts'
import type {Elevation,Point} from './types.ts'
import type {Frontage} from './storefronts.ts'
import {avenueFront} from './sobornyi.ts'

const shell=0xe2e2d7,metal=0x243849
const rise=3.48

// Local distances run along the avenue and back from the glazed podium.
// Keep every tangent point in the roof polygon even at the far LOD.
function towerRing(a:Point,end:Point):Point[]{
  const w=Math.hypot(end[0]-a[0],end[1]-a[1])
  const u=(end[0]-a[0])/w,v=(end[1]-a[1])/w
  const point=(x:number,d:number):Point=>[a[0]+u*x+v*d,a[1]+v*x-u*d]
  const ring=[point(3,4)]
  for(let i=0;i<=7;i++){
    const angle=i*Math.PI/14
    ring.push(point(30+6*Math.sin(angle),10-6*Math.cos(angle)))
  }
  ring.push(point(36,27),point(3,27))
  return ring
}

function curtain(f:Face,y:number,rows:number,lod:number,round:boolean){
  const w=f.length,c=w/2,n=Math.max(1,Math.round(w/(lod===2?4.5:1.72))),span=w/n
  f.panel(c,y,w,rows*rise,0,round?shell:0x254960)
  for(let j=0;j<rows;j++){
    const h=y+j*rise,terrace=round&&j>=11,stone=round||j>=11&&j<15
    if(terrace){
      f.lightStrip(c,h+.52,w,.049,.33,0xffcf9c)
      f.panel(c,h,w,3.46,.035,0x182631)
      f.box(c,h,w+.05,.61,.32,.39,shell,true)
      f.pane(c,h+.61,w,.49,.23,7,0x90afbb)
      f.box(c,h+1.1,w+.04,.055,.26,.09,metal)
      continue
    }
    if(stone)f.panel(c,h,w,rise,.02,shell)
    for(let i=0;i<n;i++){
      const x=(i+.5)*span
      f.pane(x,h+(stone?.53:.09),span*(stone?.61:.975),stone?2.21:2.72,.061,
        (i*13+j*7)%12,stone?0xbdd2db:0x91c7ed)
    }
    if(!stone)f.panel(c,h+2.84,w,.54,.063,j%2?0x365974:0x41637e)
    if(!lod)f.box(c,h,w,.066,.12,.14,stone?0xc1c5c2:metal)
  }
  if(lod<2&&!round)for(let i=0;i<=n;i++){
    f.box(i*span,y,.067,rise*11,.15,.16,metal)
    if(!lod)f.panel(i*span+.014,y,.02,rise*11,.155,0x98b8c6)
  }
  f.lightStrip(c,y+rise*rows+.11,w,.092,.21,0xa0edff)
  f.box(c,y+rise*rows,w+.04,.48,.19,.36,shell,true)
}

export function ecoTower(b:Batches,ring:Point[],y:number,bottom:number,lod:number,
  elevation:Elevation,shops:Map<Point,Frontage[]>|undefined,
  cap:(b:Batches,ring:Point[],top:number,tint:number)=>void){
  const deck=y+10.6
  cap(b,ring,deck,0x687680)
  for(const [i,a] of ring.entries()){
    const end=ring[(i+1)%ring.length],f=new Face(a,end,b),w=f.length
    f.panel(w/2,bottom,w,deck-bottom,0,metal)
    if(w>45){
      avenueFront(f,179269646,y,deck,3,lod,elevation,shops?.get(a)??[])
      const shaft=towerRing(a,end)
      cap(b,shaft,deck+16*rise,0x536477)
      for(const [j,p] of shaft.entries())
        curtain(new Face(p,shaft[(j+1)%shaft.length],b),deck,16,lod,j>=1&&j<=7)
      f.box(18,deck+16*rise,17,2.1,-9,12,metal,true)
    }else{
      for(let j=0;j<3;j++)for(let k=0;k<9;k++)
        f.pane((k+.5)*w/9,y+j*rise,w/9-.085,3.25,.07,5+j,0x99caea)
    }
    f.box(w/2,deck-.25,w+.12,.42,.21,.3,shell,true)
  }
}
