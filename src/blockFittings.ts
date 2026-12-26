import {hash} from './buildingStyle.ts'
import {Bond} from './bond.ts'
import type {GroundCoat} from './groundCoats.ts'
import type {Face} from './masonry.ts'
import {occupied} from './distantWindows.ts'

// Widths of the openings in ordinary blocks. On the August 2016 street
// panoramas a bedroom or kitchen window is taller than wide, 1.2 to 1.35 m by
// 1.45 m, and only the living room is a broad three-casement one. The old single
// width of 1.57 m made every window a square. docs/block-walls.md
export const meanWidth=1.36
export function blockWindow(column:number,wall:number,bay:number,living:boolean,tall:boolean){
  if(living&&bay>2.7)return tall?2.05:1.92
  const seed=hash(wall*31+column*7+5)
  const width=seed<.4?1.2:seed<.75?1.32:seed<.9?1.42:bay>2.9?1.78:1.42
  return Math.min(bay*.7,width+(tall?.12:0))
}

// Fourteen openings on 42 m of 3 Profspilok square, and the same rhythm on
// Hastello 6: one every three metres, each third of them a balcony.
export const denseColumns=(length:number)=>Math.floor(length/3)

// Three casements belong to a wide opening, two to a narrow one. The distant
// wall already knows which panes are lit, so keep that.
export function sashFor(pane:number,width:number){
  const i=pane%12,lit=occupied.has(i)
  if(width>1.6)return i%3===1?i:lit?4:1+3*[0,2,3][i%3]
  return i%3!==1?i:lit?6:i===1?0:i===7?8:3
}

// About one opening in five has an air conditioner beside it. An estimate by
// eye from the same panoramas, not a count.
export const cooled=(seed:number)=>hash(seed)>.8

// One flat's insulation or fresh render, laid by its owner over two bays.
const patchTones=[0xc6c3b9,0xbfb399,0xaeb6aa,0xbab5a8,0xb3a58c]
export function flatPatch(wall:number,pair:number,floor:number){
  const seed=wall*17+pair*389+floor*53
  return hash(seed)>.955?patchTones[Math.floor(hash(seed+3)*patchTones.length)]:undefined
}

// One storey of painted render over the brick, closed by a narrow belt under the
// next row of sills. A passage leaves its opening out through the spans.
export function paintGroundFloor(f:Face,coat:GroundCoat,spans:readonly (readonly number[])[],floor:number,plinth:number,rise:number,bonded:boolean,fine:boolean){
  const {stucco}=f.batches,height=rise-plinth+.22
  for(const [x,span] of spans){
    const first=stucco.positions.length/3
    f.panel(x,floor+plinth,span,height,.02,coat.tone,stucco,3.64,.8)
    if(bonded&&coat.grooved)(stucco.bond??=new Bond()).courses(first,span,height)
    if(fine)f.box(x,floor+rise+.18,span,.1,.07,.09,coat.tone)
  }
}

// Rain pipes stand every nineteen metres or so, each on the joint between two
// openings that is nearest, so none crosses a window.
export function pipeBays(length:number,joints:number[]){
  const gaps=Math.floor(length/19),out:number[]=[]
  for(let i=1;i<=gaps&&joints.length;i++){
    const at=length*i/(gaps+1)
    out.push(joints.reduce((best,x)=>Math.abs(x-at)<Math.abs(best-at)?x:best))
  }
  return out
}

// The skyline of an ordinary block on the August 2016 street panoramas: a thin
// guard rail along the edge, brick vent stacks behind it and a few aerials.
// Rail height and stack spacing are estimates. One quad per bar: nobody stands
// by the rail, and the back is never seen from the street. All of it stays within
// 1.2 m of the edge, because helicopters land on the flat middle.
export function blockRoof(f:Face,top:number,seed:number,fine:boolean){
  const w=f.length,iron=0x4a4744
  if(fine){
    for(const h of [.42,.86])f.panel(w/2,top+h,w-.3,.028,-.08,iron)
    const posts=Math.round(w/2.1)
    for(let i=0;i<=posts;i++)f.panel(.15+(w-.3)*i/posts,top,.03,.88,-.075,iron)
  }
  const stacks=Math.max(1,Math.round(w/13))
  for(let i=0;i<stacks;i++){
    const x=w*(i+.5)/stacks+(hash(seed+i)-.5)*2.4,h=.95+.35*hash(seed+i*7)
    f.box(x,top,1.35,h,-.5,.6,0xa8957c,true)
    f.box(x,top+h,1.5,.1,-.43,.74,0x6d6a65,true)
    if(!fine||hash(seed+i*13)<.45)continue
    const mast=2.3+1.6*hash(seed+i*3)
    f.panel(x+1.6,top,.035,mast,-1.1,iron)
    for(const [y,span] of [[mast-.12,1],[mast-.4,.76],[mast-.68,.52]])f.panel(x+1.6,top+y,span,.022,-1.09,iron)
  }
}
