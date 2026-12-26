import {HOME} from './profiles.ts'
import {hash} from './buildingStyle.ts'
import type {Building} from './types.ts'
import type {Wall} from './wallShade.ts'
import type {WallScope} from './wallScope.ts'

type Finish='render'|'brick'|'panel'
export type Wear={seed:number;finish:Finish}
type Style=Pick<WallScope,'levels'|'estimated'|'brick'|'tiled'|'block'|'domesticBalconies'|'type'>
const housing=new Set(['apartments','residential','dormitory'])

export function residentialWear(b:Building,s:Style):Finish|undefined{
  // The photographed house owns its calibrated plaster and plinth.
  if(b.id===HOME||s.levels<2||!s.domesticBalconies)return
  if(!housing.has(s.type)&&!(s.type==='yes'&&(s.estimated!=null||s.block)))return
  return s.brick?'brick':s.tiled||s.block==='panel'||b.material==='concrete'?'panel':'render'
}

// Interpolate in wall metres so the same stains survive repacking and density
// changes. Two scales keep long walls from repeating one bay's wear.
function field(x:number,y:number,seed:number){
  const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j
  const key=seed+i*7919+j*397
  return (hash(key)*(1-a)+hash(key+7919)*a)*(1-b)+(hash(key+397)*(1-a)+hash(key+8316)*a)*b
}

// The green channel already holds roof and sill runoff. Strengthen the worn
// edges around it and add splashback above the local grade without touching AO.
export function ageWall(data:Uint8Array,stride:number,wall:Wall,{seed,finish}:Wear){
  const {w,h,x,y,length,scale,base,end,bottom}=wall
  const strength=(finish==='brick'?.58:finish==='panel'?.74:1)*(.62+.38*hash(seed))
  for(let i=0;i<w;i++){
    const along=i/scale
    const grade=base+(end-base)*Math.min(1,along/length)
    const reach=.72+field(along*.57,0,seed+79)*1.6+.31*field(along*3,0,seed)
    for(let j=0,k=y*stride+x+i;j<h;j++,k+=stride){
      const up=bottom+j/scale-grade
      const splash=Math.max(0,1-Math.max(0,up)/reach)
      const stain=255-data[k]
      // Upper brick and panel faces keep their own joint and tile patterns.
      if(!splash&&!stain&&finish!=='render')continue
      const height=bottom+j/scale
      const patch=field(along*.52,height*.57,seed)*.64+field(along*2.1,height*1.42,seed+71)*.36
      // Exposed undercoat appears in broken patches. Keep a lighter
      // transition around each patch instead of shading the whole face.
      const wear=finish==='render'?Math.min(142,Math.max(0,patch-.42)*390+Math.max(0,patch-.61)*380):0
      const dirt=Math.max(wear,splash*(66+144*patch))+stain*(.12+.38*patch)
      data[k]=Math.min(data[k],Math.max(38,data[k]-Math.round(strength*dirt)))
    }
  }
}
