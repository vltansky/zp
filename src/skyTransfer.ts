import {key,size} from './grid.ts'
import {terrainStep} from './lawnField.ts'
import type {Building} from './types.ts'
import type {World} from './geography.ts'
import {buildingStyle} from './buildingStyle.ts'
import {BufferAttribute,type BufferGeometry,type Group,Mesh} from 'three'

// Sample the same world-aligned roof raster on both sides of a page seam.
// A two-metre cell can represent a narrow wing. The outer ring only casts.
const step=2,pad=20,stride=size/step+2*pad+1
const count=size/terrainStep+1
const rays=Array.from({length:12},(_,n)=>{
  const a=n*Math.PI/6
  return [2,3,4,6,9,13,19].map(r=>{
    const x=Math.round(r*Math.cos(a)),z=Math.round(r*Math.sin(a))
    return {offset:x+stride*z,d2:(x*x+z*z)*step*step}
  })
})

export type Roof={p:Building['p'];height:number;tint:number}
export function bakeSky(x0:number,z0:number,roofs:Roof[]){
  const heights=new Float64Array(stride*stride),colors=new Uint32Array(heights.length)
  // Scan-convert footprints rather than their bounding boxes. In particular,
  // the open centre of a U-shaped block must see the opposite wing.
  for(const {p,height,tint} of roofs){
    const cuts:number[]=[]
    let lo=stride,hi=0
    for(const [,z] of p){
      const row=(z-z0)/step+pad
      lo=Math.min(lo,row);hi=Math.max(hi,row)
    }
    for(let j=Math.max(0,Math.ceil(lo));j<Math.min(stride,hi);j++){
      const z=z0+(j-pad)*step
      cuts.length=0
      for(let n=0,m=p.length-1;n<p.length;m=n++){
        const [x1,z1]=p[m],[x2,z2]=p[n]
        if((z1>z)!==(z2>z))cuts.push((x1+(x2-x1)*(z-z1)/(z2-z1)-x0)/step+pad)
      }
      cuts.sort((a,b)=>a-b)
      for(let n=1;n<cuts.length;n+=2){
        for(let i=Math.max(0,Math.ceil(cuts[n-1]));i<Math.min(stride,cuts[n]);i++){
          const at=j*stride+i
          if(height>heights[at]||height===heights[at]&&tint>colors[at]){
            heights[at]=height;colors[at]=tint
          }
        }
      }
    }
  }
  // Cosine-weighted blocked sky is sin²(horizon angle). Return a fraction
  // of that light tinted by the facing surface (single diffuse bounce).
  // Alpha stores the mean blocker height for the falloff up a facade.
  const field=new Float32Array(count*count*4)
  if(!roofs.length)return field
  for(let j=0;j<count;j++)for(let i=0;i<count;i++){
    const at=(j*terrainStep/step+pad)*stride+i*terrainStep/step+pad,k=(j*count+i)*4
    let total=0
    for(const ray of rays){
      let blocked=0,hit=0
      for(const {offset,d2} of ray){
        const h=heights[at+offset]
        if(!h)continue
        const weight=h*h/(h*h+d2)
        if(weight>blocked){blocked=weight;hit=at+offset}
      }
      if(!blocked)continue
      total+=blocked
      for(let c=0;c<3;c++){
        const albedo=((colors[hit]>>(16-8*c))&255)/255
        field[k+c]+=blocked*(1-.55*albedo*albedo)/rays.length
      }
      field[k+3]+=blocked*heights[hit]
    }
    if(total)field[k+3]/=total
  }
  return field
}

export function pageSky(world:World,i:number,j:number,terrain:BufferGeometry){
  const nearby=new Set<Building>()
  for(let z=j-1;z<=j+1;z++)for(let x=i-1;x<=i+1;x++){
    const cell=world.cells.get(key(x,z))
    if(cell)for(const b of cell.walls)nearby.add(b)
  }
  const field=bakeSky(i*size,j*size,Array.from(nearby,b=>{
    const {levels,rise,tint}=buildingStyle(b)
    return {p:b.p,height:levels*rise,tint}
  }))
  const ground=terrain.attributes.position
  const sky=new Uint8Array(ground.count*3)
  for(let n=0;n<ground.count;n++)for(let c=0;c<3;c++)sky[n*3+c]=Math.round(255*field[n*4+c])
  terrain.setAttribute('skyLoss',new BufferAttribute(sky,3,true))
  return (buildings:Group)=>buildings.traverse(mesh=>{
    if(!(mesh instanceof Mesh)||!mesh.material.userData.wallShade)return
    const g:BufferGeometry=mesh.geometry,{position,normal}=g.attributes
    const loss=new Uint8Array(position.count*3)
    for(let n=0;n<position.count;n++){
      // Read outside the wall. Large buildings may straddle the page edge.
      const x=(position.getX(n)+4*normal.getX(n)-i*size)/terrainStep
      const z=(position.getZ(n)+4*normal.getZ(n)-j*size)/terrainStep
      const index=Math.max(0,Math.min(count-1,Math.round(z)))*count+Math.max(0,Math.min(count-1,Math.round(x)))
      const k=index*4,up=Math.max(0,position.getY(n)-ground.getY(index))
      const weight=Math.max(0,1-up/Math.max(1,field[k+3]))
      for(let c=0;c<3;c++)loss[n*3+c]=Math.round(255*weight*field[k+c])
    }
    g.setAttribute('skyLoss',new BufferAttribute(loss,3,true))
  })
}
