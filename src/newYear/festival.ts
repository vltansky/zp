import * as T from 'three'
import {tr} from '../i18n.ts'
import type {Controls} from '../control.ts'
import type {Player} from '../motion.ts'
import type {Deed} from '../pastimes/index.ts'
import {afoot} from '../pastimes/solid.ts'
import {atSleigh,mykolaiAt,sleigh,claimGift,openGift,readGift,giftDay,partyFields,type Gift} from './gifts.ts'
import {sparkler,festiveHat} from './sparkler.ts'
import {parcel} from './photoSpot.ts'
import {Kit} from './kit.ts'

const key='zp-new-year-gift-2027'
const idle={holding:1,gesture:1,power:0,charge:()=>0}
export function festival(ui:Controls,scene:T.Scene,cam:T.PerspectiveCamera,now:()=>number,face:(yaw:number)=>void,compile:(o:T.Object3D)=>Promise<unknown>){
  let gift=readGift(null),spark=0,until=0,hat=false,seen=false
  const load=()=>{try{gift=readGift(localStorage.getItem(key))}catch{/* Private browsing. */}}
  load()
  window.addEventListener('storage',event=>{if(event.key===key)load()})
  const save=(next:Gift)=>{
    gift=next
    try{localStorage.setItem(key,JSON.stringify(gift))}catch{/* Keep this session's parcel. */}
  }
  const item=sparkler(),cap=festiveHat(),kit=new Kit(),heads=new WeakMap<T.Group,T.Object3D|undefined>()
  parcel(kit,0,-.06,0,.135,0xbc172c)
  const box=kit.mesh('Daily gift')
  box.userData.tilt=new T.Euler(.08,.35,0)
  cap.visible=item.wand.visible=box.visible=false
  scene.add(item.wand,box,cap)
  const light=(type:number)=>{
    if(ui.smoke?.lit){ui.toast(tr('Спершу звільніть руку.'));return}
    spark=type;until=performance.now()+60000
    ui.toast(tr('Бенгальський вогонь горітиме хвилину.'))
  }
  const prizes=[tr('Святкова шапка'),tr('Золотий вогонь'),tr('Крижаний вогонь'),tr('Рожевий вогонь')]
  const near=(p:Player,[x,z]:readonly number[])=>Math.hypot(p.x-x,p.z-z)
  const center=atSleigh(0,2)
  const photo=()=>{
    if(ui.photo.active)return
    face(Math.atan2(.6,.8))
    ui.photo.toggle()
    const [x,z]=atSleigh(0,10)
    cam.position.set(x,ui.player.world.ground(...center)+1.52,z)
    ui.photo.yaw=Math.atan2(-.6,-.8)
    ui.photo.pitch=.1
  }
  function chooseSpark(){
    const colours=[1,2,3].filter(n=>n===1||(gift.collection&(1<<n)))
    const next=colours[(colours.indexOf(spark)+1)%colours.length]
    return {label:tr('Запалити бенгальський вогонь')+(colours.length>1?' · '+prizes[next]:''),use:()=>light(next)}
  }
  const lightDeed={label:tr('Запалити бенгальський вогонь'),use:()=>light(1)}
  const hatDeed=()=>gift.collection&1?{label:hat?tr('Зняти шапку'):tr('Надягнути шапку'),use:()=>{hat=!hat}}:undefined
  return {
    restore:item.restore,
    get inHand(){
      if(!afoot(ui.player)||ui.smoke?.lit)return
      if(gift.sealed)return {game:idle,thing:box}
      if(spark)return {game:idle,thing:item.wand}
    },
    fields(){return afoot(ui.player)?partyFields(ui.smoke?.lit?0:spark,hat):undefined},
    deed(p:Player):Deed|undefined{
      if(!afoot(p))return
      if(gift.sealed)return {first:true,label:tr('Розгорнути подарунок'),use:()=>{
        load()
        if(!gift.sealed)return
        save(openGift(gift))
        if(gift.prize===0)hat=true
        else light(gift.prize)
        ui.toast(prizes[gift.prize]+' · '+tr('Колекція')+' '+prizes.filter((_,i)=>gift.collection&(1<<i)).length+'/4',4200)
      }}
      if(near(p,mykolaiAt)<2.55){
        if(gift.day<giftDay(now()))return {first:true,label:tr('Взяти подарунок'),use:()=>{
          load()
          const next=claimGift(gift,now(),Math.random())
          if(next===gift)return
          spark=0;save(next)
        }}
        return {...lightDeed,first:true,alternate:hatDeed()}
      }
      if(near(p,center)<2.05)return {label:tr('Святкове фото'),first:true,use:photo,alternate:lightDeed}
      if(near(p,sleigh)<2.45)return {...chooseSpark(),first:true,alternate:hatDeed()}
      if(spark)return {label:tr('Загасити вогонь'),use:()=>{spark=0}}
    },
    frame(body?:T.Group){
      if(ui.smoke?.lit)spark=0
      if(performance.now()>=until||!afoot(ui.player))spark=0
      if(spark&&ui.photo.active&&body?.visible){
        item.raise(body)
      }else if(ui.photo.active||!spark)item.wand.visible=false
      if(spark&&item.wand.visible)item.frame(spark,cam.position)
      let head:T.Object3D|undefined
      if(hat&&body?.visible){
        if(!heads.has(body))heads.set(body,body.getObjectByName('head'))
        head=heads.get(body)
      }
      cap.visible=!!head
      if(head){head.getWorldPosition(cap.position);cap.rotation.y=body!.rotation.y}
      if(!seen&&near(ui.player,center)<14&&!ui.paused&&!ui.photo.active&&!document.getElementById('loading')){
        seen=true
        void compile(item.wand).catch(error=>console.warn('sparkler material',error))
        ui.toast(tr('Подарунки у Святого Миколая · Вогні біля саней · Фото під написом'),6200)
      }
    }
  }
}
