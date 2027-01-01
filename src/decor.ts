import * as T from 'three'
import {drawBench} from './benches.ts'
import {seatBlocks} from './benchPlan.ts'
import {closeMark,keyCap,plainKey} from './cardKeys.ts'
import {clampAdded,newItem,parseDecor,roomFor,type DecorItem,type DecorKind} from './decorPlan.ts'
import {fineTrees} from './crownDetail.ts'
import type {FineTree} from './fineCrown.ts'
import {annualPatch} from './flowerbeds.ts'
import type {World} from './geography.ts'
import {tr} from './i18n.ts'
import {Batch,type Blocker} from './streetBatch.ts'
import {stampTree} from './streetTree.ts'
import {Species} from './treeSurvey.ts'

// A trial of small things a player may propose for the city. Nothing leaves
// this browser: the owner alone sees what was put down.
type Visitor={x:number;y:number;z:number;yaw:number;view:number;drive:boolean;trip?:unknown;room?:unknown}
type Host={touch:boolean;paused:boolean;toast(text:string,ms?:number):void}
type Site={scenery(x:number,z:number,r:number):boolean;moving(x:number,z:number,r:number):boolean
  doors():Iterable<readonly {x:number;z:number}[]>;busy():boolean;compile(group:T.Object3D):Promise<unknown>}

const store='zp-decor-trial',most=5,ahead:Record<DecorKind,number>={bench:3.2,tree:4.6,flowers:3}
const kinds:DecorKind[]=['bench','tree','flowers']
const names:Record<DecorKind,string>={bench:tr('Лавка'),tree:tr('Дерево'),flowers:tr('Клумба')}
const labelAt:Record<DecorKind,number>={bench:1.55,tree:2.5,flowers:1.25}
const reasons={water:tr('Тут вода'),road:tr('Тут проїжджа частина'),path:tr('Це посеред доріжки'),door:tr('Занадто близько до дверей'),
  slope:tr('Тут занадто круто'),taken:tr('Тут уже щось стоїть'),near:tr('Тут стоїть ваша річ')}
const up=new T.Vector3(0,1,0),stone=new T.BoxGeometry(),rim=new T.MeshStandardMaterial({roughness:.93})
const soil=new T.CylinderGeometry(.5,.5,1,18),loam=new T.MeshLambertMaterial()
const good=new T.Color(0x53d86a),bad=new T.Color(0xf0483e)

function build(w:World,{kind,x,z,a}:DecorItem){
  const batch=new Batch(w.ground),blocks:Blocker[]=[],y=w.ground(x,z)
  if(kind==='bench'){
    drawBench(batch,w,0,blocks,[x,z],a,()=>false,{seats:4})
    if(!blocks.length)blocks.push(...seatBlocks([x,z],a,2))
  }else if(kind==='tree')stampTree(batch,w,blocks,0,{x,y,z,h:6.2,a,clearance:1.5,column:0,scenery:false,species:Species.linden,
    tint:new T.Color(.84,.8,.74),width:3.7,spread:.9})
  else{
    const q=new T.Quaternion()
    batch.stamp(soil,loam,x,y+.05,z,1.62,.16,1.62,q,0x3d2c1f)
    for(let i=0;i<16;i++){
      const t=a+i*Math.PI/8,u=x+Math.cos(t)*.86,v=z-Math.sin(t)*.86
      batch.stamp(stone,rim,u,w.ground(u,v)+.07,v,.17,.2,.325,new T.Quaternion().setFromAxisAngle(up,t),i%4?0xa8a399:0x918d83)
    }
    const tints=[0xee497c,0xf2c230,0xb33b8d]
    for(let i=0;i<13;i++){
      const ring=i?i<5?.34:.64:0,t=a+i*(i<5?Math.PI/2:Math.PI/4)
      annualPatch(batch,x+Math.cos(t)*ring,y+.11,z-Math.sin(t)*ring,t*1.7,.62+.12*((i*7)%3),tints[i?i<5?1:i%2?0:2:1],true)
    }
    batch.shadow(x,y,z,2.1)
    blocks.push([x,z,.82])
  }
  return {group:batch.finish(true,false,false),blocks}
}

function label(text:string){
  const c=document.createElement('canvas'),g=c.getContext('2d')!,font='600 30px system-ui,sans-serif'
  g.font=font
  c.width=Math.ceil(g.measureText(text).width)+44;c.height=56
  g.font=font;g.fillStyle='#16191ed9'
  g.beginPath();g.roundRect(0,0,c.width,c.height,28);g.fill()
  g.fillStyle='#ffc857';g.textBaseline='middle';g.fillText(text,22,30)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,fog:false,toneMapped:false}))
  sprite.userData.wide=c.width/c.height
  return sprite
}

export function decor(ui:Host,w:World,p:Visitor,site:Site){
  const group=new T.Group(),shown=new Map<DecorItem,ReturnType<typeof build>>(),tags=new Map<DecorItem,T.Sprite>()
  let items:DecorItem[]=[]
  try{items=parseDecor(localStorage.getItem(store))}catch{/* Private mode: things live until the page closes. */}
  const save=()=>{try{localStorage.setItem(store,JSON.stringify(items))}catch{/* Same as above. */}}

  let kind:DecorKind|undefined,turn=0,reason:keyof typeof reasons|undefined,own:DecorItem|undefined,spot:DecorItem|undefined,last=''
  const ghosts=new Map<DecorKind,{pivot:T.Group;crowns:FineTree[]}>()
  // Crowns near the player hand their foliage to FineCrowns, which has to know these trees as well.
  let crownList:readonly FineTree[]=[],crownSource:readonly FineTree[]|undefined,stale=true
  const mark=new T.Mesh(new T.RingGeometry(.9,1.08,40).rotateX(-Math.PI/2),new T.MeshBasicMaterial({transparent:true,opacity:.9,depthWrite:false,fog:false,toneMapped:false}))
  mark.visible=false;mark.renderOrder=3
  group.add(mark)

  // Both stand in the shared column, which already keeps clear of the map and the buttons.
  const news=document.getElementById('news')!
  const chip=document.createElement('button')
  chip.id='decorOpen';chip.type='button';chip.className='newsChip';chip.hidden=true
  chip.innerHTML='<span>'+tr('Поставити річ')+'</span>'+(ui.touch?'':'<kbd>X</kbd>')
  const card=document.createElement('div')
  card.id='decorCard';card.hidden=true
  card.innerHTML='<div class="things">'+kinds.map((k,i)=>'<button type="button" data-kind="'+k+'">'+names[k]+(ui.touch?'':'<kbd>'+(i+1)+'</kbd>')+'</button>').join('')+
    '<button type="button" class="x" aria-label="'+tr('Скасувати')+'">'+closeMark(ui.touch)+'</button></div><p role="status"></p><div class="deeds">'+
    '<button type="button" class="left" aria-label="'+tr('Повернути ліворуч')+'">↺'+(ui.touch?'':'<kbd>Q</kbd>')+'</button>'+
    '<button type="button" class="right" aria-label="'+tr('Повернути праворуч')+'">↻'+(ui.touch?'':'<kbd>E</kbd>')+'</button>'+
    '<button type="button" class="place"><span></span>'+(ui.touch?'':'<kbd>Enter</kbd>')+'</button></div>'
  news.append(chip,card)
  const $=<E extends HTMLElement>(q:string)=>card.querySelector<E>(q)!
  const status=$('p'),place=$<HTMLButtonElement>('.place'),word=$('.place span')

  const chooser=document.getElementById('chooser')
  const ready=()=>chooser?.hidden!==false&&!p.drive&&!p.trip&&!p.room&&!ui.paused&&!site.busy()
  function choose(next?:DecorKind){
    kind=next;last='';stale=true
    card.hidden=!next
    document.body.classList.toggle('decorating',!!next)
    for(const [k,g] of ghosts)g.pivot.visible=k===next
    mark.visible=!!next
    for(const b of card.querySelectorAll<HTMLButtonElement>('[data-kind]'))b.setAttribute('aria-pressed',String(b.dataset.kind===next))
    if(next&&!ghosts.has(next)){
      // One copy at the city's zero point, moved as a whole while the player aims.
      const base=newItem(next,p.x,p.z,0),made=build(w,base),pivot=new T.Group()
      made.group.position.set(-base.x,-w.ground(base.x,base.z),-base.z)
      pivot.add(made.group);ghosts.set(next,{pivot,crowns:fineTrees(pivot)});group.add(pivot)
      void site.compile(pivot)
    }
  }
  function refuse(item:DecorItem):keyof typeof reasons|undefined{
    const {x,z,a}=item,feet:readonly (readonly [number,number,number])[]=item.kind==='bench'?seatBlocks([x,z],a,2).map(b=>[b[0],b[1],.3] as const):[[x,z,item.kind==='tree'?.5:.9]]
    for(const [u,v,r] of feet){
      if(w.wet(u,v))return 'water'
      const way=roomFor(w.near(u,v).edges,u,v,r)
      if(way)return way
    }
    for(const list of site.doors())if(list.some(d=>Math.hypot(d.x-x,d.z-z)<2.4))return 'door'
    const y=w.ground(x,z)
    for(const [u,v] of [[.9,0],[-.9,0],[0,.9],[0,-.9]])if(Math.abs(w.ground(x+u,z+v)-y)>.3)return 'slope'
    if(Math.abs(y-p.y)>1.5)return 'slope'
    if(item.kind==='tree'&&w.wall(x,z,1.9))return 'taken'
    for(const [u,v,r] of feet)if(w.wall(u,v,r)||site.scenery(u,v,r)||site.moving(u,v,r))return 'taken'
  }
  function confirm(){
    if(own){
      items=items.filter(i=>i!==own);hide(own);save()
      ui.toast(tr('Прибрано'));own=undefined;last='';return
    }
    if(!spot||reason)return
    if(items.length>=most){ui.toast(tr('Можна мати не більше п’яти речей. Приберіть одну, щоб поставити нову'),4500);return}
    items=clampAdded(items,spot,most);save()
    choose()
    ui.toast(tr('Готово. Поки що це бачите лише ви'),4500)
  }
  function hide(item:DecorItem){
    const made=shown.get(item),tag=tags.get(item)
    if(made){
      group.remove(made.group)
      made.group.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose()})
      shown.delete(item);stale=true
    }
    if(tag){group.remove(tag);tag.material.map?.dispose();tag.material.dispose();tags.delete(item)}
  }
  const spin=(d:number)=>{turn+=d*Math.PI/12}
  chip.onclick=()=>{if(ready())choose('bench')}
  card.onclick=e=>{
    const b=(e.target as Element).closest('button')
    if(!b)return
    if(b.dataset.kind)choose(b.dataset.kind as DecorKind)
    else if(b===place)confirm()
    else if(b.classList.contains('left'))spin(1)
    else if(b.classList.contains('right'))spin(-1)
    else choose()
  }
  window.addEventListener('keydown',e=>{
    const held=e.repeat&&kind&&(e.code==='KeyQ'||e.code==='KeyE')
    if(!held&&!plainKey(e)||!ready())return
    if(!kind){if(e.code!=='KeyX'||chip.hidden)return;choose('bench')}
    else if(e.code==='KeyX')choose()
    else if(/^Digit[123]$/.test(e.code))choose(kinds[Number(e.code[5])-1])
    else if(e.code==='KeyQ')spin(1)
    else if(e.code==='KeyE')spin(-1)
    else if(e.code==='Enter'||e.code==='NumpadEnter')confirm()
    else return
    e.preventDefault();e.stopImmediatePropagation()
  },true)

  return {
    group,
    solid:(x:number,z:number,r:number)=>{
      for(const {blocks} of shown.values())for(const b of blocks)if(Math.hypot(x-b[0],z-b[1])<r+b[2])return true
      return false
    },
    crowns(list:readonly FineTree[]){
      if(!stale&&list===crownSource)return crownList
      stale=false;crownSource=list
      const mine=[...shown.values()].flatMap(made=>fineTrees(made.group)),ghost=kind&&ghosts.get(kind)
      if(ghost&&ghost.pivot.visible){
        const inner=ghost.pivot.children[0].matrixWorld
        mine.push(...ghost.crowns.map(t=>({...t,matrix:t.matrix.clone().premultiply(inner)})))
      }
      return crownList=mine.length?[...list,...mine]:list
    },
    frame(){
      const free=ready()
      if(chip.hidden!==(!free||!!kind))chip.hidden=!free||!!kind
      if(kind&&(p.drive||p.trip||p.room))choose()
      for(const item of items){
        const d=Math.hypot(item.x-p.x,item.z-p.z)
        if(d<170&&!shown.has(item)){
          const made=build(w,item),tag=label(tr('На розгляді · бачите лише ви'))
          tag.position.set(item.x,w.ground(item.x,item.z)+labelAt[item.kind],item.z)
          shown.set(item,made);tags.set(item,tag);group.add(made.group,tag);stale=true
        }else if(d>200&&shown.has(item))hide(item)
        const tag=tags.get(item)
        if(tag){
          tag.visible=!kind&&d<22&&!site.busy()
          // Close by, the words keep their size on screen instead of filling a phone.
          const tall=Math.min(.26,d*.032)
          tag.scale.set(tall*tag.userData.wide,tall,1)
        }
      }
      if(!kind)return
      const look=p.yaw+p.view,d=ahead[kind]*(innerWidth<innerHeight?1.5:1),x=p.x+Math.sin(look)*d,z=p.z-Math.cos(look)*d
      const now=[kind,x.toFixed(2),z.toFixed(2),turn.toFixed(2),look.toFixed(2)].join()
      if(now===last)return
      last=now
      spot=newItem(kind,x,z,-look+turn)
      own=items.find(i=>Math.hypot(i.x-x,i.z-z)<1.1)
      reason=own?'near':refuse(spot)
      const pivot=ghosts.get(kind)!.pivot,y=w.ground(x,z)
      pivot.position.set(x,y,z);pivot.rotation.y=spot.a;pivot.visible=!own
      pivot.updateMatrixWorld(true);stale||=kind==='tree'
      mark.position.set(x,y+.07,z)
      mark.quaternion.setFromUnitVectors(up,new T.Vector3(w.ground(x-.6,z)-w.ground(x+.6,z),1.2,w.ground(x,z-.6)-w.ground(x,z+.6)).normalize())
      mark.scale.setScalar(kind==='bench'?1.25:1.05)
      ;(mark.material as T.MeshBasicMaterial).color.copy(reason?bad:good)
      status.textContent=reason?reasons[reason]:ui.touch?tr('Ідіть і повертайтеся, щоб обрати місце'):tr('Ідіть і дивіться навколо, щоб обрати місце')
      card.classList.toggle('no',!!reason&&!own)
      place.disabled=!!reason&&!own
      word.textContent=own?tr('Прибрати'):tr('Поставити тут')
    }
  }
}
