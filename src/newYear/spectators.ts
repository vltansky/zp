import * as T from 'three'
import type {World} from '../geography.ts'
import type {Person} from '../footTraffic.ts'
import {castSeed,customer,walkTo} from '../games/customers.ts'
import {festivalTree} from './showPlan.ts'

export function spectators(world:World,cast:Person[],scene:T.Scene){
  const [x,z]=festivalTree.at
  const ball=new T.Mesh(new T.SphereGeometry(.095,10,8),new T.MeshStandardMaterial({color:0xf4faff}))
  ball.visible=false
  scene.add(ball)
  const group:{actor:Person;angle:number;radius:number}[]=[]
  let time=0
  return (eye:T.Vector3,dt:number,gather:boolean,watch:boolean,snow:boolean)=>{
    ball.visible=false
    if(Math.hypot(eye.x-x,eye.z-z)>85){
      for(const {actor} of group){
        const i=cast.indexOf(actor)
        if(i>=0)cast.splice(i,1)
      }
      group.length=0
      return
    }
    time+=dt
    if(!group.length){
      for(const [i,angle] of [-1.75,-1.39,-2.64,-2.48,-2.34,-1.96,-1.88,-1.23,-1.1,-.72,-.62,-.23,-.14,.01].entries()){
        const child=i<2,radius=child?16:10+i%3*1.18
        const start=radius+(child||gather?0:4)
        const seed=castSeed(690+i*107,{woman:i%2===0,age:child?'young':'adult',cap:i%3===0})
        const actor=customer(world,seed,x+Math.cos(angle)*start,z+Math.sin(angle)*start,-Math.PI/2-angle)
        actor.garb=i%3
        if(child)actor.scale=.72+i*.04
        group.push({actor,angle,radius})
        cast.push(actor)
      }
    }
    const turn=Math.floor(time/2.4)%2,phase=time%2.4
    for(const [i,{actor,angle,radius}] of group.entries()){
      const child=i<2,playing=child&&snow&&!watch
      const r=radius+(child||gather?0:4+.65*Math.sin(time*.48+i))
      const face=playing?Math.atan2(group[1-i].actor.x-actor.x,group[1-i].actor.z-actor.z):-Math.PI/2-angle
      walkTo(actor,world,x+r*Math.cos(angle),z+r*Math.sin(angle),face,dt)
      actor.festivalPose=watch?'sky':playing&&i===turn&&phase<1?'throw':undefined
      if(actor.festivalPose==='throw')actor.rest=phase
    }
    if(snow&&!watch&&phase>=.4&&phase<1.5){
      const a=group[turn].actor,b=group[1-turn].actor,t=(phase-.4)/1.1
      ball.position.set(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t+1.05+5.6*t*(1-t),a.z+(b.z-a.z)*t)
      ball.visible=true
    }
  }
}
