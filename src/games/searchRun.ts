import * as T from 'three'
import {tr} from '../i18n.ts'
import {beacon} from './marks.ts'
import {discard} from './kit.ts'
import {Search,close,goals,grounds,hand} from './search.ts'
import type {Game,Run,Stage} from './types.ts'

// A phone of 2016 on its back in the grass, a little larger than life so that
// the lit screen shows from a few steps away.
function handset(stage:Stage,[x,z]:[number,number]){
  const group=new T.Group(),lit=new T.MeshBasicMaterial({color:0x9fd8ff})
  const body=new T.Mesh(new T.BoxGeometry(.13,.02,.25),new T.MeshStandardMaterial({color:0x15181c,roughness:.4}))
  const screen=new T.Mesh(new T.PlaneGeometry(.11,.2).rotateX(-Math.PI/2).translate(0,.011,0),lit)
  group.name='Lost phone';group.add(body,screen)
  group.position.set(x,stage.world.ground(x,z)+.07,z);group.rotation.set(.12,x%6,.1)
  stage.scene.add(group)
  return {
    glow(on:boolean){lit.color.setHex(on?0xd9f1ff:0x1c2c38)},
    dispose(){discard(group)}
  }
}
function create(stage:Stage,level:number):Run{
  const ground=grounds[level],game=new Search(ground,Math.random()),{player:p,world}=stage
  const [x,z]=ground.start
  // Someone who has just talked to her stays where they are.
  if(p.drive||Math.hypot(p.x-x,p.z-z)>12)stage.jump({id:'game',name:'',current:'',p:ground.start,target:ground.look,note:''})
  let phone:ReturnType<typeof handset>|undefined=handset(stage,game.spot),mark:ReturnType<typeof beacon>|undefined
  let shine=0,ticks=0,ring:typeof import('./ringtone.ts').ring|undefined
  // Without the sound the words in the strip still lead to the phone.
  void import('./ringtone.ts').then(m=>{ring=m.ring}).catch(()=>{})
  const walking=()=>!p.drive&&!p.trip&&!p.ride&&!p.craft?.active
  return {
    captures:false,
    frame(dt){
      const event=game.frame(dt,p.x,p.z,walking())
      if(event==='ring'){
        const dx=game.spot[0]-p.x,dz=game.spot[1]-p.z,d=Math.hypot(dx,dz)
        // The camera looks along -z of its own axes, so its x axis is the right ear.
        const e=stage.camera.matrixWorld.elements
        ring?.(stage.audio?.(),d,(dx*e[0]+dz*e[2])/Math.max(6,d))
        shine=1
      }
      if(event==='found'){
        phone?.dispose();phone=undefined
        stage.toast(tr('Ось він! Тепер назад до Насті'))
        mark=beacon(stage.scene,world,hand,stage.calm)
        mark.at(ground.owner)
      }
      if(event==='done'||event==='dead')return game.result()
      shine-=dt
      phone?.glow(shine>0)
      mark?.frame(dt,0)
      ticks+=dt
      if(game.found&&ticks>.2){ticks=0;stage.guide([p.x,p.z],[[p.x,p.z],ground.owner])}
    },
    hud(){
      const d=Math.hypot(game.spot[0]-p.x,game.spot[1]-p.z)
      return {left:Math.max(0,game.left),
        line:game.found?tr('Віднесіть телефон Насті'):!walking()?tr('Вийдіть, щоб почути дзвінок'):
          d<close?tr('Зовсім поруч! Дивіться під ноги'):
          game.trend==='closer'?tr('Дзвінок ближче'):game.trend==='farther'?tr('Дзвінок далі'):game.trend==='same'?tr('Дзвінок так само далеко'):tr('Прислухайтеся до дзвінка'),
        meters:[{label:tr('Заряд'),value:Math.max(0,game.left)/ground.limit,low:game.left<60}]}
    },
    probe:()=>game,
    dispose(){phone?.dispose();mark?.dispose()}
  }
}
export const game:Game={goals:l=>goals(grounds[l]),create,
  help:()=>tr('Телефон дзвонить щодві секунди. Ідіть на звук: рядок угорі підкаже, ближче він чи далі.')}
