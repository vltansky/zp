import type {EntrancePlace} from '../place.ts'
import type {Building,Elevation} from '../../types.ts'

export const motorHall=113812701
// Distance along the street face from its west end. Two views show the
// opening and the raised bay. Width and soffit clearance are estimates.
export const centre=25.5,half=2.85

export function portal({p}:Building,grade:Elevation){
  const [[x,z],[a,b],[c,d],[ex,ez]]=p
  const w=Math.hypot(ex-x,ez-z),u=(ex-x)/w,v=(ez-z)/w
  // The back edge diverges by 8 mm. Cover both corners so a tyre cannot
  // catch the rear wall between the collision cut and the mapped outline.
  const depth=Math.max((a-x)*v-(b-z)*u,(c-x)*v-(d-z)*u)
  const head=Math.max(grade(x+centre*u,z+centre*v),grade(a+centre*u,b+centre*v))+4
  return {depth,head,along:(px:number,pz:number)=>(px-x)*u+(pz-z)*v,
    inside(px:number,pz:number,r=0){
      const d=(px-x)*v-(pz-z)*u
      return d>=-r&&d<=depth+r&&Math.abs((px-x)*u+(pz-z)*v-centre)<half-r
    }}
}

export const place:EntrancePlace={name:'market-buildings',interiors:[[motorHall,(building,grade)=>{
  const arch=portal(building,grade)
  return {
    floor:()=>undefined,
    ceiling:(x,z,y)=>y<arch.head&&arch.inside(x,z)?arch.head:undefined,
    blocked:(x,z,r,y)=>arch.inside(x,z,r)&&(y===undefined||y<arch.head)?false:undefined
  }
}]]}
