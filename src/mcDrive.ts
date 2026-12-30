import {Face,type Batches} from './masonry.ts'
import {driveAt,menuEnds,bollards} from './restaurantCourt.ts'
import type {Elevation} from './types.ts'

const red=0xa32419,gold=0xffbf23,frame=0x263330
// Original pictograms stand in for the unreadable print on the period menu.
function menuArt(f:Face,u:number,y:number,j:number,lod:number){
  f.panel(u,y+.54,1.03,1.65,.17,0xffedc5)
  f.panel(u,y+1.87,1.03,.32,.174,0x183e32)
  f.text(['Бургер','Картопля','Напої'][j],u,y+1.92,.205,.18,0xffefcd,true)
  if(lod===2)return
  const strip=(x:number,h:number,w:number,t:number,col:number,d=.185)=>f.panel(u+x,y+h,w,t,d,col)
  const taper=(h:number,w:number,t:number,v:number,col:number,d=.185)=>
    f.poly([u-w,y+h,d],[u+w,y+h,d],[u+v,y+h+t,d],[u-v,y+h+t,d],col)
  strip(0,.77,.76,.045,0xcda769)
  if(j===0){
    taper(.82,.32,.12,.405,0xdd791d)
    strip(0,.95,.81,.14,0x60280f)
    taper(1.09,.39,.075,.33,gold)
    strip(0,1.17,.67,.073,0xc32f14)
    for(let i=-3;i<=3;i++)strip(i*.114,1.25+.025*Math.cos(i*4),.113,.093,0x73912b)
    for(let i=0;i<6;i++){
      const r=(k:number)=>.414*Math.sqrt(1-(k/6)**2)
      taper(1.33+i*.049,r(i),.049,r(i+1),i<2?0xe78c23:0xffb740)
    }
    for(let i=-3;i<=3;i++)strip(i*.081,1.43+.065*Math.cos(i*3),.042,.018,0xffedac,.189)
  }else if(j===1){
    for(let i=-4;i<=4;i++)strip(i*.078,1.17,.072,.52+.086*Math.sin(i*8),i%2?gold:0xe89321)
    taper(.82,.24,.56,.395,red,.19)
    f.text('М',u,y+.94,.36,.195,gold,true)
  }else{
    strip(.1,1.56,.045,.245,red)
    taper(.82,.205,.75,.318,red)
    taper(1.07,.24,.23,.28,0xffdfab,.19)
    strip(0,1.57,.69,.068,0xffffff,.19)
    strip(0,1.637,.59,.044,0xfff7db,.19)
  }
  strip(0,.635,.77,.019,red)
}

export function mcDrive(b:Batches,height:Elevation,lod:number){
  const f=new Face(...menuEnds,b),y=height(...driveAt(11.7,2.47))
  for(const u of [.19,3.21])f.box(u,y-.32,.125,2.86,.08,.16,frame,true)
  f.box(1.7,y+.45,3.46,2.21,.14,.33,frame,true)
  f.box(1.7,y+2.27,3.36,.36,.16,.08,red)
  f.text('МакДрайв',1.7,y+2.29,.31,.17,0xffffff,true)
  for(let j=0;j<3;j++)menuArt(f,.61+1.09*j,y,j,lod)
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
