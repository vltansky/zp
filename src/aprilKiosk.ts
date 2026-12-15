import {Group} from 'three'
import {aprilKiosk,aprilKioskPoint} from './aprilPlan.ts'
import {Face,batches} from './masonry.ts'
import type {Elevation} from './types.ts'

export function buildAprilKiosk(elevation:Elevation){
  const {center,width,depth}=aprilKiosk
  const b=batches(),group=new Group()
  const face=new Face(aprilKioskPoint(-width/2,depth/2),aprilKioskPoint(width/2,depth/2),b)
  const y=elevation(...center),m=width/2
  const ivory=0xbdc4be,steel=0x566663,trim=0x74423a
  face.box(m,y-.16,width+.58,.27,.29,depth+.56,0x9e9a89,true)
  face.box(m,y+.10,width,2.36,0,depth,ivory,true)
  face.box(m,y+.14,width+.025,.31,.025,depth+.05,steel,true)
  face.box(m,y+2.46,width+.23,.132,.14,depth+.27,0x343c3c,true)
  face.box(m,y+2.18,width+.08,.285,.063,.102,trim,true)
  face.text('ПРОДУКТИ',m-.05,y+2.255,.151,.069,0xe9dbb0)
  for(const x of [.14,1.44,2.96,3.08]){
    face.box(x,y+.43,.035,1.73,.025,.043,0x8b9a92)
  }
  face.box(1.03,y+1,1.59,1.015,.045,.067,steel)
  face.pane(1.03,y+1.08,1.43,.865,.052,5,0xb6bbb0)
  face.box(1.05,y+1.08,.036,.86,.08,.079,ivory)
  face.box(1.03,y+.963,1.73,.05,.218,.24,0xa9ada2)
  face.box(1.03,y+1.95,1.65,.106,.087,.13,0x858c83)
  face.box(2.49,y+.25,.94,1.82,.032,.046,steel)
  face.panel(2.49,y+.295,.83,1.73,.049,0xa2ada4,b.steel,.48,.91)
  face.box(2.18,y+1.04,.104,.032,.105,.066,0x303b37)
  face.box(1.03,y+2.063,1.84,.052,.49,.51,trim)
  face.box(1.03,y+2.013,1.84,.092,.489,.055,0x7f453e)
  face.patina(.83,y+.385,1.46,.54,.033,1)
  for(const side of [-1,1]){
    const u=side*width/2
    const flank=new Face(aprilKioskPoint(u,depth*side/2),aprilKioskPoint(u,-depth*side/2),b)
    const mid=depth/2
    flank.panel(mid,y+.49,depth-.13,1.77,.011,ivory,b.steel,.7,.88)
    for(const x of [.42,1.26,2.08])flank.box(x,y+.42,.039,1.85,.031,.045,0x89958e)
    flank.patina(mid,y+.37,depth-.16,.59,.041,side===1?1:0)
  }
  for(const layer of Object.values(b))layer.add(group,true)
  return group
}
