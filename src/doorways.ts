import type {Doorstep} from './doorsteps.ts'
import type {Face} from './masonry.ts'

// stair: a block of flats with a buzzer. home: a private house. shop: a
// shopfront, with its name, row of hours and reach of
// the frontage to both sides of the door. door: any other entrance.
export type DoorKind='stair'|'home'|'shop'|'door'
export type Doorway={kind:DoorKind;x:number;y:number;z:number;nx:number;nz:number;name?:string;row?:number;span?:readonly [left:number,right:number];steps?:Doorstep[]}
// The drawing code marks each door it draws, so a door answers exactly where
// it is seen. Parallel page generators must never share a current facade.
export const doorways=new WeakMap<object,Doorway[]>()
export function markDoor(f:Face,kind:DoorKind,u:number,y:number,more?:Pick<Doorway,'name'|'row'|'span'>){
  const d=.2
  doorways.get(f.batches)?.push({kind,x:f.x+u*f.u-d*f.v,y,z:f.z+u*f.v+d*f.u,nx:-f.v,nz:f.u,...more})
}

// Within an arm's length of the leaf and turned to it. Someone walking along
// a row of shops looks past the doors and gets no prompt.
const doorReach=1.75
type Visitor={x:number;y:number;z:number;yaw:number}
export function doorAhead(lists:Iterable<readonly Doorway[]>,p:Visitor){
  let best:Doorway|undefined,nearest=doorReach
  const s=Math.sin(p.yaw),c=-Math.cos(p.yaw)
  for(const list of lists)for(const door of list){
    const dx=door.x-p.x,dz=door.z-p.z
    if(Math.abs(dx)>doorReach||Math.abs(dz)>doorReach||Math.abs(door.y-p.y)>1.1)continue
    const d=Math.hypot(dx,dz)
    if(d>=nearest||s*door.nx+c*door.nz>-.6||-dx*door.nx-dz*door.nz<-.1)continue
    best=door;nearest=d
  }
  return best
}
