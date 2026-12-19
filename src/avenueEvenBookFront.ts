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
    displayGlass(f,at,plinthTop+.029,radius*2,spring-plinthTop-.05,0)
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
  f.box(door,sign,2.19,.59,.481,.321,yellow)
  f.text('КНИЖКОВИЙ',door,sign+.315,.168,.492,0x332c26)
  f.text('МАГАЗИН',door,sign+.105,.164,.492,0x332c26)
  f.box(left+4.91,sign,4.98,.59,.481,.321,yellow)
  f.text('КНИЖКОВИЙ КЛУБ',left+4.91,sign+.29,.218,.492,0x332c26)
  f.text('КЛУБ СІМЕЙНОГО ДОЗВІЛЛЯ',left+4.91,sign+.095,.112,.492,0x332c26)
}
