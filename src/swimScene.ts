import * as T from 'three'
import type {SkippingStone} from './skippingStone.ts'
import type {Controls} from './control.ts'
import {stoneSound} from './swimSound.ts'
import {sound} from './radio.ts'
import {swimFoam} from './swimFoam.ts'
import type {Player} from './motion.ts'
import type {Stroke} from './swimming.ts'

export type Swimming={x:number;surface:number;z:number;yaw:number;stroke:Stroke}

// Foam and drops for the player and the people seen online. Nothing is
// built until somebody is in the water.
export function swimScene(parent:T.Group,ui:Controls,compile:(group:T.Object3D)=>Promise<unknown>){
  let foam:ReturnType<typeof swimFoam>|undefined,ready=false,swim:Player['swim'],age=99,pulls=0,began=0
  const stone=ui.pebble,pebbles:T.Mesh[]=[]
  let used=0,play:ReturnType<typeof stoneSound>|undefined,context:AudioContext|undefined
  function draw(s:SkippingStone,dt:number){
    s.step(ui.player.world,dt,impact)
    if(!s.airborne||!s.released)return
    let mesh=pebbles[used++]
    if(!mesh){
      mesh=pebbles[0]?.clone()??new T.Mesh(new T.DodecahedronGeometry(.07),new T.MeshStandardMaterial({color:0x897969}))
      mesh.scale.set(1,.45,.78)
      pebbles.push(mesh);foam!.group.add(mesh)
    }
    mesh.position.set(s.x,s.y,s.z)
    mesh.rotation.y+=dt*38
    mesh.visible=true
  }
  const rings:{x:number;y:number;z:number;age:number}[]=[]
  function impact(x:number,y:number,z:number,power:number){
    if(ui.audio?.state==='running'&&!sound.muted&&!ui.paused){
      if(context!==ui.audio)play=stoneSound(context=ui.audio)
      const distance=Math.hypot(ui.player.x-x,ui.player.z-z)
      if(distance<70)play?.(power,distance)
    }
    foam!.splash(x,y,z,power,18)
    rings.push({x,y,z,age:0})
  }
  return (p:Player,others:readonly Swimming[],facing:number,dt:number,now:number,height:number)=>{
    if(!foam){
      if(!p.swim&&!others.length&&!stone.airborne&&!stone.nearby.size&&stone.holding===undefined)return
      foam=swimFoam();began=now
      const {group}=foam
      void compile(group).catch(error=>console.warn('swim materials',error)).finally(()=>{ready=true;parent.add(group)})
    }
    const own=p.swim
    age+=dt
    if(!ready)return
    foam.begin((now-began)*.001,height)
    if(own){
      if(own!==swim){
        pulls=own.stroke.pulls
        if(own.splash>1){
          age=0
          foam.splash(p.x,own.surface,p.z,Math.min(6.5,1.4+own.splash*.4),Math.min(90,10+own.splash*6))
        }
      }else if(own.stroke.pulls!==pulls){
        pulls=own.stroke.pulls
        if(own.stroke.fast>.5){
          const u=Math.sin(facing),v=-Math.cos(facing)
          foam.splash(p.x+u*.5,own.surface,p.z+v*.5,1.5,5)
          foam.splash(p.x-u*1.6,own.surface,p.z-v*1.6,1.7,5)
        }
      }
      foam.add(own.stroke,p.x,own.surface,p.z,facing,age)
    }
    swim=own
    for(const o of others)foam.add(o.stroke,o.x,o.surface,o.z,o.yaw)
    for(const r of rings)r.age+=dt
    while(rings.length&&rings[0].age>=1.5)rings.shift()
    used=0
    if(stone.airborne){
      draw(stone,dt)
      if(!stone.airborne)stone.score()
    }
    for(const [name,s] of stone.nearby){
      draw(s,dt)
      if(!s.airborne)stone.nearby.delete(name)
    }
    for(let i=used;i<pebbles.length;i++)pebbles[i].visible=false
    for(const r of rings)foam.ripple(r.x,r.y,r.z,r.age)
    foam.end()
  }
}
