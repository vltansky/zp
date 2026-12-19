import {ShapeUtils,Vector2} from 'three'
import {steps} from './facades.ts'
import {courtPoint,instituteColumnDepth,instituteColumns,instituteId,instituteStorey,instituteStair} from './institutePlan.ts'
import {Face,type Batches} from './masonry.ts'
import type {Elevation,Point} from './types.ts'

const wall=0xdce1e4, trim=0xf3f0e7, plinth=0x9a9c96

function instituteRoof(b:Batches,p:Point[],eave:number,lod:number){
  // Fit the ridge to the two axes and the portico on the 2020 image.
  // The thickness and ridge height are estimated from the courtyard view.
  const n=courtPoint(2.9,-54.5), j=courtPoint(2.9,-16.55)
  const w=courtPoint(-42,-16.75), s=courtPoint(.3,-6.6)
  const faces=[
    [p[0],p[1],j,w],[p[1],p[2],n,j],[p[2],p[3],n],[p[3],p[4],s,j,n],
    [p[4],p[5],s],[p[5],p[6],j,s],[p[6],p[7],w,j],[p[7],p[0],w]
  ]
  const height=(q:Point)=>p.includes(q)?eave:eave+(q===n?2.38:q===s?2.36:2.93)
  const buf=b.plain
  for(const [i,face] of faces.entries()){
    const start=buf.positions.length/3
    for(const q of face)buf.vertex(q[0],height(q),q[1],0x416763,0,0,[.84,.88,.91,.96,.98,.87,.96,.87][i])
    const path=face.map(([x,z])=>new Vector2(x,z))
    for(const [a,c,d] of ShapeUtils.triangulateShape(path,[]))buf.indices.push(start+d,start+c,start+a)
  }
  // The access box keys the longer wing in elevation. Keep its volume at LOD 2.
  const hatch=new Face(courtPoint(-35,-15.8),courtPoint(-27,-15.8),b)
  hatch.box(4,eave+1.62,3.5,2.09,.36,2.1,0x527074,true)
  hatch.box(4,eave+3.71,3.78,.13,.49,2.38,0x394c4e,true)
  if(lod<2)hatch.panel(4,eave+3.03,2.72,.46,.37,0x343c3b)
}

function portico(f:Face,y:number,top:number,lod:number){
  const m=f.length/2,h=y+instituteStair.rise,width=instituteStair.width
  steps(f,instituteId,y,0x8e4839)
  f.box(m,top-.96,width+.27,.84,2.63,2.72,0xe4e4de,true)
  f.box(m,top-.13,width+.57,.16,2.78,2.85,trim,true)
  f.box(m,top-.31,width+.47,.12,2.71,2.77,0xefeee7,true)
  for(const offset of instituteColumns){
    const x=m+offset,d=instituteColumnDepth
    f.box(x,h+.23,.94,top-h-1.25,d+.45,1.02,trim,true)
    f.box(x,h,1.16,.23,d+.57,1.14,0xd0d0c9,true)
    f.box(x,top-1.29,1.15,.33,d+.55,1.16,trim,true)
    if(lod===0)f.panel(x,h+.46,.62,top-h-1.93,d+.456,0xd2d6d3)
  }
  f.panel(m,h,2.87,2.96,.036,0x222a2a)
  f.box(m-1.46,h,.145,3.08,.15,.22,trim)
  f.box(m+1.46,h,.145,3.08,.15,.22,trim)
  f.box(m,h+2.96,3.07,.123,.15,.21,trim)
  f.pane(m-.78,h+.043,1.18,2.68,.078,12)
  f.panel(m+2.05,h+1.9,.51,.57,.039,0x754140)
  f.sign(m,top-.71,4.02,.59,2.642,1)
}

export function instituteBuilding(b:Batches,p:Point[],height:Elevation,lod:0|1|2){
  const heights=p.map(q=>height(...q))
  const y=heights.reduce((sum,h)=>sum+h,0)/heights.length
  const bottom=Math.min(...heights)-1.2, top=y+3*instituteStorey+.66
  instituteRoof(b,p,top,lod)
  // Faces use the same reversed OSM edges as the collision and stair plan.
  const bays=[13,10,3,17,5,2,12,4]
  for(const [i,count] of bays.entries()){
    const f=new Face(p[(i+1)%p.length],p[i],b)
    const length=f.length,mid=length/2
    f.panel(mid,bottom,length,top-bottom,0,wall,b.stucco)
    f.panel(mid,bottom,length,y+.62-bottom,.022,plinth,b.stucco)
    f.box(mid,top-.18,length,.18,.22,.25,trim)
    f.box(mid,top-.36,length,.09,.134,.15,trim)
    for(let row=0;row<3;row++){
      const floor=y+row*instituteStorey
      if(row)f.box(mid,floor+.78,length,.081,.087,.095,trim)
      for(let k=0;k<count;k++){
        const x=length*(k+.5)/count
        if(i===instituteStair.edge&&k===2&&row===0)continue
        const sill=floor+(row===0?1.08:1.02)
        const width=Math.min(1.76,length/count-.58), h=row===2?1.64:1.82
        f.panel(x,sill-.052,width+.13,h+.104,.036,trim)
        f.pane(x,sill,width,h,.049,1+k%3*3)
        if(lod===0)f.box(x,sill-.097,width+.22,.071,.123,.14,trim)
      }
    }
    if(i===instituteStair.edge)portico(f,y,top,lod)
  }
}
