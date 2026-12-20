import type {Face} from './masonry.ts'
import {displayGlass} from './shopGlass.ts'
import {shopDoor,type Frontage} from './storefronts.ts'

// Address and business type are documented. Sign lettering, colours and
// monitor positions are a reconstruction, not sampled from a photograph.
export function clubFront(f:Face,shop:Frontage,y:number,near:boolean,galaxy:boolean,index:number){
  const {center:x,width:w}=shop,door=shopDoor(shop)
  const ink=galaxy?0x94deff:0xffc9af,frame=galaxy?0x243451:0x25191c
  const accent=galaxy?0x2676a6:0x9d1c29
  const right=x+w/2,win=door+.75,span=right-win-.11,mid=win+span/2
  f.box(x,y-.72,w,3.48,.2,.26,frame)
  f.box(x,y+2.23,w,.51,.52,.37,galaxy?0x101e40:0x701222)
  f.text(shop.name,x,y+2.29,.39,.55,ink,true)
  f.panel(x,y+2.21,w,.04,.53,accent)
  f.panel(door,y+.07,1.36,2.13,.25,0x101215)
  displayGlass(f,x,y+.62,w-.18,1.51,index,undefined,!galaxy)
  f.panel(door,y+.2,1.17,.48,.28,galaxy?0x1b2c42:0x431621)
  for(const s of [-1,1])f.box(door+s*.635,y+.05,.068,2.15,.34,.1,accent)
  if(galaxy){
    f.panel(mid,y+.13,span,.45,.33,0x172948)
    f.text('ИНТЕРНЕТ-КЛУБ',mid,y+.22,.22,.35,ink)
    for(let i=1;i<3;i++)f.box(win+i*span/3,y+.59,.062,1.58,.35,.09,frame)
  }else{
    // The lounge was below grade. Only the street vestibule is visible.
    // Keep the solid building wall and the sidewalk collision surface intact.
    f.box(mid,y-.28,span,2.2,.31,.13,0x25181c)
    f.panel(mid,y+.46,span-.18,1.37,.33,0x631420)
    f.text('КАЛЬЯННАЯ',mid,y+1.32,.205,.35,ink)
    f.panel(mid,y+.77,.043,.39,.36,ink)
    for(let i=0;i<6;i++)for(const s of [-1,1])f.panel(mid+s*i*.033,y+.73+i*.032,.048,.054,.36,ink)
  }
  if(!near)return
  f.box(door+.45,y+.83,.044,.55,.414,.125,0xd5c8b5)
  f.box(door,y-.34,1.51,.42,.69,.54,0x787572)
  f.panel(door,y+1.21,.32,.24,.295,0xe4dbbd)
  for(let i=0;i<4;i++)f.panel(door,y+1.24+i*.046,.22,.013,.3,frame)
  for(const side of [-1,1])f.box(x+side*(w/2-.08),y-.11,.16,2.33,.37,.2,frame)
  if(galaxy){
    for(let i=0;i<3;i++){
      const u=win+span*(i+.5)/3
      f.panel(u,y+.88,.73,.43,.29,0x101218)
      f.panel(u,y+.91,.66,.36,.3,[0x426597,0x3d838e,0x464678][i])
      f.panel(u,y+.79,.074,.09,.3,0x191c23)
      f.panel(u,y+.77,.38,.04,.3,0x191c23)
    }
  }else{
    for(const s of [-1,1])f.box(mid+s*(span/2-.07),y+.31,.035,1.69,.39,.06,0xe64235)
  }
}
