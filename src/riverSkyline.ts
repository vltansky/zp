import {riverSteps,tileRed} from './riverSteps.ts'
import {krutSections,krutWall,krutRise,krutRidge} from './krutTowerPlan.ts'
import {delegated} from './profiles.ts'
import {buildingStyle,windowCount} from './buildingStyle.ts'
import {palaceId,palaceParts,wingEnd} from './palacePlan.ts'
import type {Building,Point} from './types.ts'
import type {BuildingHooks} from './places/place.ts'
import {key} from './grid.ts'

type Block={first:number;start:number;ring:Point[];top:number}

// Approximate blocked sky at the lower and upper corners of each wall.
// Use the largest apparent elevation of a neighbouring roof, so a single
// long wall and the same wall split at several nodes give identical shade.
function shelter(blocks:Block[],positions:number[],tint:number[]){
  if(blocks.length<2)return
  const reach=64,bins=new Map<number,Block[]>()
  for(const block of blocks){
    let left=Infinity,right=-Infinity,near=Infinity,far=-Infinity
    for(const [x,z] of block.ring){
      left=Math.min(x,left);right=Math.max(x,right)
      near=Math.min(z,near);far=Math.max(z,far)
    }
    for(let i=Math.floor(left/reach)-1;i<=Math.floor(right/reach)+1;i++)
      for(let j=Math.floor(near/reach)-1;j<=Math.floor(far/reach)+1;j++){
        const k=key(i,j),bin=bins.get(k)
        if(bin)bin.push(block)
        else bins.set(k,[block])
      }
  }
  for(let i=0;i<blocks.length;i++){
    const owner=blocks[i],end=blocks[i+1]?.first??positions.length/3
    for(let n=owner.first;n<end;n++){
      const x=positions[3*n],y=positions[3*n+1],z=positions[3*n+2]
      const nearby=bins.get(key(Math.floor(x/reach),Math.floor(z/reach)))
      if(!nearby)continue
      let loss=0
      for(const block of nearby){
        const h=block.top-y
        if(block===owner||h<=0)continue
        const p=block.ring
        let d2=reach*reach
        for(let a=0,b=p.length-1;a<p.length;b=a++){
          const u=p[a][0]-p[b][0],v=p[a][1]-p[b][1]
          const dx=x-p[b][0],dz=z-p[b][1]
          const t=Math.max(0,Math.min(1,(u*dx+v*dz)/(u*u+v*v||1)))
          d2=Math.min(d2,(dx-t*u)**2+(dz-t*v)**2)
        }
        loss=Math.max(loss,h*h/(h*h+d2+36)*(1-d2/(reach*reach)))
      }
      // The shader linearises this colour. Keep a cooler diffuse fill at
      // the foot of a block and leave the window emission codes untouched.
      tint[4*n]*=1-.28*loss
      tint[4*n+1]*=1-.25*loss
      tint[4*n+2]*=1-.20*loss
    }
  }
}

// A seam at every corner keeps the local bay count independent of the
// neighbouring wall. All faces, including the hotel, share one indexed draw.
export function skylineWalls(buildings:Building[],height:(x:number,z:number)=>number,
  hooks?:ReadonlyMap<number,BuildingHooks>){
  const positions:number[]=[],indices:number[]=[],grid:number[]=[],tint:number[]=[]
  const blocks:Block[]=[]
  function strip(a:Point,b:Point,low:number,high:number,start:number,end:number,count:number,
    width:number,levels:number,rgb:number,style:number,tip?:Point,ridge?:Point){
    const first=positions.length/3
    const [x,z]=a,[u,v]=b,[p,q]=tip??b,[s,t]=ridge??tip??a
    positions.push(x,low,z,u,low,v,p,high,q,s,high,t)
    grid.push(0,start,width,levels,count,start,width,levels,count,end,width,levels,0,end,width,levels)
    const red=(rgb>>16)/255,green=((rgb>>8)&255)/255,blue=(rgb&255)/255
    for(let k=0;k<4;k++)tint.push(red,green,blue,style)
    indices.push(first,first+1,first+2)
    if(!tip||ridge)indices.push(first,first+2,first+3)
  }
  for(const b of buildings){
    if(b.p.length<3||delegated.has(b.id))continue
    const far=hooks?.get(b.id)?.far
    if(far){
      const [p,q]=b.p,n=b.p.length,w=Math.hypot(q[0]-p[0],q[1]-p[1])
      const x=b.p.reduce((s,c)=>s+c[0],0)/n,z=b.p.reduce((s,c)=>s+c[1],0)/n
      const u=(q[0]-p[0])/w,v=(q[1]-p[1])/w,y=height(x,z)
      const corner=(i:number,h:number):Point=>{
        const a=i===1||i===2?h:-h,d=i>1?h:-h
        return [x+a*u-d*v,z+a*v+d*u]
      }
      // An open mast throws no shade on its neighbours, so its block has no top.
      blocks.push({first:positions.length/3,start:indices.length,ring:b.p,top:y})
      for(const {low,high,foot,head,tint} of far)for(let i=0;i<4;i++){
        const j=(i+1)%4
        strip(corner(i,foot),corner(j,foot),y+low,y+high,0,1,1,0,0,tint,0,corner(j,head),corner(i,head))
      }
      continue
    }
    const {type,profile,levels,rise,estimated,tint:colour}=buildingStyle(b)
    // Generic street defaults do not qualify a footprint for the skyline.
    if(!(profile||b.levels||b.height||estimated)||levels*rise<15)continue
    const ground=b.p.map(([x,z])=>height(x,z))
    const y=ground.reduce((sum,v)=>sum+v,0)/ground.length
    const bottom=Math.min(...ground)-2
    blocks.push({first:positions.length/3,start:indices.length,ring:b.p,top:y+levels*rise+.66})
    if(b.id===palaceId){
      const modes={tower:2,wing:3,podium:4,bridge:5,penthouse:6,crown:7}
      for(const {kind,ring,low,high,floors,tint} of palaceParts(b)){
        const apex:Point|undefined=kind==='crown'?
          [(ring[0][0]+ring[2][0])/2,(ring[0][1]+ring[2][1])/2]:undefined
        for(const [i,a] of ring.entries()){
          const c=ring[(i+1)%ring.length],w=Math.hypot(c[0]-a[0],c[1]-a[1])
          const base=kind==='podium'?bottom:y+low
          const mode=kind==='tower'&&w<19?8:kind==='wing'&&wingEnd(i,ring)?9:modes[kind]
          strip(a,c,base,y+high,(base-y-low)*floors/(high-low),floors,mode===9?1:Math.max(1,Math.round(w/1.65)),
            mode===9?.27:.85,floors,tint,mode*16+i%12,apex)
        }
      }
      continue
    }
    const tiers=riverSteps(b)
    if(tiers){
      for(const {ring,floors,tone,party,pitch,peak} of tiers){
        const eaves=y+floors*rise+.66
        for(const [i,a] of ring.entries()){
          const c=ring[(i+1)%ring.length],w=Math.hypot(c[0]-a[0],c[1]-a[1])
          const other=party.get(a)
          if(other===undefined)strip(a,c,bottom,eaves,(bottom-y)/rise,floors+.66/rise,
            Math.max(1,Math.round(w/3.2)),.52,floors,tone,16+i)
          else if(other<floors)strip(a,c,y+other*rise+.66,eaves,0,1,1,0,0,tone,0)
          strip(a,c,eaves,eaves+pitch,0,1,1,0,0,pitch?tileRed:0x8e8982,0,peak)
        }
      }
      continue
    }
    const parts=krutSections(b,height)
    if(parts){
      for(const part of parts)for(const [i,a] of part.ring.entries()){
        const side=krutWall(parts,part,i)
        if(!side)continue
        const end=part.ring[(i+1)%part.ring.length]
        const w=Math.hypot(end[0]-a[0],end[1]-a[1])
        const n=side.kind==='party'?0:windowCount(type,part.levels,w)
        strip(a,end,side.low,part.top,(side.low-part.base)/krutRise,part.levels+.66/krutRise,n,
          1.57*n/w,part.levels,part.tint,(w>17?16:0)+side.index%12)
        if(side.index===part.front){
          const {a:l,b:r,e,m,h,d}=krutRidge(part,w)
          const u=(end[0]-a[0])/w,v=(end[1]-a[1])/w
          const at=(x:number,z:number):Point=>[a[0]+u*x-v*z,a[1]+v*x+u*z]
          const L=at(l,m),R=at(r,m),f=part.levels
          strip(at(l,-.12),at(r,-.12),e,h,f,f+1,1,0,f,0x973939,0,R,L)
          strip(at(r,d),at(l,d),e,h,f,f+1,1,0,f,0x773634,0,L,R)
          strip(at(l,d),at(l,-.12),e,h,f,f+1,1,0,f,part.tint,0,L)
          strip(at(r,-.12),at(r,d),e,h,f,f+1,1,0,f,part.tint,0,R)
        }
      }
      continue
    }
    const tall=levels>=5&&(b.type==='apartments'||b.type==='residential'||!!estimated)
    for(const [i,a] of b.p.entries()){
      const c=b.p[(i+1)%b.p.length],w=Math.hypot(c[0]-a[0],c[1]-a[1])
      if(w<.01)continue
      if(type==='water_tower'){
        strip(a,c,bottom,y+levels*rise,0,1,1,0,0,0xa77458,0)
        continue
      }
      const n=windowCount(type,levels,w)
      const opening=(levels<6&&rise>=3.4&&w>12&&!profile?1.86:1.57)*n/w
      strip(a,c,bottom,y+levels*rise+.66,(bottom-y)/rise,levels+.66/rise,n,opening,
        levels,colour,(tall&&w>=17?16:0)+Math.abs(b.id+i*643)%12)
    }
  }
  shelter(blocks,positions,tint)
  const vertices=new Float32Array(positions),faces=new Uint32Array(indices)
  return {positions:vertices,indices:faces,select:wallSelector(blocks,vertices,faces),
    grid:new Float32Array(grid),tint:new Float32Array(tint)}
}

export const skylineReach=4390

function wallSelector(blocks:Block[],positions:Float32Array,indices:Uint32Array){
  // Projecting roofs and wings can extend past a footprint. Bound the actual
  // mesh, keeping each building's indices contiguous for transparent blending.
  const spans=blocks.map(({first,start},i)=>{
    const next=blocks[i+1]
    let left=Infinity,right=-Infinity,near=Infinity,far=-Infinity
    for(let j=3*first;j<(next?3*next.first:positions.length);j+=3){
      const x=positions[j],z=positions[j+2]
      left=Math.min(left,x);right=Math.max(right,x)
      near=Math.min(near,z);far=Math.max(far,z)
    }
    return {left,right,near,far,start,end:next?.start??indices.length}
  })
  // Keep a buffer around the shader cutoff so short moves reuse the upload.
  const step=64,reach=skylineReach+step
  let lastX=Infinity,lastZ=Infinity
  return (x:number,z:number,target:Uint32Array)=>{
    if((x-lastX)**2+(z-lastZ)**2<step*step)return
    lastX=x;lastZ=z
    let count=0
    for(const {left,right,near,far,start,end} of spans){
      const dx=Math.max(0,left-x,x-right),dz=Math.max(0,near-z,z-far)
      if(dx*dx+dz*dz>reach*reach)continue
      for(let j=start;j<end;j++)target[count++]=indices[j]
    }
    return count
  }
}
