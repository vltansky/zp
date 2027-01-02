import type {Face} from '../../../masonry.ts'
import {domeCross,domeProfile,halfDisc,prism,tangent,turned,type Axis} from '../../../turnedForms.ts'
import type {Place} from '../../place.ts'
import {archedWindow,bays,dentils,type Lod} from './parts/openings.ts'
import {octagon,sideOf} from './parts/octagon.ts'

// Summer 2016: bare brick walls, unclad dome, work at the drum. No photograph
// of that state was found, so openings follow the written description only.
const brick=0xa27c6c,dark=0x866253,trim=0xc9bfb0,shell=0x6e6256,gold=0xd4af37,concrete=0x9c978e
const eave=17,drumFoot=21,drumTop=33.5,drum=16.5

/** A barrel vault behind a round gable, from the wall back to the drum. */
function vault(f:Face,y:number,r:number,depth:number,lod:Lod){
  const n=[16,10,6][lod]
  halfDisc(f,0,y,r,.02,brick,n)
  halfDisc(f,0,y,r+.35,.4,trim,n,r-.35)
  for(let i=0;i<n;i++){
    const a=i*Math.PI/n,c=(i+1)*Math.PI/n,at=(t:number,d:number)=>[(r+.35)*Math.cos(t),y+(r+.35)*Math.sin(t),d] as const
    f.poly([...at(a,.4)],[...at(a,-depth)],[...at(c,-depth)],[...at(c,.4)],shell)
  }
}

function wallSide(f:Face,w:number,y:number,bottom:number,lod:Lod,arm:boolean,main:boolean){
  f.panel(0,bottom,w,y+eave-bottom,0,brick,f.batches.brick)
  f.panel(0,bottom,w,y+1.2-bottom,.15,concrete)
  f.box(0,y+eave-.5,w+.4,.5,.45,.5,trim)
  if(!lod)dentils(f,-w/2,w/2,y+eave-1.1,.4,0,.25,dark)
  for(const s of [-1,1])f.box(s*(w/2-.6),bottom,1.3,y+eave-bottom-.4,.4,.5,dark)
  if(!arm){
    for(const x of [-4.6,0,4.6]){
      archedWindow(f,x,y+2.6,1.9,4.8,.04,lod,{frame:dark,pane:2})
      archedWindow(f,x,y+9.2,1.9,5.6,.04,lod,{frame:dark,pane:2})
    }
    f.box(0,y+8.1,w,.4,.25,.25,dark)
    return
  }
  const r=7.6
  for(const s of [-1,1])f.box(s*(r+.1),bottom,.9,y+eave-bottom,.5,.5,dark)
  vault(f,y+eave,r,7,lod)
  archedWindow(f,0,y+8.6,3.6,12.6,.06,lod,{frame:trim,band:.4,pane:2})
  for(const s of [-1,1])archedWindow(f,s*4.3,y+8.6,2.1,8.6+1.4,.06,lod,{frame:trim,band:.3,pane:2})
  // Deep round-headed porch.
  const pw=main?7:5
  f.box(0,bottom,pw,y+5.2-bottom,1.6,1.7,brick)
  halfDisc(f,0,y+5.2,pw/2,1.6,brick,[12,8,5][lod])
  const n=[12,8,5][lod],q=pw/2
  for(let i=0;i<n;i++){
    const a=i*Math.PI/n,c=(i+1)*Math.PI/n
    f.poly([q*Math.cos(a),y+5.2+q*Math.sin(a),1.6],[q*Math.cos(a),y+5.2+q*Math.sin(a),0],[q*Math.cos(c),y+5.2+q*Math.sin(c),0],[q*Math.cos(c),y+5.2+q*Math.sin(c),1.6],shell)
  }
  archedWindow(f,0,y+.3,main?3.4:2.4,main?6:5,1.64,lod,{frame:trim,band:.35,pane:-1,bars:false})
  f.box(0,bottom,pw+2,y+.3-bottom,3,3,concrete)
  f.box(0,bottom,pw+3.2,y+.12-bottom,3.8,3.8,concrete)
}

function cupola(f:Face,axis:Axis,y:number,lod:Lod){
  const seg=[14,8,6][lod],r=2.3
  turned(f,axis,[[r+.5,y],[r+.5,y+.9],[r,y+1],[r,y+6.1],[r+.35,y+6.4],[r+.35,y+6.8],[r-.1,y+6.9]],seg,brick)
  turned(f,axis,[[r-.1,y+6.8],[r+.35,y+7.7],[r+.3,y+8.7],[r-.5,y+9.8],[.9,y+10.7],[.35,y+11.5],[.16,y+12]],seg,gold)
  domeCross(f,axis,y+12,y+14,lod?4:6,gold)
  if(lod<2)for(let k=0;k<8;k++)archedWindow(tangent(f,axis,r*.98,k*Math.PI/4),0,y+1.9,.8,3.4,.06,lod===0?1:2,{frame:trim,band:.15,pane:-1})
}

export const place:Place={name:'mariupolPokrovskyiCathedral',buildings:[[331844379,{
  shell({building,b,y,bottom,lod,elevation}){
    if(building.p.length!==8)return false
    const o=octagon(building.p,b),{frame:f,axis,turn,radius}=o,side=sideOf(radius)
    const west=o.towards(-1,0)
    prism(f,axis,[[radius,y+eave],[drum,y+eave+2.2]],8,turn,shell)
    for(let k=0;k<8;k++){
      const arm=(k-west)%2===0,s=o.side(k,radius)
      wallSide(s,side,y,bottom,lod,arm,k===west)
      if(!arm){const a=o.middle(k);cupola(f,[19.9*Math.cos(a),19.9*Math.sin(a)],y+eave,lod)}
    }
    const seg=[40,24,14][lod]
    turned(f,axis,[[drum+.5,y+eave],[drum+.5,y+drumFoot],[drum,y+drumFoot+.2],[drum,y+drumTop-1.5]],seg,brick)
    turned(f,axis,[[drum,y+drumTop-1.5],[drum+.8,y+drumTop-.9],[drum+.8,y+drumTop-.2],[drum-.4,y+drumTop]],seg,trim)
    turned(f,axis,[...domeProfile(drum-.4,y+drumTop,16.5,[12,8,5][lod],2.4)],seg,shell)
    turned(f,axis,[[2.4,y+49.2],[2.4,y+53.6],[2.8,y+53.9],[2.5,y+54.2],[1.4,y+56.2],[0,y+57]],[16,10,6][lod],shell)
    for(let k=0;k<20;k++){
      const t=tangent(f,axis,drum,turn+k*Math.PI/10)
      archedWindow(t,0,y+24,2.3,6.6,.08,lod,{frame:dark,band:.3,pane:-1})
      if(lod<2)tangent(f,axis,drum,turn+(k+.5)*Math.PI/10).box(0,y+drumFoot,.8,10.8,.35,.5,dark)
    }
    if(lod<2){
      // Scaffold on the street side of the drum.
      const south=o.middle(o.towards(0,1))
      for(let k=-3;k<=3;k++){
        const t=tangent(f,axis,drum+.3,south+k*.15)
        for(const h of [24,26.5,29,31.5])t.box(0,y+h,2.75,.1,1.9,1.1,0x8f7a58,true)
        for(const x of [-1.3,1.3])for(const d of lod?[1.9]:[.9,1.9])t.box(x,y+drumFoot,.09,13.2,d,.09,0x777b7d,true)
        if(!lod)for(const h of [25,27.5,30,32.5])t.box(0,y+h,2.7,.06,1.9,.06,0x777b7d,true)
      }
      for(let k=0;k<8;k++)if(k!==west){
        const s=o.side(k,radius+4.6),w=sideOf(radius+4.6)
        for(const x of bays(-w/2,w/2,8)){
          const gx=s.x+s.u*x,gz=s.z+s.v*x,h=elevation(gx,gz)
          s.box(x,h-.3,w/8-.06,2.3,.03,.06,k%2?0x8f989b:0x868f92,true)
        }
      }
    }
    return true
  },
}]]}
