import * as T from 'three'
import type {World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import {BirdRig,type BirdPose} from './birdMotion.ts'
import {bars,cage,cages} from './notesPlan.ts'

const round=new T.CylinderGeometry(.5,.5,1,8),ball=new T.SphereGeometry(.5,8,5),cone=new T.ConeGeometry(.5,1,8)
const fan=new T.CircleGeometry(1,18,Math.PI*.04,Math.PI*.92)
const plumes=new T.MeshStandardMaterial({roughness:.6,metalness:.15,side:T.DoubleSide})
const turn=(x:number,y:number,z:number)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z))

/** Pull-up and parallel bars on the asphalt of the court on вулиця Миру. */
export function courtBars(w:World,s:Site){
  for(const {p:[x,z],yaw,span,height} of bars){
    s.at(x,w.ground(x,z),z,yaw)
    for(const d of [-span/2,span/2])s.put(d,height/2-.05,0,.07,height+.1,.07,0x4f6f86,round)
    s.bar(-span/2,height,0,span/2,height,0,.034,0x9a9d9c,round)
  }
  s.at(0,0,0)
}

const blue=0x17408c,green=0x1f6b4a,bronze=0x6a6a34,brown=0x8a7352
// One bird about 1.1 m long with its train. +x is forward.
function bird(s:Site,x:number,z:number,yaw:number,pose:BirdPose,hen:boolean){
  const base=s.local
  s.local=base.clone().multiply(new T.Matrix4().makeRotationY(yaw).setPosition(x,.08,z))
  const coat=hen?brown:blue,y=.42,rig=new BirdRig(s.local,x*7+z*13+yaw,pose)
  s.swing=rig.body
  s.put(0,y,0,.38,.23,.21,coat,ball,undefined,0,turn(0,0,.18))
  s.put(-.09,y+.05,0,.3,.17,.2,hen?0x9c8763:0xa9a58d,ball,undefined,0,turn(0,0,-.1))
  for(const d of [-.05,.05]){s.bar(.01,y-.07,d,.02,.02,d,.017,0x8b8270,round);s.put(.05,.01,d,.1,.015,.05,0x8b8270)}
  s.swing=rig.head
  const head:[number,number]=pose==='peck'?[.38,.2]:[.25,.84]
  s.bar(.14,y+.05,0,.23,(y+head[1])/2+.02,0,.085,coat,round);s.bar(.23,(y+head[1])/2+.02,0,head[0],head[1],0,.06,coat,round)
  s.put(head[0]+.01,head[1]+.02,0,.095,.08,.07,coat,ball)
  s.put(head[0]+.08,head[1]+.012,0,.022,.06,.022,0xb5ab95,cone,undefined,0,turn(0,0,-Math.PI/2))
  for(let i=-2;i<3;i++)s.bar(head[0]-.01,head[1]+.05,0,head[0]-.03+i*.012,head[1]+.13,i*.012,.006,hen?brown:0x2f6fb0,round)
  s.swing=rig.body
  if(hen)s.put(-.3,y,0,.34,.05,.13,0x7a6547,ball,undefined,0,turn(0,0,.12))
  else if(pose==='fan'){
    // The raised train faces forward. Rings of eyes sit just in front of it.
    s.put(-.12,y-.06,0,.92,.92,1,green,fan,plumes,0,turn(0,Math.PI/2,0))
    s.put(-.11,y-.06,0,.55,.55,1,bronze,fan,plumes,0,turn(0,Math.PI/2,0))
    for(const [r,n] of [[.84,13],[.68,11],[.52,8]])for(let i=0;i<n;i++){
      const a=Math.PI*(.08+.84*i/(n-1))
      s.put(-.095,y-.06+Math.sin(a)*r,Math.cos(a)*r,.012,.06,.055,0xb08a2c,ball)
      s.put(-.09,y-.06+Math.sin(a)*r,Math.cos(a)*r,.014,.032,.03,0x1c4fae,ball)
    }
  }else{
    for(let i=0;i<5;i++)s.put(-.66,y-.12-i*.012,(i-2)*.055,1.05,.045,.09,i%2?green:bronze,ball,undefined,0,turn(0,(i-2)*-.05,.17))
    for(let i=0;i<9;i++)s.put(-.62-i%3*.2,y-.07-i%3*.035,(Math.floor(i/3)-1)*.085,.05,.02,.045,i%2?0x1c4fae:0xb08a2c,ball)
  }
  s.swing=undefined
  s.local=base
}

// Sheltered by the stair landing of the footbridge. The cages are remembered,
// their size, mesh and the number of birds are estimates.
export function peacocks(w:World,s:Site){
  const {long:L,deep:D,height:H}=cage,post=0x5b4632,wire=0x8d9291
  for(const [n,{p:[x,z],yaw}] of cages.entries()){
    const u=Math.cos(yaw),v=-Math.sin(yaw)
    // The bare terrain: `ground` would lift the cage onto the footbridge.
    const y=Math.max(...[-1,1].flatMap(a=>[-1,1].map(b=>w.height(x+u*a*L/2-v*b*D/2,z+v*a*L/2+u*b*D/2))))
    s.at(x,y,z,yaw)
    s.put(0,-.08,0,L+.06,.3,D+.06,0x8a8478)
    s.put(0,.075,0,L-.1,.02,D-.1,0xb19a6d)
    for(const a of [-1,1])for(const b of [-1,1])s.put(a*L/2,H/2,b*D/2,.07,H,.07,post)
    for(const h of [.12,H-.03]){
      for(const b of [-1,1])s.put(0,h,b*D/2,L,.06,.05,post)
      for(const a of [-1,1])s.put(a*L/2,h,0,.05,.06,D,post)
    }
    s.put(0,H+.04,0,L+.3,.05,D+.3,0x6d7274,undefined,undefined,0,turn(.05,0,0))
    s.shadows=false
    for(const b of [-1,1]){
      for(let i=1;i<L/.11;i++)s.put(-L/2+i*.11,H/2+.03,b*D/2,.007,H-.2,.007,wire)
      for(let h=.22;h<H-.05;h+=.11)s.put(0,h,b*D/2,L,.007,.007,wire)
    }
    for(const a of [-1,1]){
      for(let i=1;i<D/.11;i++)s.put(a*L/2,H/2+.03,-D/2+i*.11,.007,H-.2,.007,wire)
      for(let h=.22;h<H-.05;h+=.11)s.put(a*L/2,h,0,.007,.007,D,wire)
    }
    s.shadows=true
    // Perch, water bowl, and one pair of birds to a cage.
    s.bar(-L/2,.75,-D/2+.25,L/2,.75,-D/2+.25,.05,0x7b6346,round)
    s.put(L/2-.35,.13,D/2-.3,.3,.09,.3,0x7f8a90,round)
    if(n){bird(s,.45,.1,Math.PI,'fan',false);bird(s,-.6,.35,.6,'stand',true)}
    else{bird(s,.5,.15,.25,'stand',false);bird(s,.55,-.35,-2.6,'peck',true)}
  }
  s.at(0,0,0)
}
