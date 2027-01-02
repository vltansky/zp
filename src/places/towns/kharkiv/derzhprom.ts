import {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {inward} from '../../../classicalParts.ts'
import {blocksOf,drawBlocks,grid,strips,type Lod,type Skin,type Strip} from './parts/blocks.ts'
import {derzhpromNorthRows,derzhpromRows} from './parts/derzhpromBlocks.ts'
import type {Point} from '../../../types.ts'

// Plain reinforced concrete grid, 1928. Photographs of 2016 show five metre
// storeys with openings three quarters of the bay wide.
const concrete:Skin={wall:0xd3d2cc,trim:0xc4bfb0,roof:0x8e8e8a,floor:5,bay:4.1,wide:3.2,high:2.9,sill:1.15,parapet:.75,cornice:.35,band:.5,glass:[0,2,4,6,8]}
const ribbon:Skin={...concrete,bay:2.5,wide:2.3,high:2.6,sill:1.2}
const main=blocksOf(derzhpromRows),north=blocksOf(derzhpromNorthRows)
let mainWalls:Strip[]|undefined,northWalls:Strip[]|undefined

// Stair shafts glazed from the second storey to the parapet on narrow fronts.
function shaft(f:Face,s:Strip,y:number,bottom:number,lod:Lod){
  const tall=s.to-s.from
  if(s.from||tall<30||f.length<4.5||f.length>9)return false
  f.panel(f.length/2,bottom,f.length,y+s.to-bottom,0,concrete.wall)
  const w=f.length*.62,l=(f.length-w)/2,base=y+5,high=s.to-7
  f.panel(f.length/2,base,w,high,.03,0x485359)
  if(lod===2)return true
  const fins=Math.max(3,Math.round(w/1.1))
  for(let i=0;i<=fins;i++)f.box(l+w*i/fins,base,.2,high,.3,.3,concrete.wall)
  if(!lod)for(let h=2.5;h<high;h+=2.5)f.panel(f.length/2,base+h,w,.12,.1,concrete.trim)
  f.box(f.length/2,y+s.to-.35,f.length+.1,.35,.28,.28,concrete.trim,true)
  return true
}

// Lattice mast on the north central tower: red and white, 45 m above its roof.
function mast(f:Face,x:number,d:number,y:number,lod:Lod){
  const levels=lod===2?[[66,86],[86,108]]:[[66,76],[76,86],[86,96],[96,108]]
  for(const [i,[lo,hi]] of levels.entries()){
    const r=i===levels.length-1?.4:.95,c=i%2?0xe6e1d8:0xb9432f
    if(lod){f.box(x,y+lo,2*r,hi-lo,d+r,2*r,c,true);continue}
    for(const p of [-1,1])for(const q of [-1,1])f.box(x+p*r,y+lo,.16,hi-lo,d+q*r+.08,.16,c,true)
    for(let h=lo;h<hi;h+=2)for(const q of [-1,1]){
      const k=q*r,a=new Face(inward(f,x-r,d+k),inward(f,x+r,d+k),f.batches),b=new Face(inward(f,x+k,d-r),inward(f,x+k,d+r),f.batches)
      for(const g of [a,b])for(const e of [[0,2],[2,0]])for(const back of [false,true]){
        const l=g.length,p:[number,number,number][]=[[0,y+h+e[0],0],[l,y+h+e[1],0],[l,y+h+e[1]+.11,0],[0,y+h+e[0]+.11,0]]
        if(back)p.reverse()
        g.poly(p[0],p[1],p[2],p[3],c)
      }
    }
  }
  if(!lod)f.box(x,y+86,3,.25,d+1.5,3,0xc4bfb0,true)
}

// Open steel frame that carried advertising on the south central tower, left empty.
function frame(f:Face,x:number,d:number,y:number){
  for(const s of [-7,-3.5,0,3.5,7])f.box(x+s,y,.18,5.5,d,.18,0x77797a,true)
  for(const h of [1.2,3.3,5.4])f.box(x,y+h,14.2,.14,d+.04,.12,0x77797a,true)
  f.box(x-9,y,.12,8,d,.12,0xd8d8d4,true)
  for(const back of [false,true]){
    const l=x-8.95,r=x-5.95,lo=y+6,m=y+7,hi=y+8,e=d-.06
    for(const [p,q,c] of [[lo,m,0xffd700],[m,hi,0x0057b7]]){
      const v:[number,number,number][]=[[l,p,e],[r,p,e],[r,q,e],[l,q,e]]
      if(back)v.reverse()
      f.poly(v[0],v[1],v[2],v[3],c)
    }
  }
}

const east:readonly [Point,Point]=[[27800,10960],[27809.5,10931]]

export const place:Place={name:'kharkiv-derzhprom',buildings:[
  [34150261,{shell({b,y,bottom,lod}){
    mainWalls??=strips(main)
    drawBlocks(b,y,bottom,main,mainWalls,concrete,lod,(f,s)=>{
      if(!s.block.base)return shaft(f,s,y,bottom,lod)
      grid(f,y,s.from,s.to,bottom,ribbon,lod)
      return true
    })
    const f=new Face(east[0],east[1],b)
    const at=(p:Point):[number,number]=>[(p[0]-f.x)*f.u+(p[1]-f.z)*f.v,(p[1]-f.z)*f.u-(p[0]-f.x)*f.v]
    const [x,d]=at([27803.2,10900.2])
    f.box(x,y+63,6,2.6,d+3,6,0xc9b98f,true)
    f.box(x,y+65.6,4,.6,d+2,4,concrete.trim,true)
    mast(f,x,d,y,lod)
    if(lod<2){const [p,q]=at([27766.5,10954]);frame(f,p,q,y+58)}
    return true
  }}],
  [110260579,{shell({b,y,bottom,lod}){
    northWalls??=strips(north)
    drawBlocks(b,y,bottom,north,northWalls,concrete,lod)
    return true
  }}],
]}
