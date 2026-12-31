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
  // Deep frieze, stepped cornice and the two groups of square piers.
  f.box(m,top-1.1,width+.27,1.13,2.63,2.72,0xe9edf4,true)
  f.box(m,top-.16,width+.72,.23,2.87,2.96,trim,true)
  f.box(m,top-.35,width+.52,.19,2.74,2.82,0xd9dee6,true)
  f.box(m,top-1.12,width+.39,.1,2.7,2.78,trim,true)
  if(lod!==2)f.text('ЗАПОРІЗЬКИЙ ІНСТИТУТ ЕКОНОМІКИ ТА ІНФОРМАЦІЙНИХ ТЕХНОЛОГІЙ',m,top-.94,.475,2.647,0x666678)
  for(const offset of instituteColumns){
    const x=m+offset,d=instituteColumnDepth
    f.box(x,h+.23,.96,top-h-1.52,d+.48,1.02,0xf8f8f5,true)
    f.box(x,h,1.16,.23,d+.57,1.14,0xe5e6e5,true)
    f.box(x,top-1.44,1.15,.33,d+.55,1.16,trim,true)
    if(lod<2)f.panel(x,h+.59,.66,top-h-2.34,d+.493,0xc4c8d0)
    if(lod===0){
      f.box(x,h+.23,1.07,.14,d+.53,1.1,trim)
      f.box(x,top-1.56,1.07,.12,d+.53,1.1,0xe0e2e3)
      f.box(x,top-1.26,1.22,.11,d+.61,1.22,0xf9fafc)
    }
  }
  // The entrance sits behind the piers, with a glazed transom and an
  // open dark doorway. The red plaque is on its right as seen from outside.
  f.panel(m,h,2.52,3.05,.08,0x1d2328)
  for(const side of [-1,1]){
    f.box(m+side*1.36,h,.2,3.24,.21,.22,trim)
    f.panel(m+side*1.14,h+.05,.07,2.46,.102,0xeff0f0)
    f.panel(m+side*.99,h+1.02,.044,.53,.115,0xb3b4ab)
  }
  f.box(m,h+3.05,3.1,.2,.24,.25,trim)
  f.panel(m,h+2.56,2.48,.47,.099,0x526477)
  f.panel(m,h+2.46,2.52,.1,.11,trim)
  f.panel(m+2.05,h+1.9,.57,.65,.09,0x783f48)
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
    const court=i>=instituteStair.edge&&i<=6
    if(court)f.panel(mid,bottom,length,top-bottom,0,0xc7cedf)
    else f.panel(mid,bottom,length,top-bottom,0,wall,b.stucco)
    f.panel(mid,bottom,length,y+.62-bottom,.022,plinth,b.stucco)
    f.box(mid,top-.18,length,.18,.22,.25,trim)
    f.box(mid,top-.36,length,.09,.134,.15,trim)
    for(let row=0;row<3;row++){
      const floor=y+row*instituteStorey
      if(row&&!court)f.box(mid,floor+.78,length,.081,.087,.095,trim)
      for(let k=0;k<count;k++){
        const x=length*(k+.5)/count
        if(i===instituteStair.edge&&k===2&&row===0)continue
        const sill=floor+(row===0?1.08:1.02)
        const width=Math.min(court?2.07:1.76,length/count-.58),h=row===2?1.64:1.82
        f.panel(x,sill-.052,width+.13,h+.104,.036,trim)
        f.pane(x,sill,width,h,.049,court?7:1+k%3*3)
        if(court&&lod<2)f.panel(x,sill+h*.72,width,.083,.066,0xffffff)
        if(lod===0)f.box(x,sill-.097,width+.22,.071,.123,.14,trim)
      }
    }
    if(i===instituteStair.edge)portico(f,y,top,lod)
  }
}
