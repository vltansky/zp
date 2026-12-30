import {driveMenu} from './driveMenu.ts'
import {foodCell} from './chains.ts'
import {Face,type Batches} from './masonry.ts'
import {driveAt,menuEnds,bollards} from './restaurantCourt.ts'
import type {Elevation} from './types.ts'

const red=0xa32419,gold=0xffbf23,frame=0x263330
function menuArt(f:Face,u:number,y:number,j:number){
  const item=driveMenu[j],{l,t}=foodCell(j)
  f.panel(u,y+.54,1.03,1.65,.17,0x17352e)
  f.text(item.name,u,y+1.93,j===1?.134:.19,.184,0xfff6df,true)
  f.imprint(u,y+.847,1.024,1.024,.18,1024+l+1,t+1,114,118)
  f.panel(u,y+.54,1.03,.305,.18,0xffe8b6)
  f.panel(u-.375,y+.54,.28,.305,.184,red)
  f.text(String(j+1),u-.375,y+.585,.214,.19,0xffffff,true)
  f.text(item.price+' грн',u+.14,y+.593,.19,.19,0x382518)
}

export function mcDrive(b:Batches,height:Elevation,lod:number){
  const f=new Face(...menuEnds,b),y=height(...driveAt(11.7,2.47))
  for(const u of [.19,3.21])f.box(u,y-.32,.125,2.86,.08,.16,frame,true)
  f.box(1.7,y+.45,3.46,2.21,.14,.33,frame,true)
  f.box(1.7,y+2.27,3.36,.36,.16,.08,red)
  f.text('МакДрайв',1.7,y+2.29,.31,.17,0xffffff,true)
  for(let j=0;j<driveMenu.length;j++)menuArt(f,.61+1.09*j,y,j)
  const speaker=new Face(driveAt(6,2.53),driveAt(7,2.53),b)
  // The speaker is five metres down the slope from the menu.
  const floor=height(...driveAt(6.5,2.53))
  speaker.box(.5,floor-.45,.48,2.18,.13,.47,frame,true)
  speaker.box(.5,floor+1.66,.5,.34,.16,.5,gold,true)
  speaker.panel(.5,floor+1.16,.39,.43,.143,0x111816)
  for(let i=0;i<9;i++)speaker.panel(.5,floor+1.21+.04*i,.32,.014,.15,0x92968b)
  if(!lod){
    for(const x of [.33,.67])for(const h of [1.18,1.56])speaker.panel(x,floor+h,.016,.016,.153,0xcacbc7)
    speaker.box(.5,floor+.02,.54,.105,.16,.53,0x171c1a,true)
    speaker.panel(.5,floor+.19,.37,.8,.148,0x59645f,b.steel,1)
    speaker.text('Замовлення',.5,floor+.83,.071,.155,0xffedcf)
    speaker.panel(.5,floor+.35,.22,.32,.153,red)
    speaker.text('М',.5,floor+.395,.218,.157,gold,true)
  }
  // The short return is what a driver sees before drawing alongside the grille.
  const approach=new Face(driveAt(6.26,2.87),driveAt(6.26,2.37),b)
  approach.panel(.25,floor+1.09,.44,.54,.012,red)
  approach.text('М',.25,floor+1.14,.44,.021,gold,true)
  approach.panel(.25,floor+.32,.46,.08,.012,gold)
  if(lod<2){
    speaker.box(.5,floor+1.59,.55,.064,.24,.61,frame,true)
    speaker.panel(.5,floor+.18,.35,.78,.144,0x414b46)
    speaker.lightStrip(.5,floor+1.07,.16,.045,.16,0xb4f394)
    f.box(1.7,y+2.65,3.57,.083,.26,.56,frame,true)
    for(const u of [.065,1.155,2.245,3.335])f.box(u,y+.5,.045,1.76,.204,.075,frame,true)
  }
  for(const [x,z] of bollards){
    const post=new Face([x-.07,z],[x+.07,z],b),ground=height(x,z)
    post.box(.07,ground-.13,.14,.95,.07,.14,frame,true)
    post.box(.07,ground+.64,.15,.12,.075,.15,gold,true)
  }
}
