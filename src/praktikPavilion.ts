import {storefront} from './facades.ts'
import {Face,type Batches,type Vertex} from './masonry.ts'
import {shopfronts} from './storefronts.ts'
import type {Building,Elevation,Point} from './types.ts'

type Cap=(b:Batches,ring:Point[],y:number,tint:number)=>void
const plaster=0xd5cfbf,metal=0xc5c8bd,frame=0xada79a

export function drawPraktikPavilion(building:Building,ring:Point[],b:Batches,grade:Elevation,lod:0|1|2,cap:Cap){
  const heights=ring.map(p=>grade(...p))
  const floor=heights.reduce((sum,y)=>sum+y,0)/heights.length
  const bottom=Math.min(...heights)-.28
  const top=floor+3.4
  cap(b,ring,top-.16,0x4b4b42)
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b)
    f.panel(f.length/2,bottom,f.length,top-bottom,0,plaster,b.stucco,3.2)
    f.box(f.length/2,top-.26,f.length,.26,.047,.24,plaster)
    if(lod<2)f.patina(f.length/2,bottom+.09,f.length-.2,1.0,.018,i)
    // Retain the catalogued shop and fitted threshold on the service-side
    // frontage. The 2016 flyover resolves the roof and opposite returns.
    for(const shop of shopfronts.get(building)?.get(a)??[]){
      const y=grade(f.x+f.u*shop.center,f.z+f.v*shop.center)
      storefront(f,shop,y,building.id+i*643,top+.14-y,lod===0)
    }
    if(a===building.p[1]){
      // Two panels face the bridge. The archive resolves their colors,
      // but the distant lettering is not legible.
      f.box(f.length*.50,top-.87,2.02,.62,.088,.069,0xddd1bd)
      f.box(f.length*.67,top-.87,2.65,.62,.088,.069,0x8d463d)
    }
  }

  // From the approach above the track cut, the two hipped caps sit
  // at the ends of the avenue wall. Keep both meshes on every LOD.
  const avenue=new Face(building.p[2],building.p[1],b)
  for(const center of [1.62,avenue.length-1.62]){
    const base=top+1.05
    avenue.box(center,top-.16,2.55,1.21,-.38,2.51,plaster,true)
    avenue.box(center,base-.14,2.71,.14,-.30,2.68,frame,true)
    const corners:Vertex[]=[
      [center-1.42,base,-.24],[center+1.42,base,-.24],
      [center+1.42,base,-3.03],[center-1.42,base,-3.03]
    ]
    const peak:Vertex=[center,base+.78,-1.635]
    for(const [i,p] of corners.entries())
      avenue.poly(p,corners[(i+1)%corners.length],peak,peak,metal,.85+i*.045)
    if(lod<2)avenue.box(center,top+.30,.28,.45,-.367,.03,0x665e4d)
  }
}
