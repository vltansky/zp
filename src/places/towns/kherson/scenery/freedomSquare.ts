import {SphereGeometry,MeshStandardMaterial} from 'three'
import {stateFlag,hoistFlag} from '../../../../flagCloth.ts'
import type {World} from '../../../../geography.ts'
import type {Site} from '../../../../landmarks.ts'
import type {Scene} from '../../scene.ts'
import {paving,planBox,spot,type Plot} from '../parts/paving.ts'

// The flag and the pedestal under it, as photographed in 2014-2016.
// The plot starts at the north corner of the administration front and looks at the square.
const plot:Plot={x:28422.81,z:-23544.6,u:.36704,v:.9302}
const along=Math.atan2(-plot.v,plot.u)
const mid=42.8,pole=70,at=spot(plot,mid,pole)
const field=[-19,99,19,119] as const
const globe=new SphereGeometry(.5,12,8),stone=new MeshStandardMaterial({roughness:.9})
const granite=0x5e3c38,deep=0x432b29,white=0xf2efe8,black=0x26201f,thread=0xb32a2c

// Lawns in front of and behind the pole, mirrored about the middle of the front.
const lawns=[14,40].flatMap(a=>[[a,pole-24],[a,pole+10]]).flatMap(([a,d])=>[[mid-a-16,d],[mid+a,d]]).filter(([x])=>x>-15&&x<83)
const inside=(x:number,d:number)=>lawns.some(([a,b])=>x>a&&x<a+16&&d>b&&d<b+14)

function tint(x:number,d:number){
  if(inside(x,d))return
  const i=Math.round((x-field[0]-1)/2),j=Math.round((d-field[2]-1)/2)
  if(Math.abs(x-mid)<11&&Math.abs(d-pole)<11)return (i+j)%2?0x8d8880:0x9a958b
  if(i%7===0||j%7===0)return 0x8b857c
  return i%7===3&&j%7===3?0x7a4540:0x5f5e5d
}

function kerbs(w:World,s:Site){
  s.coating=stone
  for(const [a,d] of lawns)for(const [x,z,l,turn] of [[a+8,d,16,0],[a+8,d+14,16,0],[a,d+7,14,1],[a+16,d+7,14,1]]){
    const [px,pz]=spot(plot,x,z)
    s.at(px,w.ground(px,pz),pz,along+turn*Math.PI/2)
    s.put(0,0,0,l+.24,.36,.24,0xc9c4b8)
  }
}

function lamps(w:World,s:Site){
  for(const x of [-12,15.5,70.5,96])for(const d of [26,58,82,112]){
    const [px,pz]=spot(plot,x,d)
    s.at(px,w.ground(px,pz),pz,along)
    s.put(0,.25,0,.4,.5,.4,0x3b3d3f);s.bar(0,.4,0,0,4.1,0,.1,0x3b3d3f);s.bar(-.55,4.1,0,.55,4.1,0,.06,0x3b3d3f)
    for(const k of [-1,1])s.put(k*.55,4.35,0,.46,.46,.46,0xf4f2ea,globe)
  }
}

export const scene:Scene={name:'kherson-freedom-square',points:[[...spot(plot,-19,19)],[...spot(plot,99,19)],[...spot(plot,99,119)],[...spot(plot,-19,119)]],margin:8,solids:[planBox('scene/flag-pedestal',plot,42.8-7,42.8+7,70-7,70+7)],draw(w,s,out){
  const [x,z]=at,y=w.ground(x,z)
  paving(w,out,plot,field,2,tint)
  kerbs(w,s)
  lamps(w,s)
  s.at(x,y,z,along)
  s.put(0,-.35,0,14,1.3,14,deep)
  s.put(0,.6,0,13.2,.5,13.2,granite)
  for(const [k,half] of [[0,3.2],[1,2.75]] as const)s.put(0,1+k*.35,0,2*half,.4,2*half,deep)
  s.put(0,3.5,0,4.4,4.2,4.4,granite)
  s.put(0,5.72,0,4.7,.24,4.7,deep)
  s.put(0,3.5,0,4.46,1.9,4.46,white)
  // The embroidered band: diamonds in red and black, on all four sides.
  for(let side=0;side<4;side++){
    const a=side*Math.PI/2,c=Math.cos(a),q=Math.sin(a)
    const stitch=(u:number,v:number,su:number,sv:number,col:number)=>s.put(u*c+2.235*q,v,-u*q+2.235*c,su,sv,.03,col,undefined,undefined,a)
    for(const v of [2.72,4.28])stitch(0,v,4.46,.12,thread)
    for(let i=-4;i<=4;i++){
      const col=i%2?black:thread,u=i*.48
      stitch(u,3.5,.13,.95,col);stitch(u,3.5,.3,.55,col);stitch(u,3.5,.42,.2,col)
    }
  }
  const top=20
  s.bar(0,5.8,0,0,top,0,.22,0xb9bbbb)
  for(let i=0;i<4;i++){
    const a=Math.PI/4+i*Math.PI/2
    s.bar(1.1*Math.cos(a),5.8,1.1*Math.sin(a),0,8.4,0,.09,0xb9bbbb)
  }
  s.put(0,top+.35,0,.1,.7,.1,0xd9b13c)
  s.put(0,top+.3,0,.62,.1,.08,0xd9b13c)
  for(const k of [-1,1])s.put(k*.28,top+.5,0,.08,.45,.08,0xd9b13c)
  hoistFlag(s,0,top-.1,0,6,4,stateFlag,3)
}}
