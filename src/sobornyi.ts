import {chainFront} from './chainFront.ts'
import {cafeBay} from './avenueLayout.ts'
import type {Face} from './masonry.ts'
import type {Elevation} from './types.ts'
import {units,type Unit} from './sobornyiPlan.ts'
import {fixture} from './porchLights.ts'
import type {Frontage} from './storefronts.ts'
import {displayGlass} from './shopGlass.ts'
import {interiors,retailStyle} from './retail.ts'
import {apartmentBalcony} from './balcony.ts'
import {opening,condenser} from './fittings.ts'

const forum=6368086,eco=179269646,office=60908472
const graphite=0x233039,champagne=0xb99463,ice=0xbafafa
function windowBay(f:Face,unit:Unit,y:number,seed:number,lod:number){
  const {x,w,name,shop}=unit
  const style=shop&&retailStyle(shop.source,seed)
  const cafe=style?.kind==='cafe',coffee=cafeBay(unit,seed),lobby=name&&!shop
  const optics=name==='Оптика "Центральна"'
  const caption=optics?'Центральна оптика':unit.sign??name
  const accent=optics||unit.sign==='PEGASUS AIRLINES'?0xe6e8ea:style?.chain?style.chain.tone:coffee?0x66371f:cafe?0x81ae39:style?.kind==='pharmacy'?0x138954:
    name==='Yves Rocher'?0x364627:style?.tone??graphite
  const frame=style?.chain?.metal??(cafe?0x53331d:lobby?0x392e29:graphite)
  const trim=cafe||seed%3===0?champagne:0xb6ced1
  const h=lobby?3.41:2.58
  const n=Math.max(2,Math.round(w/1.65)),bay=(w-.34)/n
  f.box(x,y-.76,w-.018,h+1.02,.225,.26,frame)
  const fallback=unit.sign?'office':lobby?'bank':coffee||seed%4===0?'cafe':'general'
  displayGlass(f,x,y+.12,w-.34,h-.14,style?.index??interiors.indexOf(fallback))
  const d=lobby?2.65:cafe||coffee?1.84:name?1.14:.72
  f.box(x,y+h,w-.02,lobby?.89:.64,d,d+.03,accent,true)
  f.box(x,y+h-.076,w-.024,.076,d+.03,d+.05,trim,true)
  if(unit.sign==='ЦЕНТР'){
    f.text(unit.sign,x,y+h+.206,.41,d+.052,0xffffff)
    f.text('міжнародних перевезень та туризму',x,y+h+.026,.177,d+.052,0xffffff)
  }else if(style?.chain?.id==='presto'){
    chainFront(f,style.chain,x,y+h,w-.02,.64,d,!lod)
    // Narrow tiled canopy below the orange lettering in the entrance photo.
    f.box(x,y+h-.14,3.47,.14,d+.31,.35,0x813e31)
    if(!lod)for(let i=-10;i<=10;i++)f.box(x+i*.16,y+h-.14,.04,.14,d+.33,.035,0xaa6654)
  }else if(style?.chain){
    chainFront(f,style.chain,x,y+h,w-.02,.64,d,!lod)
  }else if(caption){
    const size=Math.min(lobby?.81:.56,(w-.54)/(caption.length*.56))
    const ink=optics?0x152c79:unit.sign==='PEGASUS AIRLINES'?0x9e143a:0xfff6dc
    f.text(caption,x,y+h+((lobby?.89:.64)-size)/2,size,d+.052,ink,ink===0xfff6dc)
  }
  f.lightStrip(x,y+h-.068,w-.08,.043,d+.042,cafe||coffee?0xffac59:ice)
  if((cafe||coffee)&&style?.chain?.id!=='presto'){
    const fabric=cafe?0x41542d:seed%2?0x984332:0x146564
    const count=lod===2?1:Math.ceil(w/.39)|1
    for(let i=0;i<count;i++){
      const l=x-w/2+w*i/count,r=l+w/count
      const color=i%2?0xffeacd:fabric
      f.poly([l,y+h-.28,d+.85],[r,y+h-.28,d+.85],[r,y+h+.05,d],[l,y+h+.05,d],color)
      f.poly([l,y+h+.05,d],[r,y+h+.05,d],[r,y+h-.28,d+.85],[l,y+h-.28,d+.85],color,.64)
      f.panel((l+r)/2,y+h-.416,r-l,.14,d+.85,color)
    }
    if(!lod)for(const side of [-1,1]){
      const u=x+side*(w/2-.18)
      f.box(u,y+h-.344,.043,.043,d+.85,d+.54,graphite)
      f.lightStrip(u,y+h-.35,.042,.04,d+.86,0xffc669)
    }
  }
  if(lod===2)return
  if(name||coffee)f.batches.plain.porches.push(fixture(f,x,y+h-.13,d-.13,'hood','shop'))
  const door=Math.floor(n/2),left=x-w/2+.17
  for(let i=0;i<=n;i++){
    const u=left+i*bay
    f.box(u,y+.06,.072,h-.06,.358,.12,frame)
    if(!lod)f.panel(u+.019,y+.07,.012,h-.11,.362,trim)
    if(i===n)continue
    const cx=u+bay/2
    if(i===door&&(name||coffee||seed%2)){
      f.box(cx,y-.22,bay,.32,.59,.61,0x777778)
      f.box(cx,y+2.21,bay,.096,.39,.17,frame)
      f.box(cx,y+.12,.055,2.1,.38,.17,frame)
      if(!lod)for(const side of [-1,1])f.box(cx+side*.116,y+.73,.035,.85,.462,.115,trim)
    }else{
      f.box(cx,y-.46,bay,.79,.39,.24,frame)
      f.box(cx,y+.32,bay,.063,.48,.26,trim)
      if(!lod&&i===n-1&&(style?.kind==='studio'||style?.kind==='market')){
        const cosmetics=style.kind==='studio'
        for(let j=0;j<3;j++){
          const sy=y+.48+j*.44
          f.box(cx,sy,bay-.09,.036,.31,.05,trim)
          for(let k=-2;k<=2;k++){
            const u=cx+k*bay*.17,height=.17+((seed+j+k)%3)*.036
            const tint=(cosmetics?[0xd6b8ae,0x536245,0xf5edcd]:[0xb8522f,0x91984e,0xe2bd6b])[(seed+j+k)%3]
            f.panel(u,sy+.036,.15,height,.292,tint)
            f.panel(u,sy+.09,.15,.064,.296,0xf6e2bc)
            f.panel(u,sy+.036+height,.085,.045,.293,0x393732)
          }
        }
      }
    }
  }
  f.box(x,y+h-.43,w-.28,.055,.365,.141,frame)
  if(lod)return
  for(const s of [-1,1]){
    const u=x+s*(w/2-.1)
    if(name||coffee)f.lightStrip(u,y+.25,.036,h-.32,.482,cafe||coffee?0xffb664:ice)
    f.box(u,y-.21,.155,h+.21,.46,.39,trim)
    f.box(u,y+.22,.053,h-.32,.473,.04,frame)
  }
  for(let i=0;i<n;i++){
    const u=left+(i+.5)*bay
    f.box(u,y+h-.094,bay*.72,.023,d-.1,.089,cafe?0xffd28a:ice,true)
    if(!caption&&!coffee)for(let j=0;j<5;j++)f.box(u+(j-2)*bay*.19,y+h,.048,.64,d+.085,.105,trim)
  }
  if(style?.chain?.id==='leaf'){
    f.panel(left+(door+.5)*bay,y+.069,bay,.041,.596,0xffd62d)
  }else if(style?.kind==='pharmacy'){
    const u=left+.52
    f.box(u,y+1.38,.82,.235,.415,.091,0x3adb92)
    f.box(u,y+1.08,.235,.82,.42,.091,0x3adb92)
  }
}

export function avenueFront(f:Face,id:number,y:number,top:number,levels:number,lod:number,
  elevation:Elevation,shops:Frontage[]){
  const w=f.length,commercial=id===office||id===forum
  const grade=(x:number)=>elevation(f.x+x*f.u,f.z+x*f.v)
  const rows=units(id,w,shops)
  for(const [i,unit] of rows.entries())windowBay(f,unit,grade(unit.x),id+i,lod)
  const n=Math.round(w/(commercial?3.68:3.48)),bay=w/n
  const wall=id===forum?0xcab399:id===office?0xe1dfd2:0xd6c9b6
  // The slope exceeds a storey. Follow the paving at the sill and
  // distribute the remaining height up to a single level parapet.
  for(let i=0;i<n;i++){
    const x=(i+.5)*bay,g=grade(x)
    const base=g+(commercial||id===eco?4.57:3.45)
    const rise=(top-base-.4)/(levels-1)
    f.panel(x,g-1,bay,top-g+1,.019,id===eco?graphite:wall)
    f.box(x,base-.24,bay,.19,.36,.4,id===forum?0x5d4c45:0xb5b1a8)
    if(commercial){
      const spine=id===forum&&Math.abs(i-n/2)<=2
      f.box(x-bay*.5,base-.22,spine?.49:.29,top-base+(spine?1.5:.22),spine?.65:.28,.69,spine?0xa17a52:wall,true)
    }
    for(let j=0;j<levels-1;j++){
      const floor=base+j*rise,seed=id+i*71+j*23
      if(id===eco){
        for(const s of [-1,1])f.pane(x+s*bay*.25,floor,bay*.5-.052,rise-.08,.06,seed%8,0x95cde4)
      }else if(commercial){
        if(id===forum)f.panel(x,floor,bay-.67,rise-.05,.035,0x796155)
        f.pane(x,floor+rise*.18,bay*.62,rise*.67,.09,seed%12,0xc4d7e1)
        if(lod<2){
          for(const s of [-1,1])f.box(x+s*bay*.104,floor+rise*.18,.053,rise*.67,.145,.09,wall)
          f.box(x,floor+.17*rise,bay*.67,.1,.245,.23,wall)
          if(!lod&&seed%5===0)condenser(f,x+.54,floor+.18)
        }
      }else if(i%5===1&&lod<2&&rise>2.45){
        apartmentBalcony(f,x,floor+.025,2.96,rise,seed,!lod,false)
      }else opening(f,x,floor+rise*.21,1.71,rise*.59,seed,!lod)
    }
  }
  f.box(w/2,top-.32,w,.34,.4,.5,id===eco?graphite:wall,true)
}
