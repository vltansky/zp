import type {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {archedPane,blocksOf,drawBlocks,grid,points,strips,type Lod,type Skin,type Strip} from './parts/blocks.ts'
import {courtRows,hotelRows} from './parts/hotelBlocks.ts'
import {post} from './parts/roofs.ts'

const CREAM=0xe3d3a8,LIGHT=0xf2eee2,PLINTH=0xe9e2cb
const range:Skin={wall:CREAM,trim:LIGHT,roof:0x77736c,floor:3.75,bay:3.6,wide:1.6,high:2.1,sill:1.1,first:.2,parapet:1,cornice:1,surround:true,glass:[1,3,5,7]}

// The plinth is channelled stone with round-arched windows in grey surrounds.
function plinth(f:Face,s:Strip,y:number,bottom:number,lod:Lod){
  const {length}=f,top=y+s.to,n=length<3?0:Math.max(1,Math.floor(length/4.4))
  f.panel(length/2,s.from?y+s.from:bottom,length,top-(s.from?y+s.from:bottom),0,PLINTH)
  if(s.from)return
  for(let i=0;i<n;i++){
    const x=(i+.5)*length/n
    if(lod===2)f.panel(x,y+1,2.2,4,.04,0x4e575b)
    else archedPane(f,x,y+1,2.2,4.2,.05,5,0x9c9c98,lod)
    if(!lod)for(let k=0;k<8;k++)f.panel(x-length/n/2,y+.7+k*.7,Math.max(.3,length/n-3),.07,.02,0xb9b29c)
  }
  f.box(length/2,top-.5,length+.1,.5,.3,.3,LIGHT,true)
  if(lod<2)f.box(length/2,bottom,length,y+.5-bottom,.12,.12,0x6b5a55)
}

const main=blocksOf(hotelRows),court=blocksOf(courtRows)
let mainWalls:Strip[]|undefined,courtWalls:Strip[]|undefined
const pillars=points([28187.5,11087,28190.8,11087.7,28194.5,11088.4,28197.7,11089.1])
const porch=blocksOf([[10,11,[28187.4,11080.4,28186.4,11085.5,28186,11087.7,28199.2,11090.4,28199.6,11088.4,28200.5,11083.2]]])
let porchWalls:Strip[]|undefined

export const place:Place={name:'kharkiv-hotel',buildings:[
  [183428956,{shell({b,y,bottom,lod}){
    mainWalls??=strips(main);porchWalls??=strips(porch)
    drawBlocks(b,y,bottom,main,mainWalls,range,lod,(f,s)=>{
      if(s.block.top>8)return false
      plinth(f,s,y,bottom,lod)
      return true
    })
    drawBlocks(b,y,bottom,porch,porchWalls,range,lod,(f,s)=>{f.panel(f.length/2,y+s.from,f.length,1,0,LIGHT);return true})
    for(const p of pillars){
      post(b,p,bottom,y+1.3,1.7,0xa4666b)
      post(b,p,y+1.3,y+10,1.3,LIGHT)
    }
    return true
  }}],
  [89503780,{shell({b,y,bottom,lod}){
    courtWalls??=strips(court)
    drawBlocks(b,y,bottom,court,courtWalls,range,lod)
    return true
  }}],
]}
