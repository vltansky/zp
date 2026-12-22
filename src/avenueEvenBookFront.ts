import {interiors} from './retail.ts'
import {roundPane} from './fanlight.ts'
import {strip} from './fittings.ts'
import type {Face} from './masonry.ts'
import {displayGlass} from './shopGlass.ts'
import {bookshop} from './avenueEvenPlan.ts'

const stone=0xb1967d,reveal=0xd6caba,plinth=0x543e38,metal=0x4b382d,yellow=0xe2cb46

// Sobornyi 58, photo from August 2014: a straight recessed door and two
// arched windows beneath separate yellow panels. Depths are estimated.
export function bookFront(f:Face,x:number,y:number,near:boolean){
  const left=x-bookshop.width/2,door=left+bookshop.door
  const plinthTop=y+.34,spring=y+1.81,sign=y+2.73
  f.box(x,y-.2,bookshop.width,sign-y+.21,.167,.19,stone)
  f.box(x,y-.24,bookshop.width,.58,.226,.11,plinth)
  if(near)for(const h of [.46,.88,1.31,1.74,2.18,2.59])f.panel(x,y+h,bookshop.width,.015,.171,0x8d7462)

  f.box(door,y+.13,1.83,2.48,.239,.09,plinth)
  displayGlass(f,door,y+.17,1.37,2.31,0)
  for(const side of [-1,1])f.box(door+side*.79,y+.11,.23,2.45,.397,.23,reveal)
  f.box(door,y+2.47,1.39,.084,.346,.11,metal)
  f.box(door,y+2.51,1.82,.125,.397,.23,reveal)
  f.box(door,y-.051,2.13,.181,.609,.61,plinth)
  f.box(door,y+.107,2.15,.025,.622,.633,stone)
  if(near){
    f.box(door+.365,y+.17,.052,2.3,.302,.063,metal)
    f.box(door+.271,y+.96,.037,.37,.357,.059,0xd2b9a5)
    f.panel(door-.34,y+1.53,.21,.17,.303,0xebd876)
  }

  for(const at of [left+3.65,left+6.10]){
    const radius=.79
    displayGlass(f,at,plinthTop+.029,radius*2,spring-plinthTop-.05,interiors.indexOf('books'))
    roundPane(f,at,spring,radius,0,.266,7,near?10:6,0x9d9699)
    for(const side of [-1,1])f.box(at+side*(radius+.08),plinthTop,.153,spring-plinthTop,.342,.184,reveal)
    f.box(at,plinthTop,radius*2+.21,.078,.365,.19,reveal)
    const segments=near?10:6
    for(let i=0;i<segments;i++){
      const p=Math.PI*i/segments,q=Math.PI*(i+1)/segments,r=radius+.084
      strip(f,at+r*Math.cos(p),spring+r*Math.sin(p),at+r*Math.cos(q),spring+r*Math.sin(q),.343,.148,reveal)
    }
    if(near)f.box(at,spring-.05,radius*2,.065,.316,.061,metal)
  }
  // September 2015, frame 46. Printed inserts behind the arch reveals.
  const offer=left+6.1,books=left+3.65,red=0xb53831,paper=0xfff5de,blue=0x1d3562
  f.panel(offer,y+.425,1.45,1.33,.276,0xe4d754)
  f.panel(offer,y+.998,1.24,.66,.28,paper)
  f.text('-50',offer-.085,y+1.381,.263,.284,red)
  // The shared lettering sheet has no percent mark.
  strip(f,offer+.153,y+1.418,offer+.29,y+1.601,.285,.024,red)
  for(const s of [-1,1]){
    f.panel(offer+.22+.053*s,y+1.483-.063*s,.061,.063,.286,red)
    f.panel(offer+.22+.053*s,y+1.496-.063*s,.026,.037,.288,paper)
  }
  f.text('на будь-які',offer,y+1.251,.123,.284,red)
  f.text('2 КНИЖКИ!',offer,y+1.055,.196,.284,red)
  f.text('+ ПОДАРУНОК',offer+.155,y+.777,.144,.284,red)
  f.text('НОВОМУ ЧЛЕНУ',offer+.155,y+.642,.114,.284,blue)
  f.text('КНИЖКОВОГО КЛУБУ',offer+.155,y+.524,.101,.284,blue)
  f.panel(books,y+.925,.77,.746,.276,0x8a2026)
  f.panel(books,y+.951,.77,.31,.28,yellow)
  f.text('ОТРИМАЙТЕ',books,y+1.097,.115,.284,blue)
  f.text('ПОДАРУНОК',books,y+.976,.115,.284,red)
  for(const [i,tone] of [blue,0x477467,red,0x426491,0x945b3c,blue].entries()){
    const u=books+(i-2.5)*.227,h=.26+(i%3)*.048
    f.panel(u,y+.43,.215,h,.281,tone)
    if(near)f.panel(u,y+.38+h,.178,.025,.284,paper)
  }
  f.box(door,sign,2.19,.59,.481,.321,yellow)
  f.text('КНИЖКОВИЙ',door,sign+.315,.217,.492,blue)
  f.text('МАГАЗИН',door,sign+.074,.219,.492,blue)
  f.box(left+4.91,sign,4.98,.59,.481,.321,yellow)
  f.panel(left+4.91,sign+.272,4.97,.019,.486,red)
  for(const [x,s] of [[books,1],[offer,-1]]){
    f.text('КНИЖКОВИЙ КЛУБ',x+s*.209,sign+.298,.2,.492,blue)
    f.text('КЛУБ СІМЕЙНОГО ДОЗВІЛЛЯ',x+s*.209,sign+.108,.117,.492,blue)
    const spine=x-s*.844
    for(const side of [-1,1]){
      const tip=spine+side*.241
      f.poly([spine,sign+.158,.495],[tip,sign+.213,.495],[tip,sign+.438,.495],[spine,sign+.389,.495],paper)
      strip(f,spine,sign+.158,tip,sign+.213,.501,.029,red)
    }
  }
}
