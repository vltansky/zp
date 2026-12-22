import type {World} from './geography.ts'
import {brakeHiss,hiss,rows,streetClip,tone,type Vehicle} from './soundScene.ts'
import {shotStride} from './soundField.ts'
import {busOpen,busClose,chatter,doorCaution,doorWarning,durations,terminus,tramOpen,tramClose} from './streetClips.ts'
import {wireLateral} from './trolleyContact.ts'
import {bogieBase,type Tram} from './trams.ts'

type Source=Vehicle&Partial<Pick<Tram,'front'|'rear'|'metres'|'dwell'|'blocked'>>
type State={
  seen:number;rolling:boolean;door:number;remaining:number;speed:number;metres:number
  pump:number;contact:number;rattle:number;squeal:number;bell?:number
}

// All distances and timbres except the model's bogie spacing are estimates.
// Travel drives the running gear, the service clock drives the doors. Never
// replay transitions on entry to earshot, re-enabling audio or a tab resume.
export function transitSchedule(random:()=>number,world:World){
  let heard=new WeakMap<Source,State>(),nextPA=0,nextBell=0,nextTalk=0
  function reset(){heard=new WeakMap();nextPA=nextBell=nextTalk=0}
  function tick(t:number,p:{x:number;z:number},cars:readonly Source[]){
    const parts:Float32Array[]=[]
    let size=0
    function add(part:Float32Array){
      if(size+part.length>shotStride*8)return
      parts.push(part);size+=part.length
    }
    for(const c of cars){
      const {service,tram,x,z,u=0,v=0}=c
      if(!service&&!tram)continue
      const distance=Math.hypot(x-p.x,z-p.z)
      if(distance>60)continue
      const speed=Math.abs(c.speed),metres=c.metres??0,seed=(c.seed??0)>>>0
      const remaining=service?.remaining??c.dwell??0
      const door=service?.door??(remaining>1.4?1:0)
      const trolley=service?.trolley||service?.trolleybus
      const a=heard.get(c)
      if(!a||t-a.seen>1||metres<a.metres){
        heard.set(c,{seen:t,rolling:speed>2,door,remaining,speed,metres,pump:t+6+random()*24,
          contact:metres+4+random()*28,rattle:metres+2+random()*9,squeal:0})
        continue
      }
      const pitch=.92+(seed%17)*.01
      // The right-hand doors face the kerb. A traffic light gets air
      // brakes only, never doors, passengers or a departure announcement.
      if(service&&a.rolling&&speed<.6){
        a.rolling=false
        add(brakeHiss(c,random))
      }
      if(speed>2)a.rolling=true
      const opening=door>0&&a.door===0,closing=door<1&&a.door===1
      if(opening||closing){
        const clip=tram?(opening?tramOpen:tramClose):(opening?busOpen:busClose)
        const at:[number,number]=[x-v*1.1,z+u*1.1]
        add(streetClip(at,clip,pitch*(tram?1.06:1.23),.32))
        if(opening&&service?.terminal&&t>=nextPA){
          add(streetClip(at,terminus,1,.21,.55))
          nextPA=t+3
        }else if(opening&&distance<30&&t>=nextTalk&&random()<.58){
          add(streetClip(at,chatter[Math.floor(random()*chatter.length)],.96+.08*random(),.14,.6))
          nextTalk=t+6+random()*6
        }
      }
      // Cue from remaining dwell, not a timer started at arrival. A held
      // door can extend a stop, including while a passenger is boarding.
      const warning=seed%2?doorWarning:doorCaution
      const cue=(tram?1.4:.9)+durations[warning]+.25
      if((tram||trolley||service?.coach)&&door===1&&remaining<=cue&&a.remaining>cue&&
        distance<24&&t>=nextPA&&random()<.72){
        add(streetClip([x-v,z+u],warning,1,.2))
        nextPA=t+8
      }
      if(service&&!service.shuttle&&speed<.5&&t>=a.pump&&distance<23){
        a.pump=t+28+random()*61
        const px=x-u*2,pz=z-v*2
        add(rows([hiss(0,px,pz,.12,185*pitch,150,1.8,2,.19),hiss(.8,px,pz,.061,3300,1900,.46,.7)]))
      }
      if(tram){
        // One chance per obstruction. Ignore ordinary dwell and braking.
        if(!c.blocked||remaining>0)a.bell=undefined
        else{
          a.bell??=t+.4+random()*1.6
          if(t>=a.bell){
            a.bell=Infinity
            if(t>=nextBell&&random()<.68){
              nextBell=t+10
              const bx=x+u*6,bz=z+v*6
              add(rows([905,1476,2310,3480].map((hz,i)=>{
                const f=hz*pitch
                return tone(0,bx,bz,.092/(1+i*.55),f,f,f,.01,1.45-i*.26,0,.003)
              })))
            }
          }
        }
        if(speed>1&&c.front&&c.rear){
          const {front,rear}=c
          const crossed=(offset:number,spacing:number)=>
            Math.floor((metres-offset)/spacing)>Math.floor((a.metres-offset)/spacing)
          const roll=Math.min(speed/9,1)
          // Two bogies traverse the same joint, each with two axle impacts.
          for(const pivot of [front,rear]){
            const offset=pivot===front?0:bogieBase
            if(crossed(offset,25)){
              const {x,z}=pivot,k=.16*roll*(.8+random()*.35)
              add(rows([hiss(0,x,z,k,480,180,.17,1.3,.003),hiss(0,x,z,k*.68,2250,620,.11,1,.002)]))
            }
            if(crossed(offset+1.94,25))add(rows([hiss(0,pivot.x,pivot.z,.13*roll,630,210,.18,1.1,.002)]))
          }
          // A small subset have a flat spot on one rear wheel.
          if(seed%13===0&&crossed(0,2.2))add(rows([hiss(0,rear.x,rear.z,.095*roll,245,117,.125,1,.003)]))
          const curve=Math.abs(front.u*rear.v-front.v*rear.u)
          if(curve>.12&&t>=a.squeal){
            a.squeal=t+.42+random()*.48
            const f=(1160+speed*54)*pitch
            add(rows([hiss(0,front.x,front.z,.22,f,f*1.1,.57,14,.12),
              tone(.02,front.x,front.z,.026,f,f*1.04,f*.93,.15,.49,.28,.08)]))
          }
        }
      }else if(speed>1){
        if(trolley&&metres>=a.contact){
          a.contact=metres+16+random()*58
          const side=wireLateral(world,x,z,u,v,7)
          if(side!==undefined){
            const px=x-u*7-v*side,pz=z-v*7+u*side
            add(rows([hiss(0,px,pz,.147,5400,2100,.098,.7,.002),hiss(.033,px,pz,.07,3700,1800,.085,1,.002)]))
          }
        }
        if(metres>=a.rattle&&speed>a.speed+.045&&distance<26){
          a.rattle=metres+8+random()*30
          const f=360*pitch
          add(rows([hiss(0,x,z,.09,f,f*.72,.15,2,.005),hiss(.05+random()*.05,x,z,.055,f*2,f,.11,2,.004)]))
        }
      }
      a.seen=t;a.speed=speed;a.metres=metres;a.remaining=remaining;a.door=door
    }
    if(!size)return
    const events=new Float32Array(size)
    let i=0
    for(const part of parts){events.set(part,i);i+=part.length}
    return events
  }
  return {tick,reset}
}
