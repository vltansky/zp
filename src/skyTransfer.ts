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
  const dx=Math.cos(a),dz=Math.sin(a)
  const samples=[2,3,4,6,9,13,19].map(r=>{
    const x=Math.round(r*dx),z=Math.round(r*dz)
    return {offset:x+stride*z,d2:(x*x+z*z)*step*step}
  })
  return {dx,dz,samples}
})
// The same rays laid out flat, a page reads them ninety thousand times.
const far=rays[0].samples.length
const offsets=Int32Array.from(rays.flatMap(r=>r.samples.map(s=>s.offset))),d2s=Float64Array.from(rays.flatMap(r=>r.samples.map(s=>s.d2)))

export type Roof={p:Building['p'];height:number;tint:number}
export function bakeSky(x0:number,z0:number,roofs:Roof[],direction?:Float32Array){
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
  const squares=heights.map(h=>h*h)
  for(let j=0;j<count;j++)for(let i=0;i<count;i++){
    const at=(j*terrainStep/step+pad)*stride+i*terrainStep/step+pad,k=(j*count+i)*4
    let total=0,mx=0,mz=0
    for(let ray=0,n=0;ray<rays.length;ray++){
      let blocked=0,hit=0
      for(const end=n+far;n<end;n++){
        const h2=squares[at+offsets[n]]
        if(h2===0)continue
        const weight=h2/(h2+d2s[n])
        if(weight>blocked){blocked=weight;hit=at+offsets[n]}
      }
      if(!blocked)continue
      const {dx,dz}=rays[ray]
      total+=blocked
      mx+=dx*blocked;mz+=dz*blocked
      for(let c=0;c<3;c++){
        const albedo=((colors[hit]>>(16-8*c))&255)/255
        field[k+c]+=blocked*(1-.55*albedo*albedo)/rays.length
      }
      field[k+3]+=blocked*heights[hit]
    }
    if(total){
      field[k+3]/=total
      // First angular moment of the lost sky. A wall facing an open
      // street should see less obstruction than the courtyard side.
      if(direction){
        direction[k/2]=mx/total
        direction[k/2+1]=mz/total
      }
    }
  }
  return field
}

export function pageSky(world:World,i:number,j:number,terrain:BufferGeometry){
  const nearby=new Set<Building>()
  for(let z=j-1;z<=j+1;z++)for(let x=i-1;x<=i+1;x++){
    const cell=world.cells.get(key(x,z))
    if(cell)for(const b of cell.walls)nearby.add(b)
  }
  const direction=new Float32Array(count*count*2)
  const field=bakeSky(i*size,j*size,Array.from(nearby,b=>{
    const {levels,rise,tint}=buildingStyle(b)
    return {p:b.p,height:levels*rise,tint}
  }),direction)
  const ground=terrain.attributes.position
  const sky=new Uint8Array(ground.count*3)
  for(let n=0;n<ground.count;n++)for(let c=0;c<3;c++)sky[n*3+c]=Math.round(255*field[n*4+c])
  terrain.setAttribute('skyLoss',new BufferAttribute(sky,3,true))
  // Approximate a vertical receiver with the angular weight 1 + N·ray.
  // The opposite direction gets zero weight, open sky stays neutral and
  // a uniform ring of blockers has the same effect on every orientation.
  function weight(at:number,nx:number,nz:number,y:number){
    const up=Math.max(0,y-ground.getY(at))
    const fade=Math.max(0,1-up/Math.max(1,field[4*at+3]))
    return fade*(1+nx*direction[2*at]+nz*direction[2*at+1])
  }
  return (buildings:Group)=>buildings.traverse(mesh=>{
    if(!(mesh instanceof Mesh)||!mesh.material.userData.wallShade)return
    const g:BufferGeometry=mesh.geometry,{position,normal}=g.attributes
    const loss=new Uint8Array(position.count*3)
    for(let n=0;n<position.count;n++){
      // Read outside the wall. Large buildings may straddle the page edge.
      const nx=normal.getX(n),nz=normal.getZ(n),y=position.getY(n)
      const x=Math.max(0,Math.min(count-1,(position.getX(n)+4*nx-i*size)/terrainStep))
      const z=Math.max(0,Math.min(count-1,(position.getZ(n)+4*nz-j*size)/terrainStep))
      // Interpolate on the same triangles as the terrain. Rounding to
      // the nearest sample made adjacent windows jump in four-metre bands.
      const u=Math.min(count-2,Math.floor(x)),v=Math.min(count-2,Math.floor(z))
      const a=x-u,b=z-v,k=v*count+u,lower=a+b<=1
      const corner=lower?k:k+count+1,right=k+1,down=k+count
      const wc=Math.abs(1-a-b)*weight(corner,nx,nz,y)
      const wr=(lower?a:1-b)*weight(right,nx,nz,y)
      const wd=(lower?b:1-a)*weight(down,nx,nz,y)
      for(let c=0;c<3;c++){
        const value=wc*field[4*corner+c]+wr*field[4*right+c]+wd*field[4*down+c]
        loss[n*3+c]=Math.round(255*Math.min(1,Math.max(0,value)))
      }
    }
    g.setAttribute('skyLoss',new BufferAttribute(loss,3,true))
  })
}
