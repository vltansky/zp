import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'

// EVA at Соборний 167 on the August 2016 panorama, issue #161: an orange band
// with three white lozenges and a green end, posters between the entrances.
const facade:NonNullable<BuildingHooks['facade']>=({building,b,y,lod})=>{
  const p=building.p
  if(p.length!==8||lod===2)return false
  const f=new Face(p[2],p[1],b),end=f.length-1,start=end-27,base=y+3.3,h=.98
  f.box((start+end)/2,base,27,h,.62,.16,0xe9672a);f.box(end-2.2,base,4.4,h,.64,.03,0x6fae35)
  f.box((start+end)/2,base+h,27.2,.5,.6,.5,0x8f9294)
  for(const x of [3.4,12.4,21.6]){
    const c=start+x
    f.poly([c-1.35,base+.04,.65],[c+.95,base+.04,.65],[c+1.35,base+h-.04,.65],[c-.95,base+h-.04,.65],0xf4f3ef)
    f.text('ева',c,base+.2,.62,.67,0x5f9f2f,true)
    if(x<20)f.text('Краса, здоров’я та оселя',c+4.4,base+.34,.26,.65,0xfff2e2,true)
  }
  for(const [i,x] of [1.6,4.7,8,20,23.8].entries()){
    f.box(start+x,y+.5,2.5,1.95,.3,.05,0xe7e9e4)
    f.box(start+x,y+.6,2.3,1.75,.32,.03,[0xc8402f,0xe3e7ea,0xd98a35,0x8fb347,0x7fb35a][i])
    if(!lod)f.box(start+x+(i%2?.5:-.5),y+.75,.8,1.2,.335,.02,[0xf2e6c0,0xd8a98a,0xf6f1e2,0xf3f3ee,0xd8a98a][i])
  }
  return false
}
export const place:Place={name:'evaFront',buildings:[[52501585,{facade}]]}
