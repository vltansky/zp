import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import type {Point} from '../types.ts'
import type {BuildingHooks,Place} from './place.ts'
import {barracks} from './scenery/pavlokichkaskaPlan.ts'

const wood=0x654737
const mix=(a:Point,b:Point,t:number):Point=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]

// MTM, October 2016. Use the low plastered block as a type, not an
// identification of house 30. Door sides are inferred from the yards.
const facade:NonNullable<BuildingHooks['facade']>=({b,ring,y,bottom,top,elevation,lod,building})=>{
  if(ring.length!==4)return false
  const faces=ring.map((a,k)=>new Face(a,ring[(k+1)%4],b))
  const entry=faces.findIndex(f=>f.length>17&&(f.v>.8||f.u<-.8))
  if(entry<0)return false
  const paint=[0xaa5b4c,0xa55142,0xb36451][building.id%3]
  const mid=(i:number)=>mix(ring[i%4],ring[(i+1)%4],.5)
  const left=mid(entry+3),right=mid(entry+1)
  const ridge=[mix(left,right,.2),mix(left,right,.8)]
  for(let i=0;i<4;i++){
    const k=(entry+i)%4,f=faces[k],w=f.length
    const a=ring[k],end=ring[(k+1)%4]
    // The four outlines are not quite rectangular. Use the real corners
    // for the eaves so the short ends cannot project through the roof.
    const shade=[1,.78,.92,.73][i]
    for(const [x,z] of [a,end])b.plain.vertex(x,top,z,0x777571,0,0,shade)
    for(const [x,z] of [ridge[i<2?1:0],ridge[i===1||i===2?1:0]])b.plain.vertex(x,top+2,z,0x777571,0,0,shade)
    b.plain.quad()
    f.box(w/2,top-.14,w+.31,.15,.21,.24,0x544c44)
    f.panel(w/2,bottom,w,y+.39-bottom,0,0x70675b,b.basement)
    f.panel(w/2,y+.39,w,top-y-.39,0,paint,b.stucco)
    if(!i){
      for(const u of [.31,.69]){
        const x=w*u
        f.box(x,top,.62,2.29,-3.5,.72,0x835842,true)
        f.box(x,top+2.29,.72,.1,-3.45,.82,0x554a40,true)
      }
      const x=w*.69,h=elevation(f.x+f.u*x,f.z+f.v*x)
      markDoor(f,'door',x,h)
      f.box(x,h-.09,1.46,2.21,.08,.095,wood)
      f.panel(x,h,1.22,2.01,.09,0x727875)
      if(!lod)f.box(x+.49,h+.91,.05,.24,.17,.09,0x453f39)
    }
    const n=i%2?3:w<24?7:9
    for(let j=0;j<n;j++){
      const x=w*(j+.5)/n
      const paired=j===Math.floor(n/2)
      for(let row=0;row<2;row++){
        if(!i&&!row&&Math.abs(x-w*.69)<1.5)continue
        const sill=y+1.07+3.38*row
        const width=paired?.69:1.28
        for(const u of paired?[x-.56,x+.56]:[x]){
          f.panel(u,sill-.075,width+.16,1.99,.013,wood)
          f.roomWindow(u,sill,width,1.83,.028,(k+row+j)%12,0xa5a1a0)
          if(lod===0){
            f.panel(u,sill+1.29,width,.062,.047,wood)
            if(!paired)f.panel(u,sill,.068,1.83,.048,wood)
            f.box(u,sill-.075,width+.2,.067,.16,.17,wood)
          }
        }
      }
    }
  }
  return true
}
export const place:Place={name:'zavodskyi-barracks',buildings:barracks.map(id=>[id,{facade}] as const)}
