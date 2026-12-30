import {Face,type Batches} from './masonry.ts'
import {driveAt,menuEnds,bollards} from './restaurantCourt.ts'
import type {Elevation} from './types.ts'

const red=0xa32419,gold=0xffbf23,frame=0x263330
export function mcDrive(b:Batches,height:Elevation,lod:number){
  const f=new Face(...menuEnds,b),y=height(...driveAt(11.7,2.47))
  for(const u of [.19,3.21])f.box(u,y-.32,.125,2.86,.08,.16,frame,true)
  f.box(1.7,y+.45,3.46,2.21,.14,.33,frame,true)
  f.box(1.7,y+2.27,3.36,.36,.16,.08,red)
  f.text('МакДрайв',1.7,y+2.29,.31,.17,0xffffff,true)
  for(let j=0;j<3;j++){
    const u=.61+1.09*j
    f.panel(u,y+.54,1.03,1.65,.17,0xfff1c6)
    if(lod===2)continue
    for(let i=0;i<4;i++){
      const h=y+.62+i*.395
      for(const [offset,tint] of [0xcf7a24,0x58311b,0x759228,0xe8a638].entries())
        f.box(u-.27,h+offset*.048,offset===3?.29:.35,.051,.19,.026,tint)
      for(let k=0;k<3;k++)f.panel(u+.18,h+.06*k,k===2?.23:.41,.028,.194,k?frame:red)
    }
  }
  const speaker=new Face(driveAt(6,2.53),driveAt(7,2.53),b)
  // The speaker is five metres down the slope from the menu.
  const floor=height(...driveAt(6.5,2.53))
  speaker.box(.5,floor-.45,.48,2.18,.13,.47,frame,true)
  speaker.box(.5,floor+1.66,.5,.34,.16,.5,gold,true)
  for(let i=0;i<6;i++)speaker.panel(.5,floor+1.23+.052*i,.27,.022,.15,0x9d9e91)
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
