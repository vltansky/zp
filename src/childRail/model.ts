import * as T from 'three'
import {PaintedKit} from '../paintedKit.ts'
import {carriage,engine} from './plan.ts'

// Own models after 2008-2016 photographs of ТУ2-136/144 and the ПВ40
// carriages: blue with a yellow line, orange-red skirt, white roofs. Local x runs
// along the track, the engine's cab looks to +x, y 0 is the top of the rail.
const blue=0x1f74b4,light=0x3a93cf,yellow=0xe3b52c,white=0xd9dbd6,glass=0x1a242b,dark=0x24262a,red=0xb3321f,cream=0xc9c7b9

class Kit extends PaintedKit{
  /** Both long sides at once: a panel standing `out` proud of the middle. */
  sides(x:number,y:number,out:number,l:number,h:number,tint:number){for(const k of [-1,1])this.box(x,y,k*out,l,h,.03,tint)}
  wheel(x:number,r:number,tint:number,half=.375){
    for(const k of [-1,1])this.add(new T.CylinderGeometry(r,r,.09,14),x,r,k*half,tint,new T.Euler(Math.PI/2,0,0))
  }
  /** Arched roof along x. */
  roof(x:number,y:number,l:number,w:number,rise:number,tint:number){
    const g=new T.CylinderGeometry(w/2,w/2,l,16,1,false,0,Math.PI)
    g.scale(rise/(w/2),1,1)
    this.add(g,x,y,0,tint,new T.Euler(0,0,Math.PI/2))
  }
  bogie(x:number){
    for(const k of [-.65,.65])this.wheel(x+k,.3,dark)
    this.box(x,.36,0,1.9,.2,1.05,dark)
  }
}

function engineModel(){
  const k=new Kit(),l=engine-1
  for(const x of [-2.9,2.9])k.bogie(x)
  k.box(0,.66,0,l,.24,2.2,red)
  k.box(-.05,1.32,0,l-.2,1.1,2.36,blue)
  k.box(-.05,2.3,0,l-.35,.9,2.26,cream)
  k.roof(-.05,2.72,l-.4,2.26,.5,cream)
  k.sides(0,1.06,1.19,l-.3,.1,yellow);k.sides(0,1.86,1.17,l-.25,.05,yellow)
  // Round engine-room windows, louvres, then the cab with its door.
  for(let i=0;i<5;i++)for(const s of [-1,1])
    k.add(new T.CylinderGeometry(.23,.23,.03,12),-3.7+i*1.05,2.32,s*1.14,glass,new T.Euler(Math.PI/2,0,0))
  for(const x of [-3.4,-1.6,.2])k.sides(x,1.42,1.19,1,.5,0x1a5f94)
  k.sides(3.2,2.32,1.14,.78,.62,glass);k.sides(2.05,1.9,1.15,.72,1.9,0x1b679f);k.sides(2.05,2.42,1.165,.46,.5,glass)
  for(const s of [-1,1]){
    k.box(l/2-.12,2.34,s*.52,.06,.62,.86,glass)
    k.box(-l/2+.1,2.32,s*.5,.06,.5,.6,glass)
    k.add(new T.CylinderGeometry(.1,.1,.06,10),l/2-.08,1.3,s*.82,0xf2ead0,new T.Euler(0,0,Math.PI/2))
  }
  // Head lamp on the brow, red snowplough and beam under the nose.
  k.add(new T.CylinderGeometry(.2,.2,.2,14),l/2-.05,2.86,0,0xf4efda,new T.Euler(0,0,Math.PI/2))
  k.box(l/2-.05,1.42,0,.04,.3,.5,yellow)
  for(const e of [-1,1]){k.box(e*l/2,.62,0,.22,.36,2.1,red);k.box(e*(l/2+.2),.55,0,.36,.18,.2,dark)}
  k.box(l/2+.14,.32,0,.1,.36,1.6,red)
  for(const s of [-1,1])for(let i=0;i<5;i++)k.box(-3.6+i*1.4,.98,s*1.24,.03,.5,.03,0xbfc3c2)
  k.box(-1.2,3.26,0,1.1,.14,.8,dark)
  return k.finish()
}
function carriageModel(){
  const k=new Kit(),l=carriage-.75
  for(const x of [-3.4,3.4])k.bogie(x)
  k.box(0,.62,0,l,.16,2,dark)
  k.box(0,1.2,0,l,1,2.3,light);k.box(0,2.52,0,l,.32,2.3,light)
  k.box(0,2.03,0,l-.1,.72,2.24,glass)
  k.roof(0,2.68,l+.1,2.36,.42,white)
  k.sides(0,1.56,1.165,l,.12,yellow)
  // Window posts, end doors with yellow handrails.
  for(let i=0;i<=8;i++)k.box(-3.6+i*.9,2.03,0,.2,.74,2.31,light)
  for(const e of [-1,1]){
    k.box(e*(l/2-.45),2.03,0,.9,.74,2.31,light)
    k.sides(e*(l/2-.45),1.62,1.17,.62,1.76,blue);k.sides(e*(l/2-.45),2.1,1.185,.36,.6,glass)
    for(const s of [-1,1])k.box(e*(l/2-.05),1.5,s*1.2,.03,1.2,.03,yellow)
    k.box(e*(l/2+.18),.55,0,.4,.16,.18,dark);k.box(e*(l/2+.02),1.7,0,.05,1.7,.7,blue)
    k.sides(e*(l/2-.45),.42,1.02,.6,.05,0x6b6e70)
  }
  return k.finish()
}
/** Кп4-456: outside cylinders, tall chimney, small four-axle tender. */
export function steamModel(){
  const k=new Kit(),black=0x1d1f20,spoke=0x9d2a1c
  const drum=(x:number,y:number,r:number,l:number,t=black)=>k.add(new T.CylinderGeometry(r,r,l,16),x,y,0,t,new T.Euler(0,0,Math.PI/2))
  const stack=(x:number,y:number,a:number,b:number,h:number,t=black)=>k.add(new T.CylinderGeometry(b,a,h,14),x,y,0,t)
  for(let i=0;i<4;i++)k.wheel(-1.1+i*.95,.4,spoke,.42)
  k.box(.3,.72,0,5.4,.16,1.2,spoke);k.sides(.35,.42,.52,3.1,.09,0xb9bcbd)
  drum(.95,1.5,.52,3.5);drum(2.9,1.5,.55,.6);drum(3.22,1.5,.46,.06,0x35393a)
  stack(2.85,2.35,.16,.24,.8);stack(1.6,2.1,.3,.26,.4);stack(.5,2.08,.28,.24,.36)
  k.box(-1.5,1.75,0,1.7,2,2,0x1f3a2a);k.roof(-1.5,2.72,2.1,2.2,.3,black);k.sides(-1.5,2.15,1.01,.7,.62,glass)
  for(const s of [-1,1])k.box(2.5,.72,s*.72,.7,.42,.36,black)
  k.box(3.55,.62,0,.16,.32,1.9,spoke)
  k.add(new T.CylinderGeometry(.15,.15,.16,12),3.36,2.18,0,0xf0ead2,new T.Euler(0,0,Math.PI/2))
  for(const x of [-3.5,-4.2,-5.2,-5.9])k.wheel(x,.28,spoke,.4)
  k.box(-4.7,.68,0,3.9,.2,1.7,black);k.box(-4.7,1.3,0,3.7,1.05,1.8,0x1f3a2a);k.box(-4.4,1.86,0,2.6,.14,1.4,black)
  return k.finish()
}
export const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.52,metalness:.08})
export const trainModels=()=>({engine:engineModel(),carriage:carriageModel()})
