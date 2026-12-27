import {owners} from './damageParts.ts'
import {key,size} from './geography.ts'
import type {Blocker} from './street.ts'
import {climbs,type Climb} from './fenceClimb.ts'
import {isReleased} from './looseCars.ts'

// A page holds hundreds of blocks and every walker, car and wheel asks about
// them each frame, so each list gets a grid of 4 m squares on first use. It
// lives as long as the page's list and is rebuilt if the list grew.
const square=4
type Grid={count:number,squares:Map<number,number[]>}
const grids=new WeakMap<Blocker[],Grid>()
const at=(i:number,j:number)=>i*0x400000+j
const cell=(v:number)=>Math.floor(v/square)

function gridOf(blocks:Blocker[]){
  const known=grids.get(blocks)
  if(known?.count===blocks.length)return known.squares
  const squares=new Map<number,number[]>()
  blocks.forEach(([x,z,d],n)=>{
    for(let i=cell(x-d);i<=cell(x+d);i++)for(let j=cell(z-d);j<=cell(z+d);j++){
      const list=squares.get(at(i,j))
      if(list)list.push(n)
      else squares.set(at(i,j),[n])
    }
  })
  grids.set(blocks,{count:blocks.length,squares})
  return squares
}

// The earliest block in the page's own order, the one a full scan would meet.
function blockIn(blocks:Blocker[],x:number,z:number,r:number,climb?:Climb){
  const squares=gridOf(blocks)
  let first=blocks.length
  for(let i=cell(x-r);i<=cell(x+r);i++)for(let j=cell(z-r);j<=cell(z+r);j++){
    for(const n of squares.get(at(i,j))??[]){
      if(n>=first)break
      const [a,b,d,,car,fence]=blocks[n]
      // A parked car's blocks go with it once it is pushed loose.
      if((x-a)**2+(z-b)**2<(r+d)**2&&!(car&&isReleased(car[0],car[2]))&&!climbs(climb,fence)&&!owners.get(blocks[n])?.down)first=n
    }
  }
  return first<blocks.length?blocks[first]:undefined
}

// Seats belong to the page holding their midpoint. The end of a long
// bench, and a basket set beside it, can extend into the adjacent page.
export function blockAt(pages:ReadonlyMap<number,{blocks:Blocker[]}>,x:number,z:number,r:number,climb?:Climb){
  const margin=r+2.8
  for(let i=Math.floor((x-margin)/size);i<=Math.floor((x+margin)/size);i++){
    for(let j=Math.floor((z-margin)/size);j<=Math.floor((z+margin)/size);j++){
      const page=pages.get(key(i,j))
      const block=page&&blockIn(page.blocks,x,z,r,climb)
      if(block)return block
    }
  }
}

export function overlapsBlock(pages:ReadonlyMap<number,{blocks:Blocker[]}>,x:number,z:number,r:number,climb?:Climb){
  return !!blockAt(pages,x,z,r,climb)
}
