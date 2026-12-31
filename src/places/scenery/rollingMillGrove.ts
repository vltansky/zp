import {distance,nearest,random,size,type Cell,type World} from '../../geography.ts'
import {Species} from '../../treeSurvey.ts'
import {nearStem} from '../../stemClearance.ts'

// Cross-sections on the tram alignment. Width of the continuous tree cover
// either side of the pair in the 2017 imagery. No planting at either stop.
const sections=[
  [4443,-2700,16,7],[4472,-2725,23,10],[4561,-2817,14,17],[4600,-2858,16,18],
  [4660,-2904,15,17],[4723,-2936,24,13],[4810,-2970,29,14],[4868,-2993,30,16],
  [4890,-3013,33,16],[4938,-3097,20,8],
]

// Interpolate only inside the observed belt. A staggered canopy and low
// growth share the same keep-outs, independent of tile load order.
export function rollingMillGrove(world:World,cell:Cell){
  const trees:{kind:'tree';x:number;z:number;a:number;seed:number;shade:true;grove:true;shrub?:number;species?:number}[]=[]
  const left=cell.i*size,top=cell.j*size
  if(left>4970||left+size<4410||top> -2670||top+size< -3130)return trees
  if(!world.city.roads.some(r=>r.id===839629305))return trees
  for(let k=1;k<sections.length;k++){
    const [x0,z0,l0,r0]=sections[k-1],[x1,z1,l1,r1]=sections[k]
    const len=Math.hypot(x1-x0,z1-z0),ux=(x1-x0)/len,uz=(z1-z0)/len
    const n=Math.max(1,Math.round(len/6.7)),rng=random(34100+k)
    for(let i=0;i<n;i++)for(const s of [-1,1])for(let j=-2;j<5;j++){
      const under=j<0
      const t=(i+(under?(j===-2?.12:.87):.24+.52*rng()))/n
      // Only a narrow strip between tram and freight alignments at #341.
      const strip=s<0&&k>=2&&k<=4&&j<=0
      const off=(j<=0?6:9+6.2*(j-1))+1.2*rng()
      if(off>(s<0?l0+t*(l1-l0):r0+t*(r1-r0)))continue
      const a=x0+t*len*ux,b=z0+t*len*uz
      const away=(off:number):[number,number]=>[a-s*off*uz,b+s*off*ux]
      let [x,z]=away(off)
      if(x<left-4||x>left+size+4||z<top-4||z>top+size+4)continue
      if(strip){
        // Place a narrow crown in the free strip, accounting for the
        // variable spacing of the two tram ways around the bend.
        const gap=(q:number)=>{
          const p=away(q)
          return world.near(...p).edges.every(e=>distance(p,nearest(...p,e.a,e.b))>=e.r.w/2+1.75)
        }
        let q=7.5
        while(q>=4.5&&!gap(q))q-=.2
        if(q<4.5)continue
        const pos=away(q)
        x=pos[0]
        z=pos[1]
      }
      if(Math.floor(x/size)!==cell.i||Math.floor(z/size)!==cell.j)continue
      if(cell.edges.some(e=>distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+(j>0?3.6:strip?1.75:2.1)))continue
      if(world.wall(x,z,2)||world.wet(x,z)||nearStem(world,x,z,j>0?3:1.5))continue
      if(trees.some(tree=>Math.hypot(tree.x-x,tree.z-z)<(j>0?3:1.35)))continue
      trees.push({kind:'tree',x,z,a:0,seed:17+i%3,shade:true,grove:true,shrub:j>0?undefined:under?2.64+i%3*.31:strip?8.2+i%3*.69:3.2+i%4*.42,
        species:strip&&!under?Species.poplar:undefined})
    }
  }
  return trees
}
