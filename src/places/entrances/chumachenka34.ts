import type {Building,Point} from '../../types.ts'
import type {RowArch} from '../../passageRows.ts'
import type {EntrancePlace} from '../place.ts'

// Chumachenka 34/16. The 2016 storefronts end at 160.35 m and resume at
// 167.45 m on edge 0→3. OSM 1225026600 runs through the western bay.
// One shared drive with a central post at the street end, from memory.
// Sizes and post depth are estimates. See docs/places/pharmacy-fronts.md.
export const block=1116646805,centre=163.9,post=.54,inset=.18
export function driveway({p}:Building):RowArch|undefined{
  if(p.length!==4)return
  const [[a,b],[c,d],[e,f],[g,h]]=p,w=Math.hypot(g-a,h-b)
  if(Math.abs(w-234.4)>1)return
  const u=(g-a)/w,v=(h-b)/w,x=a+centre*u,z=b+centre*v
  // Intersect the inward normal with the slightly skew courtyard face.
  const span=(e-c)*u+(f-d)*v
  if(span<centre+4)return
  const end=((e-c)*v-(f-d)*u)/span
  const length=(c-x)*v-(d-z)*u-end*((c-x)*u+(d-z)*v)
  if(Math.abs(length-23)>1)return
  return {x,z,u,v,front:[x,z],back:[x+v*length,z-u*length],half:3.35,length,
    trim:{start:0,end,innerStart:false,innerEnd:false},clearance:3.1,
    walkOnly:false,grand:false,lavrov:false,paved:true}
}

export const place:EntrancePlace={name:'chumachenka34',interiors:[[block,(building,height)=>{
  const drive=driveway(building)
  if(!drive)return
  const {x,z,u,v,length,half,front,back}=drive
  const roof=Math.max(height(...front),height(...back))+drive.clearance
  const at=(s:number,d:number):Point=>[x+s*u+d*v,z+s*v-d*u]
  const far=(s:number)=>length+s*drive.trim!.end
  const inside=(a:number,b:number,r:number)=>{
    const s=(a-x)*u+(b-z)*v,d=(a-x)*v-(b-z)*u
    return Math.abs(s)+r<half&&d>=-r-.01&&d<=far(s)+r+.01&&
      (Math.abs(s)>=post/2+r||d<inset-r||d>inset+post+r)
  }
  return {
    shelters:[{corners:[at(-half,0),at(half,0),at(half,far(half)),at(-half,far(-half))],
      floor:Math.min(height(...front),height(...back))-.4,roof}],
    floor:()=>undefined,
    ceiling:(a,b,y)=>y<roof&&inside(a,b,0)?roof:undefined,
    blocked:(a,b,r,y)=>inside(a,b,r)&&(y===undefined||y+r<roof)?false:undefined
  }
}]]}
