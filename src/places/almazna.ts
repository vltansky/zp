import {storefront} from '../facades.ts'
import {Face} from '../masonry.ts'
import {displayGlass} from '../shopGlass.ts'
import type {Place,BuildingHooks} from './place.ts'
import {shops} from './scenery/almaznaPlan.ts'

const shades=[0x7e3730,0x3b6d75,0xa98a46,0x547751,0x66514b,0x37587b,0x9c5831]
const trim=0xe2ddcd

function pavilion(front:number,seed:number):BuildingHooks{
  return {facade({b,building,ring,bottom,top,elevation,lod}){
    const color=shades[seed%shades.length]
    if(ring.length!==4||building.levels!==1)return false
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,x=w/2
      const grade=(s:number)=>elevation(f.x+s*f.u,f.z+s*f.v)
      const k=building.p.indexOf(a),entry=k===front
      f.panel(x,bottom,w,top-bottom,0,trim)
      f.box(x,top-.22,w+.25,.25,.16,.2,color)
      if(lod<2)for(let s=.45;s<w;s+=.45)f.panel(s,bottom,.018,top-bottom,.012,0xa7a396)
      if(entry){
        const n=w>9?2:1,span=(w-.38)/n
        for(let j=0;j<n;j++){
          const s=.19+span*(j+.5)
          storefront(f,{center:s,width:span-.14,name:'',source:building,unsigned:true},grade(s),seed*2+j,3.3,lod===0)
        }
      }else if(k===1||k===2||k===3){
        const h=grade(x),width=w-.95
        f.panel(x,h+.51,width,1.91,.03,0x484646)
        const n=Math.ceil(width/1.65)
        for(let j=0;j<n;j++){
          const s=x-width/2+width*(j+.5)/n
          displayGlass(f,s,h+.6,width/n-.07,1.73,0,[j,n,width],false,.054)
        }
        f.box(x,h+.46,width+.17,.09,.16,.19,color)
      }else continue
      // Keep the full canopy above the upper edge of the shop door.
      const d=entry?1.14:.65
      f.box(x,top-.55,w+.13,.105,d,d+.02,color,true)
      f.box(x,top-.7,w+.13,.16,d,.06,color)
      if(!lod)for(let s=.3;s<w;s+=.85)f.panel(s,top-.7,.22,.16,d+.007,trim)
    }
    return true
  }}
}

export const place:Place={name:'almazna',buildings:shops.map(({id,front},i)=>[id,pavilion(front,i)] as const)}
