import {size} from '../grid.ts'

// Field inventory and photos in docs/places/khortytsia-molodniaga.md.
// Three adjacent trunks fan apart. The fourth position is an estimate
// at the other tall crown, on the same side of the beach path.
const trees=[
  {x:-2454.6,z:28.8,h:24,width:13,a:.32,stem:{dx:.08,dz:-.11,circumference:2.86}},
  {x:-2456,z:30,h:25,width:14,a:1.73,stem:{dx:-.015,dz:.02,circumference:3.23}},
  {x:-2457.5,z:31.1,h:23,width:12,a:2.4,stem:{dx:-.21,dz:.18,circumference:2.54}},
  {x:-2444.25,z:41.25,h:24,width:15,a:.95,stem:{dx:.12,dz:.1,circumference:3.06}},
]

const grove={
  trees,
  // The coarse survey and later recovery see several peaks per crown.
  // Replace them before path avoidance can shift them into the clearing.
  replaces:(x:number,z:number)=>trees.some(t=>(t.x-x)**2+(t.z-z)**2<7.4**2)
}

export function poplarGrove(i:number,j:number){
  if(i===Math.floor(trees[0].x/size)&&j===Math.floor(trees[0].z/size))return grove
}
