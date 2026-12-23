import type {entrances} from './entrances.ts'
import {halfWidth} from './barrierStyle.ts'
import type {MapDetail} from './mapDetail.ts'

type Approach=ReturnType<typeof entrances>[number]
const cell=32
const none:readonly Approach[]=[]
// Bodies and camera rays stay under this radius. A wider query falls back to
// the whole list, so the grid never has to be right about it.
export const gridRadius=4

// Every wall check asks which entrance stairs, rails and columns are near.
// Entrances never move after the world is built, so index them once. The result
// keeps the list's order and may hold entrances that are too far to matter.
export function approachGrid(list:readonly Approach[]){
  const cells=new Map<number,Approach[]>()
  const at=(i:number,j:number)=>i*65536+j
  for(const a of list){
    // A vehicle hull widens a rotated flight on both axes at once.
    const reach=a.reach+gridRadius*Math.SQRT2
    for(let i=Math.floor((a.x-reach)/cell);i<=Math.floor((a.x+reach)/cell);i++){
      for(let j=Math.floor((a.z-reach)/cell);j<=Math.floor((a.z+reach)/cell);j++){
        const held=cells.get(at(i,j))
        if(held)held.push(a)
        else cells.set(at(i,j),[a])
      }
    }
  }
  return (x:number,z:number,radius:number):readonly Approach[]=>
    radius>gridRadius?list:cells.get(at(Math.floor(x/cell),Math.floor(z/cell)))??none
}

// Bounds of the straight fences and walls in one cell, four numbers each.
// Other fixtures have their own shapes and keep an infinite box.
export function barrierBoxes(items:readonly MapDetail[]){
  const boxes=new Float64Array(items.length*4)
  items.forEach((r,n)=>{
    const straight=(r.kind==='fence'||r.kind==='wall')&&r.p.length>1&&!r.court&&!r.fuel&&!r.shelterRoof&&!r.play&&!r.portal
    if(!straight){boxes.set([-Infinity,-Infinity,Infinity,Infinity],n*4);return}
    const [[ax,az],[bx,bz]]=r.p,w=halfWidth(r)+1e-4
    boxes.set([Math.min(ax,bx)-w,Math.min(az,bz)-w,Math.max(ax,bx)+w,Math.max(az,bz)+w],n*4)
  })
  return boxes
}
