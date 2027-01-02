import * as T from 'three'
import {fountainSpray,poolSurface} from '../../../../fountainSpray.ts'
import type {World} from '../../../../geography.ts'
import type {Site} from '../../../../landmarks.ts'
import {upright,type Jet} from '../../../../sprayPlan.ts'
import {solidRound,type Scene} from '../../scene.ts'
import {fortress,fountain,gateWidth} from '../parts/fortress.ts'
import {paving,spot} from '../parts/paving.ts'

// The plaza before the fortress gate, photographed in 2013-2018: grey setts with a red grid,
// a low turquoise basin and a ring of upright jets.
const turquoise=0x2f9f9c,yellow=0xd6a92c,leg=0x34383a
const paint=new T.MeshStandardMaterial({roughness:.7})
const {r}=fountain,centre=spot(fortress,fountain.x,fountain.d)
const rim=new T.LatheGeometry([[r-.35,-.6],[r+.05,-.6],[r+.05,.55],[r-.35,.55],[r-.35,-.6]].map(([x,y])=>new T.Vector2(x,y)),64)
const pipe=new T.TorusGeometry(1.9,.09,8,40).rotateX(Math.PI/2)
const nozzle=new T.CylinderGeometry(.5,.36,1,10)
const pool=new T.CircleGeometry(r-.3,48).rotateX(-Math.PI/2)
const nozzles=Array.from({length:10},(_,i)=>{const a=i*Math.PI/5;return [1.9*Math.cos(a),1.9*Math.sin(a)] as const})

const plaza=(x:number,d:number)=>x>-9&&x<23.5&&d>27.5&&d<88||x>20&&x<73&&d>49.5&&d<81
const walk=(x:number,d:number)=>x>2&&x<gateWidth-2&&d>1.2&&d<=27.5

function tint(x:number,d:number){
  if(walk(x,d))return 0x747069
  if(!plaza(x,d))return
  // Red courses every eight metres, as the grid runs out from the gate.
  const on=(q:number)=>((q%8)+8)%8<1
  return on(x-5)||on(d-28)?0x6b4c4a:(Math.round(x)+Math.round(d))%2?0x6d6d6e:0x737273
}

function bench(w:World,s:Site,x:number,d:number,turn:number){
  const [px,pz]=spot(fortress,x,d)
  s.at(px,w.ground(px,pz),pz,Math.atan2(-fortress.v,fortress.u)+turn)
  for(const k of [-.75,.75]){s.put(k,.22,0,.08,.44,.42,leg);s.put(k,.65,-.24,.08,.5,.06,leg)}
  for(const z of [-.14,0,.14])s.put(0,.46,z,1.9,.05,.11,yellow)
  for(const y of [.66,.82])s.put(0,y,-.24,1.9,.1,.04,yellow)
}

const corner=(x:number,d:number):[number,number]=>[...spot(fortress,x,d)]
export const scene:Scene={name:'kherson-fortress-fountain',points:[corner(-9,1),corner(73,1),corner(73,88),corner(-9,88)],margin:6,fountains:[fountain.mapped],solids:solidRound('scene/fortress-fountain',[...centre],r+.05),draw(w,s,out){
  paving(w,out,fortress,[-9,73,1,88],1,tint)
  s.coating=paint
  const [x,z]=centre,y=w.ground(x,z)
  s.at(x,y,z)
  s.put(0,0,0,1,1,1,turquoise,rim)
  s.put(0,.24,0,1,1,1,0x3f746c,pool,poolSurface)
  s.put(0,.42,0,1,1,1,turquoise,pipe)
  for(const [a,b] of nozzles)s.put(a,.72,b,.2,.6,.2,turquoise,nozzle)
  const jets:Jet[]=nozzles.map(([a,b],i)=>({...upright(a,b,.8,3.3+.5*(i%3),620),spread:.5}))
  for(let i=0;i<28;i++){
    const a=i*Math.PI/14,c=Math.cos(a),q=Math.sin(a)
    jets.push({x:(r-.7)*c,z:(r-.7)*q,height:.1,crest:.75,dx:-.5*c,dz:-.5*q,spread:.1,count:70})
  }
  out.add(fountainSpray(x,y+.24,z,jets))
  for(const a of [20,32.5,55,67])bench(w,s,a,38.5,0)
}}
