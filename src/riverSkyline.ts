import {riverSteps,tileRed} from './riverSteps.ts'
import {krutSections,krutWall,krutRise} from './krutTowerPlan.ts'
import {delegated} from './profiles.ts'
import {buildingStyle,windowCount} from './buildingStyle.ts'
import {palaceId,palaceParts,wingEnd} from './palacePlan.ts'
import type {Building,Point} from './types.ts'

// A seam at every corner keeps the local bay count independent of the
// neighbouring wall. All faces, including the hotel, share one indexed draw.
export function skylineWalls(buildings:Building[],height:(x:number,z:number)=>number){
  const positions:number[]=[],indices:number[]=[],grid:number[]=[],tint:number[]=[]
  function strip(a:Point,b:Point,low:number,high:number,start:number,end:number,count:number,
    width:number,levels:number,rgb:number,style:number,tip?:Point){
    const first=positions.length/3
    const [x,z]=a,[u,v]=b,[p,q]=tip??b,[s,t]=tip??a
    positions.push(x,low,z,u,low,v,p,high,q,s,high,t)
    grid.push(0,start,width,levels,count,start,width,levels,count,end,width,levels,0,end,width,levels)
    const red=(rgb>>16)/255,green=((rgb>>8)&255)/255,blue=(rgb&255)/255
    for(let k=0;k<4;k++)tint.push(red,green,blue,style)
    indices.push(first,first+1,first+2)
    if(!tip)indices.push(first,first+2,first+3)
  }
  for(const b of buildings){
    if(b.p.length<3||delegated.has(b.id))continue
    const {type,profile,levels,rise,estimated,tint:colour}=buildingStyle(b)
    // Generic street defaults do not qualify a footprint for the skyline.
    if(!(profile||b.levels||b.height||estimated)||levels*rise<15)continue
    const ground=b.p.map(([x,z])=>height(x,z))
    const y=ground.reduce((sum,v)=>sum+v,0)/ground.length
    const bottom=Math.min(...ground)-2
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
  return {positions:new Float32Array(positions),indices:new Uint32Array(indices),
    grid:new Float32Array(grid),tint:new Float32Array(tint)}
}
