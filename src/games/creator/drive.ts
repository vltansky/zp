import {Group} from 'three'
import {keyCap} from '../../cardKeys.ts'
import {tr} from '../../i18n.ts'
import {distance} from '../../planar.ts'
import {telemetry} from '../../telemetry.ts'
import type {Point} from '../../types.ts'
import {seat} from '../drive.ts'
import {discard} from '../kit.ts'
import {arch,ghost} from '../raceRun.ts'
import {route} from '../route.ts'
import type {Stage} from '../types.ts'
import {Gold,other,type Layout,type Side} from './gold.ts'

export function play(s:Stage,d:Layout,side:Side,mode:string,finish:(r:Gold,trace:number[][],reason?:string)=>void){
  const r=new Gold(d),p=s.player,points=d.points,enemy=other(side),trace:number[][]=[]
  const from=points[side],bot:Point=[...points[enemy]]
  const path=route(s.world,from,points.gold)
  const ahead=path?.find(q=>distance(from,q)>4)??points.gold
  const restore=s.closedRoads()
  const yaw=Math.atan2(ahead[0]-from[0],from[1]-ahead[1])
  if(!seat(s,{x:from[0],z:from[1],yaw},true)||distance([p.x,p.z],from)>8){
    restore();return
  }
  p.speed=p.steer=p.side=0
  const root=new Group(),car=ghost(enemy==='cops'?0x338bff:0xff6834)
  const gold=arch(false),home=arch(true)
  root.add(gold,home,car);s.scene.add(root)
  for(const [mesh,at] of [[gold,points.gold],[home,from]] as const){
    mesh.position.set(at[0],s.world.ground(...at,undefined,true),at[1])
    mesh.rotation.y=yaw
  }
  const bar=document.createElement('div')
  bar.id='goldRace'
  const info=document.createElement('span'),quit=document.createElement('button')
  quit.innerHTML=tr('Вийти із заїзду')+keyCap('Backspace',s.touch)
  bar.append(info,quit);s.root.append(bar)
  let ended=false,started=false,replan=0,guide=0,refresh=0,sample=0
  let journey:Point[]=[],last:Point=[p.x,p.z]
  const id='gold-'+mode+'-'+side
  telemetry?.mission(id,'start',performance.now())
  // Release the isolated road session before opening the result, including on interruption.
  function stop(reason?:string){
    if(ended)return
    ended=true
    telemetry?.mission(id,r.winner?r.winner===side?'done':'failed':reason?'interrupted':'quit',performance.now())
    bar.remove();discard(root);s.guide(last);restore();finish(r,trace,reason)
  }
  quit.onclick=()=>stop()
  function frame(dt:number){
    if(ended)return
    const here:Point=[p.x,p.z]
    if(!p.drive||distance(last,here)>30)return stop(tr('Заїзд перервано'))
    last=here
    if(!started&&Math.abs(p.speed)>.4){started=true;refresh=0}
    if(!started)dt=0
    replan-=dt
    if(replan<=0){
      const goal=!r.holder?points.gold:r.holder===enemy?points[enemy]:here
      const path=route(s.world,bot,goal)
      if(!path)return stop(tr('Немає проїзного маршруту'))
      journey=path;replan=.75
    }
    let step=dt*d.speed
    while(journey.length&&step>0){
      const q=journey[0],n=distance(bot,q)
      if(n>.01)car.rotation.y=Math.atan2(bot[0]-q[0],bot[1]-q[1])
      if(n<=step){bot[0]=q[0];bot[1]=q[1];journey.shift();step-=n}
      else{bot[0]+=(q[0]-bot[0])*step/n;bot[1]+=(q[1]-bot[1])*step/n;break}
    }
    car.position.set(bot[0],s.world.ground(...bot,undefined,true),bot[1])
    sample+=dt
    // Evaluate exactly the quantized samples the catalog replays. Never send a per-frame stream.
    if(sample>=.2){
      const [a,b]=side==='cops'?[here,bot]:[bot,here]
      const pack=(q:Point):Point=>[Math.round(q[0]*10)/10,Math.round(q[1]*10)/10]
      const x=pack(a),y=pack(b),ms=Math.round(sample*1000),prior=r.holder
      trace.push([ms,...x,...y]);sample=0
      r.step(ms/1000,x,y)
      if(r.winner)return stop()
      if(r.holder!==prior){
        guide=refresh=replan=0
        s.toast(r.holder===side?tr('Золото у вас! На базу'):tr('Золото в суперника! Перехопіть його'))
      }
    }
    gold.visible=!r.holder;home.visible=r.holder===side
    const to=!r.holder?points.gold:r.holder===side?from:bot
    guide-=dt;refresh-=dt
    if(guide<=0){s.guide(here,route(s.world,here,to));guide=.8}
    if(refresh<=0){
      const goal=!r.holder?tr('Заберіть золото'):to===bot?tr('Ударте авто суперника'):tr('Поверніться на базу')
      info.textContent=(started?Math.ceil(d.seconds-r.elapsed)+tr(' с'):tr('Рушайте'))+' · '+goal+' '+Math.round(distance(here,to))+tr(' м')
      refresh=.15
    }
  }
  return {frame}
}
