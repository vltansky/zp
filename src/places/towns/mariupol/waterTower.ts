import {halfDisc,prism,turned} from '../../../turnedForms.ts'
import {markDoor} from '../../../doorways.ts'
import type {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {archedWindow,bays,dentils,framedWindow,type Lod} from './parts/openings.ts'
import {octagon,sideOf} from './parts/octagon.ts'
import {gable} from './parts/roofs.ts'

// 1910 tower in its weathered pre-restoration paint; forms from a 2021 aerial photograph.
const brick=0x8e503f,trim=0xd3cbbd,roof=0x6f3a34,accent=0x5a2e22,plinth=0x96563f
const body=6.25,upper=6.55

function lowerSide(f:Face,y:number,lod:Lod,entrance:boolean){
  const w=sideOf(body)
  // Corner piers carry a white archivolt over a tall brick recess.
  for(const s of [-1,1])f.box(s*(w/2-.42),y+6,.9,9.4,.3,.3,trim)
  const r=w/2-.35,spring=y+15.24
  halfDisc(f,0,spring,r+.25,.32,trim,[14,8,5][lod],r-.5)
  if(lod<2)gable(f,-.5,.5,spring+r+.1,spring+r+.85,.32,trim)
  archedWindow(f,0,y+11.21,1,3.1,.03,lod,{frame:trim,band:.16,pane:3})
  framedWindow(f,0,y+7.85,.95,1.7,.03,lod,trim,1)
  f.box(0,y+10.12,w-1.6,.24,.14,.14,trim)
  if(entrance)return
  framedWindow(f,0,y+3.2,.9,1.1,.45,lod,trim,1)
}

function upperSide(f:Face,y:number,lod:Lod){
  const w=sideOf(upper)
  halfDisc(f,0,y+21.88,1.35,.2,trim,[12,8,5][lod],lod===2?0:.95)
  for(const s of [-1,1]){
    archedWindow(f,s*.55,y+19.94,.78,2.15,.05,lod,{frame:trim,band:.14,pane:3})
    f.box(s*1.28,y+19.78,.42,2.1,.2,.2,trim)
    f.box(s*(w/2-.1),y+18.6,.3,4.5,.16,.2,trim)
  }
  f.box(0,y+19.61,3.1,.24,.26,.26,trim)
  if(!lod)dentils(f,-w/2,w/2,y+22.8,.28,0,.28,trim)
}

export const place:Place={name:'mariupolWaterTower',buildings:[[331846526,{
  shell({building,b,y,bottom,lod}){
    if(building.p.length!==8)return false
    const o=octagon(building.p,b),{frame:c,axis,turn,radius}=o
    const ring=(r0:number,y0:number,r1:number,y1:number,col:number)=>prism(c,axis,[[r0,y+y0],[r1,y+y1]],8,turn,col)
    prism(c,axis,[[radius,bottom],[radius-.05,y+1.3]],8,turn,plinth)
    ring(radius-.05,1.3,body+.3,5.6,trim)
    prism(c,axis,[[body+.3,y+5.6],[body+.5,y+5.7],[body+.5,y+6.05],[body,y+6.2]],8,turn,accent)
    ring(body,6.1,body,17.42,brick)
    prism(c,axis,[[body,y+16.92],[body+.25,y+17.17],[body+.25,y+17.68],[upper+.15,y+18.26],[upper+.15,y+18.6],[upper,y+18.68]],8,turn,trim)
    ring(upper,18.6,upper,23.05,brick)
    prism(c,axis,[[upper,y+22.88],[upper+.4,y+23.22],[upper+.4,y+24.23],[upper+.1,y+24.27]],8,turn,trim)
    prism(c,axis,[[upper+.15,y+24.23],[2.75,y+28.76]],8,turn,roof)
    // Glazed lookout on the tent roof.
    prism(c,axis,[[2.75,y+28.68],[2.75,y+29.77],[2.85,y+29.86]],8,turn,accent)
    ring(2.6,29.77,2.6,31.37,0x3b2f2b)
    prism(c,axis,[[3.25,y+31.28],[3.25,y+31.45],[.1,y+32.63],[0,y+32.63]],8,turn,roof)
    prism(c,axis,[[2.6,y+31.28],[3.25,y+31.28]],8,turn,accent)
    turned(c,axis,[[.08,y+32.54],[.06,y+33.22],[.2,y+33.38],[0,y+33.8]],[8,6,4][lod],trim)
    const door=o.towards(.7,.7)
    for(let k=0;k<8;k++){
      lowerSide(o.side(k,body),y,lod,k===door)
      upperSide(o.side(k,upper),y,lod)
      const s=o.side(k,2.6)
      for(const x of [-.45,.45])s.pane(x,y+29.9,.75,1.35,.03,2,0x8a7466)
      if(lod===2)continue
      dentils(o.side(k,body),-2.3,2.3,y+16.75,.3,0,.34,trim)
      const a=turn+k*Math.PI/4,r=upper+.15
      turned(c,[r*Math.cos(a),r*Math.sin(a)],[[.3,y+23.3],[.3,y+24.98],[.4,y+25.07],[.28,y+25.28],[.3,y+25.49],[0,y+25.7]],lod?5:8,trim)
      if(!lod)for(const x of bays(-.95,.95,7))s.panel(x,y+28.76,.06,1.1,.18,0x46241d)
      if(k%2===door%2){
        const t=o.side(k,5)
        gable(t,-.62,.62,y+25.66,y+26.92,.1,0x2d2320)
        t.poly([-.75,y+25.57,.14],[0,y+27.04,.14],[0,y+27.04,-1.35],[-.75,y+25.57,-.35],roof)
        t.poly([0,y+27.04,.14],[.75,y+25.57,.14],[.75,y+25.57,-.35],[0,y+27.04,-1.35],roof)
      }
    }
    const f=o.side(door,radius)
    f.box(0,bottom,2.7,y+3.3-bottom,.35,.9,trim)
    halfDisc(f,0,y+3.3,1.35,.35,trim,[12,8,5][lod])
    archedWindow(f,0,y+.15,1.35,3.35,.37,lod,{frame:accent,band:.14,pane:12})
    if(!lod)markDoor(f,'door',0,y+.15)
    return true
  },
}]]}
