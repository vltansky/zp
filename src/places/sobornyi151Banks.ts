import {cell} from '../chains.ts'
import {chainFront} from '../chainFront.ts'
import {markDoor} from '../doorways.ts'
import {roundPane} from '../fanlight.ts'
import {strip} from '../fittings.ts'
import type {Face} from '../masonry.ts'
import {retailStyle} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import {dressing} from '../shopTrim.ts'
import {shopDoor} from '../storefronts.ts'
import type {Place} from './place.ts'

const stone=0x69493e,edge=0x996c54,base=0x533c36
// Twin arched portals. The west one had lost its bank sign by August 2016.
function arch(f:Face,x:number,y:number,near:boolean){
  const n=near?16:8
  roundPane(f,x,y+2.9,1.05,.12,.29,2,n,0x9bb8ac)
  for(let i=0;i<n;i++){
    const a=i*Math.PI/n,b=(i+1)*Math.PI/n
    for(const [r,w,d,tone] of [[1.19,.39,.35,stone],[1.44,.12,.39,edge]]){
      strip(f,x+r*Math.cos(a),y+3+r*Math.sin(a),x+r*Math.cos(b),y+3+r*Math.sin(b),d,w,tone)
    }
  }
  for(const s of [-1,1]){
    const p=x+s*1.21
    f.box(p,y-.22,.44,3.3,.41,.33,stone)
    if(!near)continue
    f.panel(p,y+.42,.14,2.17,.42,edge)
    f.box(p,y+2.86,.64,.16,.48,.44,edge)
    f.box(p,y-.23,.61,.64,.48,.44,base)
  }
}

function cup(f:Face,x:number,y:number,r=1){
  const gold=0xe6ba45
  f.poly([x-.12*r,y,.34],[x+.12*r,y,.34],[x+.55*r,y+.72*r,.34],[x-.55*r,y+.72*r,.34],gold)
  f.panel(x,y-.38*r,.11*r,.39*r,.34,gold)
  f.panel(x,y-.46*r,.59*r,.09*r,.34,gold)
  for(const s of [-1,1])strip(f,x+s*.19*r,y+.1*r,x+s*.74*r,y+.57*r,.34,.084*r,gold)
}

// The two blue windows belong to the lottery. Its door is at the opposite
// end from the bank entrance. The two shop spans stop at the masonry pier.
export const place:Place={name:'sobornyi-151-banks',buildings:[[60908481,{
  storefront:(f,shop,grade,seed,_lod,near)=>{
    const {source,center:x,width:w,name}=shop
    const bank='node' in source&&source.node===3868629329
    if(!bank&&name!=='Лотерея Золотий кубок')return false
    const {chain,index}=retailStyle(source,seed),{row,hours}=dressing(shop,seed,!!chain)
    if(bank&&!chain)return false
    // The pavement rises towards the bank door, 27 cm above the grade
    // at the centre of its long glazing. Keep both treads above the tiles.
    const y=grade+(bank?.29:0)
    const door=shopDoor(shop),left=x-w/2,right=x+w/2
    if(near)markDoor(f,'shop',door,y,{name,row,span:[left-door,right-door]})
    f.box(x,y-.89,w,3.88,.23,.29,stone)
    displayGlass(f,x,y+.16,w-.12,2.34,index,undefined,false,.268,hours)
    const frame=bank?0x137456:0x254485
    arch(f,door,y,near)
    for(const side of [-1,1]){
      f.box(door+side*.84,y+.1,.37,2.46,.356,.17,base)
      f.panel(door+side*.62,y+.14,.096,2.24,.367,frame)
    }
    f.panel(door,y+.16,.077,2.19,.36,frame)
    f.panel(door,y+2.26,1.32,.13,.363,frame)
    f.box(door,y-.64,2.28,.72,1.35,1.46,base)
    f.box(door,y+.08,2.11,.10,1.02,1.12,stone)
    if(near)f.box(door+.19,y+.98,.042,.39,.424,.08,0xd0c6a4)
    if(chain&&bank){
      const start=door+3.4,span=right-start
      f.box(door,y+2.37,2.78,.57,.57,.39,chain.tone)
      // The portal carried just the square at the left of the bank's mark.
      const {l,t,w:pixels}=cell(chain)
      f.imprint(door,y+2.36,.61,.61,.59,1024+l+pixels*.057,t+21,pixels*.184,78)
      f.panel(door+2.22,y+.17,2.05,2.36,.31,0xc6b082)
      f.panel(door+2.26,y+1.08,.82,1.16,.32,frame)
      f.box(start+span/2,y+2.47,span,.54,.55,.37,chain.tone)
      chainFront(f,chain,x+1.72,y+2.47,span-.2,.54,.55,near,name)
      f.box(start+span/2,y-.68,span,1.25,.36,.3,base)
      for(let i=0;i<=5;i++){
        const at=start+i*span/5
        f.box(at,y+.53,.35,1.94,.37,.18,stone)
        for(const side of [-1,1])if(side<0?i>0:i<5){
          f.panel(at+side*.37,y+.56,.39,1.9,.332,0x428539)
        }
      }
    }else{
      const blue=0x233c85
      f.box(door,y+2.37,2.9,.57,.56,.37,blue)
      f.text('ЛОТЕРЕЯ',door,y+2.47,.35,.578,0xfff2ca,true)
      const span=9.7,mid=left+span/2
      for(const [a,b] of [[left+span,door-1.38],[door+1.38,right]]){
        const at=(a+b)/2
        f.panel(at,y+.21,b-a,2.45,.311,0xcdb181)
        f.panel(at,y+.86,.82,1.16,.329,blue)
        if(near)cup(f,at,y+1.32,.5)
      }
      f.box(mid,y-.79,span,3.32,.313,.23,base)
      f.box(mid,y+2.46,span,.56,.52,.34,blue)
      f.text(name,mid,y+2.53,.39,.54,0xfff0b6,true)
      for(const side of [-1,1]){
        const at=mid+side*span/4
        f.panel(at,y+.48,span/2-.46,1.92,.325,blue)
        cup(f,at,y+1.33)
      }
    }
    return true
  }
}]]}
