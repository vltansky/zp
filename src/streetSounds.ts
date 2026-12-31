import {ambientMix,streetClip,type Vehicle} from './soundScene.ts'
import {shot} from './soundField.ts'
import {busHorns,carHorns,chatter,dogVoices} from './streetClips.ts'
import type {Point} from './types.ts'

type Random=()=>number

// A dog keeps its voice from one visit to the next. Crowd recordings
// contain several overlapping voices, so one fragment is a whole turn.
function phrases(dog:boolean,random:Random){
  let anchor:Point|undefined,due=0,remaining=0,previous=-1
  function reset(){anchor=undefined;remaining=0}
  function tick(t:number,p:Point|undefined,busy:boolean){
    if(!p){reset();return}
    if(!anchor||anchor[0]!==p[0]||anchor[1]!==p[1]){
      anchor=p;remaining=0
      due=t+(dog?2+random()**2*16:.6+random()**2*4)
    }
    if(t<due)return
    // Losing a turn to a passing horn should never queue a late reply.
    if(busy||(remaining&&t-due>1)){
      remaining=0;due=t+1+random()*4
      return
    }
    const voice=Math.abs(Math.floor(p[0]*13+p[1]*7))
    const clips=dog?dogVoices[voice%dogVoices.length]:chatter
    const choices=clips.filter(c=>c!==previous)
    const clip=choices[Math.floor(random()*choices.length)]
    previous=clip
    const speed=dog?.88+(voice%11)*.02+random()*.06:.94+random()*.11
    const level=dog?.32+random()*.15:.095+random()*.055
    const call=streetClip(p,clip,speed,level)
    const end=t+call[shot.length]
    if(!remaining)remaining=1+Math.floor(random()**1.6*(dog?4:3))
    remaining--
    if(remaining)due=end+(dog?.06+random()**2*.64:.25+random()**2*2.1)
    else due=end+(dog?14+random()**2*74:4+random()**2*27)
    return call
  }
  return {tick,reset}
}

export function horn(car:Vehicle,random:Random){
  const clips=car.service?busHorns:carHorns
  const speed=.92+((car.seed??0)>>>0)%17*.01
  const index=Math.floor(random()*clips.length)
  const p:Point=[car.x,car.z]
  const first=streetClip(p,clips[index],speed,.48)
  if(car.service||random()>.23)return first
  const second=streetClip(p,clips[(index+1)%clips.length],speed,.4,first[shot.length]+.06+random()*.18)
  return new Float32Array([...first,...second])
}

type Driver={seen:number;speed:number;patienceUntil?:number;tried:boolean;quietUntil:number;scared?:boolean}

// Give each obstruction one chance to provoke a horn, independent of FPS.
// A red light, a scheduled bus stop and an ordinary yield are quiet.
function trafficHorns(random:Random){
  let drivers=new WeakMap<Vehicle,Driver>(),quietUntil=0
  function reset(){drivers=new WeakMap()}
  function tick(t:number,x:number,z:number,cars:readonly Vehicle[],hour:number){
    let chosen:Vehicle|undefined
    for(const car of cars){
      if(car.tram||Math.hypot(car.x-x,car.z-z)>80)continue
      const speed=Math.abs(car.speed)
      let state=drivers.get(car)
      if(!state||t-state.seen>1){
        state={seen:t,speed,tried:false,quietUntil:state?.quietUntil??0}
        drivers.set(car,state)
      }
      const dt=t-state.seen
      const sudden=car.braking&&dt>0&&state.speed-speed>Math.max(1.5,dt*7)
      state.seen=t;state.speed=speed
      // A driver the player nearly ran into leans on the horn, at any hour.
      const scare=!!car.startled&&!state.scared
      state.scared=!!car.startled
      if(scare&&!chosen&&t>=state.quietUntil&&random()<.6){
        chosen=car
        state.quietUntil=t+6+random()*6
        quietUntil=Math.max(quietUntil,t+2)
        continue
      }
      // A player in the way of a free road hears about it again and again.
      const held=!!car.stalled&&speed<.6
      const blocked=held||!!car.waiting&&!car.courtesy&&speed<.6
      if(blocked)state.patienceUntil??=t+4+random()**2*10
      else state.patienceUntil=undefined
      if(!blocked&&!car.bumped&&!sudden){state.tried=false;continue}
      if(state.tried)continue
      const impatient=state.patienceUntil!==undefined&&t>=state.patienceUntil
      if(!car.bumped&&!sudden&&!impatient)continue
      state.tried=true
      if(held&&impatient&&!chosen){
        chosen=car
        state.tried=false;state.patienceUntil=t+5+random()*6
        quietUntil=Math.max(quietUntil,t+3)
        continue
      }
      if(chosen||t<quietUntil||t<state.quietUntil)continue
      const chance=car.bumped?.7:sudden?.32:.18
      if(random()<chance*(hour>=7&&hour<22?1:.2)){
        chosen=car
        state.quietUntil=t+60+random()*40
        quietUntil=t+12+random()*23
      }
    }
    if(chosen)return horn(chosen,random)
  }
  return {tick,reset}
}

export function streetSchedule(random:Random){
  const barking=phrases(true,random),voices=phrases(false,random),traffic=trafficHorns(random)
  let busyUntil=0,answerAt=0,answer:Point|undefined
  function reset(){barking.reset();voices.reset();traffic.reset();busyUntil=0;answer=undefined}
  function tick(t:number,...args:Parameters<typeof ambientMix>){
    const [p,items,cars,hour]=args
    const mix=ambientMix(...args)
    const honk=traffic.tick(t,p.x,p.z,cars,hour)
    const busy=!!honk||t<busyUntil
    const bark=barking.tick(t,mix.dog.gain>.24?mix.dog.p:undefined,busy)
    // A second yard can answer a short burst. Keep it tied to that yard
    // and drop the reply if the listener has moved or another sound wins.
    if(answer&&(!mix.dog.p||honk||t-answerAt>1||Math.hypot(p.x-answer[0],p.z-answer[1])>38))answer=undefined
    if(bark&&mix.dog.p){
      if(answer)answerAt=t+bark[shot.length]+.5+random()
      else if(random()<.3){
        const [x,z]=mix.dog.p
        const yards=items.filter(({type,p:[u,v]})=>type==='yard'&&Math.hypot(u-x,v-z)>12&&Math.hypot(u-p.x,v-p.z)<37)
        if(yards.length){
          answer=[...yards[Math.floor(random()*yards.length)].p]
          answerAt=t+bark[shot.length]+.6+random()*1.9
        }
      }
    }
    if(answer&&t>=answerAt&&!busy&&!bark){
      const group=dogVoices[Math.abs(Math.floor(answer[0]*13+answer[1]*7))%dogVoices.length]
      const reply=streetClip(answer,group[Math.floor(random()*group.length)],.93+random()*.08,.32)
      answer=undefined;busyUntil=t+reply[shot.length]
      return reply
    }
    const talk=voices.tick(t,mix.voices.gain>.16?mix.voices.p:undefined,busy||!!bark)
    const call=honk??bark??talk
    if(call)busyUntil=t+call[shot.length]+(honk?1:0)
    return call
  }
  return {tick,reset}
}
