import {device} from './deviceProfile.ts'
import * as T from 'three'
import {radioPane,printed,type Face} from './cabinDials.ts'
import type {Live} from './cabinCars.ts'
import {playing} from './radioNow.ts'

// What works on a dashboard besides the needles: the clock keeps the time of
// the game, the radio names its station, two warning lamps follow the
// handbrake and the headlamps.
const two=(n:number)=>String(Math.floor(n)).padStart(2,'0')
/** What the radio shows: the station that plays, or the time once it is off. */
export const radioText=(station:string,hour:number)=>station||two(hour)+':'+two(hour%1*60+1e-6)
/** Hands of a clock, clockwise from straight up. */
export const clockAngles=(hour:number)=>[hour%12/12*Math.PI*2,hour%1*Math.PI*2] as const

export function dashLive(cards:readonly Live[],face:Face,at:readonly [number,number,number],w:number,h:number,tilt:number,ink:T.Material){
  const group=new T.Object3D(),drop:{dispose():void}[]=[],hands:T.Object3D[][]=[]
  const flat=(own:Live)=>{const o=new T.Object3D();own.at.decompose(o.position,o.quaternion,o.scale);group.add(o);return o}
  let screen:{map:T.CanvasTexture;g:CanvasRenderingContext2D;glow:T.MeshBasicMaterial}|undefined,shown=''
  for(const card of cards){
    const on=flat(card)
    if(card.kind==='clock'){
      hands.push([[card.w*.22,.0030],[card.w*.33,.0020]].map(([l,wide],i)=>{
        const hand=new T.Mesh(new T.BoxGeometry(wide,l*1.15,.0008).translate(0,l*.42,.0012+i*.0009),ink)
        on.add(hand);drop.push(hand.geometry)
        return hand
      }))
      continue
    }
    const [,,rw,rh]=printed.radio,[x,y,pw,ph]=radioPane
    const canvas=document.createElement('canvas')
    canvas.width=512;canvas.height=92
    const map=new T.CanvasTexture(canvas),glow=new T.MeshBasicMaterial({map,fog:false})
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
    const pane=new T.Mesh(new T.PlaneGeometry(pw/rw*card.w,ph/rh*card.h).translate(((x+pw/2)/rw-.5)*card.w,(.5-(y+ph/2)/rh)*card.h,.0008),glow)
    on.add(pane);drop.push(map,glow,pane.geometry)
    screen={map,g:canvas.getContext('2d')!,glow}
  }
  const lamps=(face.lamps??[]).map(([x,y,lw,lh],i)=>{
    const glow=new T.MeshBasicMaterial({color:i?0x3f8dff:0xff3b1e,fog:false})
    const lamp=new T.Mesh(new T.PlaneGeometry(lw/1024*w,lh/384*h).translate((x/1024-.5)*w,(.5-y/384)*h,.0012),glow)
    lamp.position.set(...at);lamp.rotation.x=tilt;lamp.visible=false
    group.add(lamp);drop.push(glow,lamp.geometry)
    return lamp
  })
  return {group,
    frame(hour:number,handbrake:boolean,night:number){
      for(const pair of hands)for(const [i,angle] of clockAngles(hour).entries())pair[i].rotation.z=-angle
      if(lamps.length){lamps[0].visible=handbrake;lamps[1].visible=night>.5}
      if(!screen)return
      screen.glow.color.setScalar(1-.45*night)
      const text=radioText(playing.station,hour)
      if(text===shown)return
      shown=text
      const {g,map}=screen
      g.fillStyle='#07130d';g.fillRect(0,0,512,92)
      g.textAlign='center';g.textBaseline='middle';g.fillStyle='#7dedab'
      g.font='600 58px Arial, "Liberation Sans", sans-serif'
      g.fillText(text,256,49,488)
      map.needsUpdate=true
    },
    dispose(){for(const o of drop)o.dispose()}
  }
}
