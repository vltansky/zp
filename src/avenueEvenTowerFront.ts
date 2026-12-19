import {cell,chainFor} from './chains.ts'
import {poster} from './chainFront.ts'
import {towerRetail} from './avenueEvenPlan.ts'
import {displayGlass} from './shopGlass.ts'
import {retailStyle} from './retail.ts'
import {shopDoor,type Frontage} from './storefronts.ts'
import type {Face} from './masonry.ts'

const alloMark=cell(chainFor({type:'shop',name:'Алло',retail:'mobile_phone',p:[0,0]})!)

// Sobornyi 220 in August 2014: a wide red fascia with a short corner
// return, then a separate dark fascia and glazed entrance on Metalurhiv.
export function towerShopFront(f:Face,shop:Frontage,y:number,near:boolean){
  const node='node' in shop.source?shop.source.node:undefined
  const allo=node===towerRetail.allo.node
  if(!allo&&node!==towerRetail.gold.node)return false
  const {chain,index}=retailStyle(shop.source,towerRetail.building)
  if(!chain)return false
  const {width,center}=shop,door=shopDoor(shop)
  const left=center-width/2,right=center+width/2
  const sill=y+.29,doorBottom=y+.13,lintel=y+2.96,fascia=y+3.04
  const frame=allo?0xa7a095:0x5b4b46,plinth=allo?0xb1a498:0x554a43
  const back=allo?0xeee3ce:0x7e6557
  const fasciaTone=allo?0xc62935:0x493831
  const opening=allo?1.71:1.88
  f.box(center,y-.21,width,3.26,.186,.21,back)
  f.box(center,y-.21,width,.49,.275,.13,plinth)
  f.box(door,y-.054,opening+.33,.177,.47,.33,plinth)
  f.panel(door,doorBottom,opening,lintel-doorBottom,.251,0x302e2a)
  displayGlass(f,door,doorBottom,opening-.14,lintel-doorBottom-.13,index)
  for(const offset of [-opening/2,0,opening/2])f.box(door+offset,doorBottom,.083,lintel-doorBottom,.332,.067,frame)
  f.box(center,lintel-.042,width,.084,.332,.07,frame)
  for(const [a,b] of [[left,door-opening/2],[door+opening/2,right]]){
    const span=b-a,m=(a+b)/2
    displayGlass(f,m,sill,span-.22,lintel-sill-.10,index)
    for(const x of [a+.08,m,b-.08])f.box(x,sill,.082,lintel-sill,.333,.07,frame)
  }
  const fasciaWidth=allo?f.length-left:width
  const fasciaCenter=allo?left+fasciaWidth/2:center
  f.box(fasciaCenter,fascia,fasciaWidth,.87,.446,.37,fasciaTone)
  // Crop to each observed wordmark. The shared chain plates also contain
  // the website and a second logo that were absent on these fascia panels.
  if(allo){
    f.imprint(fasciaCenter,fascia+.058,3.16,.754,.463,1024+alloMark.l,alloMark.t,304,120)
  }else{
    const mark=cell(chain)
    f.imprint(fasciaCenter,fascia+.044,2.05,.784,.463,1024+mark.l,mark.t,226,120)
    for(const side of [-1,1])f.text('ЮВЕЛІРНИЙ ЗАВОД',fasciaCenter+side*3.13,fascia+.32,.166,.46,0xf4e5d8)
  }
  if(allo&&near){
    for(const x of [left+.79,right-.78])poster(f,'phone',x,sill+.60,.93,1.39)
  }
  if(near){
    f.box(door-.12,y+.96,.036,.38,.37,.061,0xc2b9a7)
    f.box(door+.12,y+.96,.036,.38,.37,.061,0xc2b9a7)
  }
  if(!allo){
    f.box(1.08,fascia,2.16,.87,.446,.37,0xc62935)
    f.imprint(1.08,fascia+.237,1.59,.396,.463,1024+alloMark.l,alloMark.t,304,120)
  }
  return true
}
