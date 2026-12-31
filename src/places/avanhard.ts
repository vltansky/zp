import {storefront} from '../facades.ts'
import {Face} from '../masonry.ts'
import {interiors} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import {shopfronts} from '../storefronts.ts'
import type {Place} from './place.ts'
import {avanhard} from './scenery/avanhard.ts'

const red=0xb5292a,coal=0x302e2c,steel=0x635e59
export const place:Place={name:'avanhard',buildings:[[avanhard,{facade({building,b,ring,bottom,top,lod,elevation}){
  const front=building.p[1],entry=shopfronts.get(building)?.get(front)?.[0]
  if(ring.length!==4||!entry)return false
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%4],b),w=f.length,x=w/2
    const grade=(s:number)=>elevation(f.x+s*f.u,f.z+s*f.v)
    f.panel(x,bottom,w,top-bottom,0,coal)
    f.box(x,top-1.29,w+.14,1.27,.17,.19,red)
    f.box(x,top-.09,w+.29,.12,.21,.24,coal)
    if(!lod)for(let s=1.32;s<w;s+=1.32)f.panel(s,bottom,.023,top-bottom,.021,steel)
    if(a!==front)continue
    const left=entry.center-entry.width/2,right=entry.center+entry.width/2
    storefront(f,entry,grade(entry.center),building.id,3.52,lod===0)
    // One named entrance. Keep the shop bays on both sides unsigned.
    for(const [l,r] of [[.52,left-.2],[right+.2,w-.52]]){
      const center=(l+r)/2,h=grade(center),width=5.4
      storefront(f,{center,width,name:'',source:building,unsigned:true},h,building.id+1,3.52,lod===0)
      for(const [a,c] of [[l,center-width/2],[center+width/2,r]]){
        const span=(c-a)/2
        for(let k=0;k<2;k++){
          const u=a+span*(k+.5)
          displayGlass(f,u,h+.43,span-.07,2.07,interiors.indexOf('market'),[k,2,c-a])
          if(!lod)f.panel(u,h+2.11,span,.062,.29,steel)
        }
        f.box((a+c)/2,h+.32,c-a,.12,.36,.38,red)
        f.box((a+c)/2,h+2.49,c-a,.17,.36,.38,coal)
      }
    }
    f.box(x,top-1.53,w+.22,.24,1.04,1.09,coal,true)
    f.box(x,top-1.4,w+.23,.12,1.07,.05,red,true)
  }
  return true
}}]]}
