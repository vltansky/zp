import type {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {halfDisc} from '../../../turnedForms.ts'
import {blocksOf,drawBlocks,grid,strips,type Lod,type Skin,type Strip} from './parts/blocks.ts'
import {karazinRows} from './parts/karazinBlocks.ts'

const STONE=0xd1b58c,TRIM=0xdcc49e,ROOF=0x445245
// Photographs show small single windows in white frames between shallow pilasters.
const stone:Skin={wall:STONE,trim:TRIM,roof:ROOF,floor:4.55,bay:3.9,wide:1.7,high:2.35,sill:1.25,parapet:1.1,cornice:1.1,glass:[1,3,5,7]}
// The entrance canopy is not part of the stacked ranges, so it comes last.
const blocks=blocksOf([...karazinRows,[6,7.7,[27790.4,11125.1,27791.2,11128.7,27800.6,11124.9,27799,11121.5]]])
let walls:Strip[]|undefined
const TOWER=blocks[16],EAST=blocks[6]

function pilasters(f:Face,y:number,s:Strip){
  const n=Math.floor((f.length-.5)/stone.bay)
  if(n<2)return
  for(let i=0;i<=n;i++)f.box(Math.min(f.length-.3,Math.max(.3,i*f.length/n)),y+s.from,.6,s.to-s.from-1.1,.16,.16,STONE)
  f.box(f.length/2,y+s.to-5.6,f.length,.45,.3,.3,TRIM)
}

function slits(f:Face,y:number,s:Strip,lod:Lod){
  const low=Math.max(s.from,9)
  for(let i=0;i<4;i++)f.panel(f.length/2+(i-1.5)*1.75,y+low,.95,s.to-low-6,.06,0x3e3a34)
  if(!lod)for(let i=0;i<5;i++)f.box(f.length/2+(i-2)*1.75,y+low,.5,s.to-low-5.6,.4,.4,STONE)
}

function balustrade(f:Face,y:number,lod:Lod){
  f.box(f.length/2,y+1.25,f.length,.3,.1,.5,TRIM,true)
  if(lod===2){f.panel(f.length/2,y,f.length,1.25,0,STONE);return}
  const n=Math.round(f.length/4)
  for(let i=0;i<=n;i++)f.box(Math.min(f.length-.35,Math.max(.35,i*f.length/n)),y,.7,1.6,.1,.5,STONE,true)
  if(!lod)for(let x=.9;x<f.length-.6;x+=.55)f.box(x,y,.22,1.25,-.05,.2,TRIM,true)
}

// Windowless bays with a round relief under the cornice of the east range.
function medallion(f:Face,x:number,y:number,top:number,bottom:number,lod:Lod){
  f.box(x,bottom,4,y+top-bottom-1.1,.4,.4,STONE)
  if(lod===2)return
  halfDisc(f,x,y+top-4.3,1.5,.5,0xa88f6b,lod?8:14,1.15)
  f.panel(x,y+top-4.35,2.4,.14,.5,0xa88f6b)
  f.panel(x,y+top-5.3,.14,2.1,.5,0xa88f6b)
  if(!lod)for(let i=0;i<14;i++){const a=Math.PI+i*Math.PI/14,c=Math.PI+(i+1)*Math.PI/14,cy=y+top-4.3
    f.poly([x+1.5*Math.cos(a),cy+1.5*Math.sin(a),.5],[x+1.5*Math.cos(c),cy+1.5*Math.sin(c),.5],[x+1.15*Math.cos(c),cy+1.15*Math.sin(c),.5],[x+1.15*Math.cos(a),cy+1.15*Math.sin(a),.5],0xa88f6b)}
}

export const place:Place={name:'kharkiv-karazin-university',buildings:[
  [33818434,{shell({b,y,bottom,lod}){
    walls??=strips(blocks)
    drawBlocks(b,y,bottom,blocks,walls,stone,lod,(f,s)=>{
      const {block}=s
      if(block.base){f.panel(f.length/2,y+s.from,f.length,s.to-s.from,0,TRIM);return true}
      const high=s.to>block.top-.01
      if(block===TOWER&&high)balustrade(f,y+s.to,lod)
      if(block===TOWER&&f.length<16&&f.length>10&&f.v*f.length+f.u*f.length>0&&s.a[1]<11190){
        f.panel(f.length/2,s.from?y+s.from:bottom,f.length,s.to-(s.from||bottom-y),0,STONE)
        slits(f,y,s,lod)
        f.box(f.length/2,y+s.to-1.1,f.length+.1,1.1,.3,.3,TRIM,true)
        return true
      }
      grid(f,y,s.from,s.to,bottom,high?stone:{...stone,cornice:0},lod)
      if(!lod&&s.to-s.from>8)pilasters(f,y,s)
      if(block===EAST&&f.length>12&&f.u<.2&&s.a[0]>27950)medallion(f,s.a[1]>11230?2.6:f.length-2.6,y,s.to,bottom,lod)
      return true
    })
    return true
  }}],
  // The map repeats the same outline under a second id.
  [132299,{replace:()=>true}],
]}
