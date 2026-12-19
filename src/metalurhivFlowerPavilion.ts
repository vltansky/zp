import {Face,type Batches,type Vertex} from './masonry.ts'
import type {Building,Elevation} from './types.ts'

export const metalurhivFlowerPavilion=420159663

const fabric=0xb9b49e,green=0x315958,roof=0x426f6b,endWall=0xd8d9ce

export function drawMetalurhivFlowerPavilion(building:Building,b:Batches,grade:Elevation,lod:0|1|2){
  const [a,c,d,e]=building.p
  const near=new Face(a,e,b),far=new Face(d,c,b)
  const floor=building.p.reduce((total,p)=>total+grade(...p),0)/building.p.length
  const bottom=Math.min(...building.p.map(p=>grade(...p)))-.22
  const eave=floor+2.7

  for(const side of [new Face(c,a,b),new Face(e,d,b)]){
    side.panel(side.length/2,bottom,side.length,floor+.64-bottom,0,endWall)
    side.panel(side.length/2,floor+.64,side.length,eave-floor-.64,0,fabric)
    side.box(side.length/2,floor+.04,side.length,.21,.06,.09,green)
    side.box(side.length/2,eave-.23,side.length,.23,.11,.13,green)
    if(lod===2)continue
    const count=Math.round(side.length/2.8),span=side.length/count
    for(let i=0;i<count;i++){
      const x=span*(i+.5),tint=i%3===1?0xc4bda4:fabric
      side.panel(x,floor+.74,span-.19,1.58,.018,tint)
      side.box(x-span*.5+.08,floor+.65,.065,1.82,.045,.061,0x7b7a66)
      if(lod===0)for(const [offset,shade] of [[-.31,0xaaa58f],[.16,0xc0baa5],[.32,0xb0a992]])
        side.panel(x+span*offset,floor+.75,.03,1.55,.023,shade)
    }
  }

  // Both end caps and every distant roof profile meet the same eaves
  // on the mapped footprint. Only the number of curved strips changes.
  const segments=[16,10,6][lod]
  for(const end of [near,far]){
    end.panel(end.length/2,bottom,end.length,eave-bottom,0,endWall)
    end.panel(end.length/2,floor+.03,end.length,.21,.03,green)
  }
  for(let i=0;i<segments;i++){
    const left=i/segments,right=(i+1)/segments
    const arc=(t:number)=>eave+1.7*Math.sin(Math.PI*t)
    const ya=arc(left),yb=arc(right)
    const strip=(f:Face,u:number,v:number,y0:number,y1:number)=>{
      const x=f.length*u,z=f.length*v
      f.poly([x,eave,0],[z,eave,0],[z,y1,0],[x,y0,0],endWall)
      f.poly([x,y0-.076,.03],[z,y1-.076,.03],[z,y1,.03],[x,y0,.03],green)
    }
    strip(near,left,right,ya,yb)
    strip(far,1-right,1-left,yb,ya)
    const corners:[Face,Vertex][]=[
      [near,[near.length*left,ya,0]],[near,[near.length*right,yb,0]],
      [far,[far.length*(1-right),yb,0]],[far,[far.length*(1-left),ya,0]],
    ]
    for(const [face,point] of corners)face.vertex(b.plain,point,roof,0,0)
    b.plain.quad()
  }

  // The archive shows a shallow green portal on the short south end.
  // Fit the clear opening without adding steps or another solid footprint.
  const x=near.length*.67
  const threshold=grade(near.x+x*near.u,near.z+x*near.v)+.04
  near.box(x,threshold,1.68,2.28,.14,.2,green)
  near.box(x,threshold,.98,1.95,.152,.06,0x7b9391)
  near.box(x,threshold+1.94,1.13,.06,.17,.05,0xd0dbd5)
  for(const side of [-1,1])near.box(x+side*.49,threshold,.044,1.98,.17,.04,0xd0dbd5)
  if(lod===0)near.box(x+.36,threshold+.89,.085,.21,.22,.077,0xdce1d7,true)
}
