import {Face} from '../masonry.ts'
import {industrialBank} from '../stalevarivPhotos.ts'
import {shopfronts} from '../storefronts.ts'
import {storefront} from '../facades.ts'
import type {Place} from './place.ts'

export const place:Place={name:'stalevariv-bank',buildings:[[112577428,{
  // This detached office keeps the roof and the indexed bank entrance.
  // Owning the walls prevents apartment balconies from masking its cladding.
  facade:({b,building,ring,bottom,top,elevation,lod})=>{
    const fronts=shopfronts.get(building)
    for(const [edge,a] of ring.entries()){
      const end=ring[(edge+1)%ring.length]
      if(Math.hypot(a[0]-end[0],a[1]-end[1])<.01)continue
      const f=new Face(a,end,b),bank=fronts?.get(a)?.[0]
      const at=bank?.center??f.length/2,grade=elevation(f.x+f.u*at,f.z+f.v*at)
      industrialBank(f,bottom,top,grade,bank,lod===0)
      if(a===building.p[3]&&end===building.p[2]){
        f.box(f.length/2,top-1.02,9,.76,.17,.19,0x255078)
        f.text('ІНДУСТРІАЛБАНК',f.length/2,top-.99,.69,.19)
      }
      if(bank)storefront(f,bank,grade,building.id,3.3,lod===0)
    }
    return true
  },
}]]}
