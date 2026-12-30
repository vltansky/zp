import {tr} from '../i18n.ts'
import type {Doorway} from '../doorways.ts'

// A room behind a real door: the hall of a block of flats, or a shop. Rooms
// sit inside the shell of their building, so the window of a shop looks out
// on the actual street. Every interior is invented, see docs/doors.md.
export type RoomKind='hall'|'books'|'bake'|'pharmacy'|'market'
// Left, right, near and far edge. The origin is the door, `a` runs along the
// wall and `e` leads into the building.
type Block=readonly [left:number,right:number,near:number,far:number]
export const front=.36
export const catSpot={a:-.86,e:2.75}
export const hall={left:-1.42,right:1.42,back:6.4,roof:2.72,steps:3.7}

// Shops that let the player in, by the place of their door. The names stood
// there in 2016, see
// docs/places/sobornyi-shopfronts.md and src/eraShops.ts.
const open:readonly {title:string;x:number;z:number;kind:RoomKind}[]=[
  {title:tr('Лексика'),x:1282.2,z:532.1,kind:'books'},
  {title:tr('Кулінарія'),x:1120.8,z:405,kind:'bake'},
  {title:tr('Аптека'),x:-11.8,z:439.8,kind:'pharmacy'},
  {title:tr('Продовольча крамниця'),x:-7.2,z:434.2,kind:'market'}
]
export const openShops=open
const shopAt=(door:Doorway)=>open.find(s=>Math.hypot(s.x-door.x,s.z-door.z)<3)
export function roomBehind(door:Doorway):RoomKind|undefined{
  if(door.kind==='stair')return 'hall'
  if(door.kind==='shop')return shopAt(door)?.kind
}

export type Extent={left:number;right:number;back:number;roof:number}
// A long frontage opens only its bays beside the door.
export function extent(kind:RoomKind,door:Doorway):Extent{
  if(kind==='hall')return hall
  const [l,r]=door.span??[-2,2]
  return {left:Math.max(l+.12,-4.2),right:Math.min(r-.12,l+.12>-1.2?6.2:4.2),back:6.6,roof:2.95}
}
// Beside a door at the very end of a frontage a shelf would stand in the way.
export const shelved=(edge:number)=>Math.abs(edge)>1.1
// A wide floor has an island between the shelves, never straight ahead.
export function island(s:Extent){
  const middle=(s.left+s.right)/2
  return s.right-s.left>6.4&&shelved(middle)?middle:undefined
}
export const counterAt=(s:Extent)=>s.back-1.75
export function blocks(kind:RoomKind,s:Extent):Block[]{
  if(kind==='hall')return [
    // The flight with its rail, the cellar, the mailboxes, a pram, the cat.
    [.02,s.right,hall.steps,s.back],[s.left,.02,4.95,s.back],
    [s.left,s.left+.18,1.6,3.3],[.8,s.right,1,1.85],[catSpot.a-.1,catSpot.a+.1,catSpot.e-.1,catSpot.e+.1]
  ]
  const near=counterAt(s),list:Block[]=[
    [s.left+.95,s.right,near,near+.55],[s.left,s.right,s.back-.4,s.back]
  ]
  if(shelved(s.left))list.push([s.left,s.left+.42,1.5,near-.5])
  if(shelved(s.right))list.push([s.right-.42,s.right,1.5,near-.5])
  const middle=island(s)
  if(middle!==undefined)list.push([middle-.35,middle+.35,2.2,near-1.1])
  return list
}
const body=.3
export function roomClear(kind:RoomKind,s:Extent,a:number,e:number){
  if(a<s.left+body||a>s.right-body||e<front+body||e>s.back-body)return false
  return !blocks(kind,s).some(([l,r,n,f])=>a>l-body&&a<r+body&&e>n-body&&e<f+body)
}

export type Room={kind:RoomKind;door:Doorway;size:Extent;y:number;title?:string
  clear:(x:number,z:number)=>boolean
  at:(x:number,z:number)=>readonly [a:number,e:number]
}
type Ground=(x:number,z:number)=>number
type Wall=(x:number,z:number,r:number)=>boolean
// Undefined where the shell is too shallow: the room would show in the street.
export function roomAt(door:Doorway,ground:Ground,wall:Wall):Room|undefined{
  const kind=roomBehind(door)
  if(!kind)return
  const {x,z,nx,nz}=door,size=extent(kind,door)
  const place=(a:number,e:number)=>[x+a*nz-e*nx,z-a*nx-e*nz] as const
  let y=door.y
  for(const e of [front+.3,size.back*.35,size.back*.7,size.back])for(const t of [0,.5,1]){
    const p=place(size.left+t*(size.right-size.left),e)
    if(!wall(...p,.05))return
    // Uphill the earth inside the shell stands higher than the doorstep.
    y=Math.max(y,ground(...p)+.04)
  }
  const at=(px:number,pz:number)=>[(px-x)*nz-(pz-z)*nx,-(px-x)*nx-(pz-z)*nz] as const
  return {kind,door,size,y,title:kind==='hall'?undefined:shopAt(door)?.title,at,clear:(px,pz)=>roomClear(kind,size,...at(px,pz))}
}
// Where a visitor appears, one step in from the door.
export const entry=1.05
