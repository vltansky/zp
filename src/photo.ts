import {tr} from './i18n.ts'
import {Vector3,type PerspectiveCamera} from 'three'
import {clamp} from './geography.ts'
import type {Atmosphere} from './light.ts'
import type {Player} from './motion.ts'
import type {Controls} from './control.ts'
import {telemetry} from './telemetry.ts'

const field=(id:string)=>document.getElementById(id) as HTMLInputElement
const direction=new Vector3()
export class Photo {
  private saved?:{hour:number;weather:string;fov:number;clean:boolean}
  private pending=false
  private album?:typeof import('./album.ts')
  private since=0
  private aimed=''
  private camera:PerspectiveCamera
  private sky:Atmosphere
  private ui:Controls
  yaw=0
  pitch=0
  get active(){return !!this.saved}
  constructor(camera:PerspectiveCamera,ui:Controls,sky:Atmosphere){
    this.camera=camera;this.sky=sky;this.ui=ui
    const panel=document.createElement('section')
    panel.id='photoPanel'
    panel.hidden=true
    panel.setAttribute('aria-label',tr('Фоторежим'))
    panel.innerHTML=`
      <output id="albumCount" title="${tr('Знахідки у фотоальбомі')}" hidden></output><label><output id="degrees"></output><input aria-label="${tr('Кут огляду')}" type="range" id="lens" min="8" max="95"></label>
      <input type="time" id="lightTime" aria-label="${tr('Час зйомки')}">
      <select id="forecast" aria-label="${tr('Погода')}"></select>
      <button id="shutter">${tr('Зберегти PNG')}</button>
      <button id="closePhoto" aria-label="${tr('Закрити фоторежим')}">${tr('Вийти')}</button>`
    field('ui').append(panel)
    field('forecast').innerHTML=field('weather').innerHTML
    field('photo').onclick=field('closePhoto').onclick=()=>this.toggle()
    field('lens').oninput=()=>{
      camera.fov=field('lens').valueAsNumber
      camera.updateProjectionMatrix()
      field('degrees').textContent=camera.fov+'°'
    }
    field('lightTime').oninput=()=>{
      if(!field('lightTime').value)return
      sky.hour=field('lightTime').valueAsNumber/3600000;sky.set()
    }
    field('forecast').onchange=()=>{sky.weather=field('forecast').value;sky.set()}
    field('shutter').onclick=()=>{this.pending=true}
  }
  toggle(){
    const {ui,sky,camera,saved}=this
    ui.release()
    if(document.pointerLockElement)document.exitPointerLock()
    if(saved){
      sky.hour=saved.hour;sky.weather=saved.weather;sky.set()
      camera.fov=saved.fov;camera.updateProjectionMatrix()
      this.saved=undefined
      this.pending=false
      document.body.classList.toggle('clean',saved.clean)
    }else{
      if(ui.paused)return
      telemetry?.used('photo','open')
      this.saved={hour:sky.hour,weather:sky.weather,fov:camera.fov,clean:document.body.classList.contains('clean')}
      document.body.classList.remove('clean')
      camera.getWorldDirection(direction)
      this.yaw=Math.atan2(direction.x,-direction.z);this.pitch=Math.asin(clamp(direction.y,-1,1))
      field('lens').valueAsNumber=camera.fov
      field('degrees').textContent=Math.round(camera.fov)+'°'
      field('forecast').value=sky.weather
      field('lightTime').valueAsNumber=Math.round(sky.hour*60)%1440*60000
      if(!ui.touch)ui.toast(tr('WASD · Потягніть для огляду · Q / E — висота · P — вийти'))
    }
    if(this.active){
      this.since=0;this.aimed=''
      if(this.album)this.count()
      else import('./album.ts').then(m=>{this.album=m;this.count()},()=>{/* Offline before the first visit: the camera works without the album. */})
    }
    ui.paused=this.active
    field('photoPanel').hidden=!this.active
    document.body.classList.toggle('photograph',this.active)
    ui.mode()
  }
  private count(){
    const {album,found}=this.album!
    field('albumCount').hidden=false
    field('albumCount').textContent='★ '+found().length+'/'+album.length
  }
  // Something from the album counts after half a second in the picture.
  private look(dt:number,p:Player){
    this.since+=dt
    if(!this.album||this.since<.25)return
    this.since=0
    const {framed,found,keep,album}=this.album,{position:c,fov}=this.camera,had=found()
    if(had.length===album.length)return
    const seen=framed(p.world,{x:c.x,y:c.y,z:c.z,yaw:this.yaw,fov},id=>had.includes(id))
    if(seen&&seen.id===this.aimed){
      telemetry?.used('album',seen.id)
      this.ui.toast(tr('У фотоальбомі: ')+seen.title+' · '+keep(seen.id)+tr(' з ')+album.length)
      this.aimed='';this.count()
    }else this.aimed=seen?.id??''
  }
  // On foot the lens starts in the player's own head. The body shows again
  // once the lens has moved away.
  inside(p:Player){
    const {x,y,z}=this.camera.position
    return Math.hypot(x-p.x,y-p.y-1.6,z-p.z)<.8
  }
  turn(dx:number,dy:number){
    this.yaw+=dx;this.pitch=clamp(this.pitch+dy,-1.54,1.54)
  }
  frame(p:Player,dt:number,f:number,s:number,fast:boolean){
    const {camera,ui}=this
    const key=(code:string)=>Number(ui.keys.has(code))
    this.turn((key('ArrowRight')-key('ArrowLeft'))*dt*1.5,(key('ArrowUp')-key('ArrowDown'))*dt)
    const a=Math.sin(this.yaw),b=Math.cos(this.yaw),pos=camera.position
    const step=(fast?16:5)*dt
    const x=pos.x+(f*a+s*b)*step-p.x,z=pos.z+(s*a-f*b)*step-p.z
    // Keep player collisions and the frozen local traffic within the
    // resident neighbourhood while the lens moves independently.
    const scale=Math.max(1,Math.hypot(x,z)/100)
    pos.x=p.x+x/scale;pos.z=p.z+z/scale
    const up=Number(ui.keys.has('Space')||ui.keys.has('KeyE'))-key('KeyQ')
    const ground=p.world.ground(pos.x,pos.z,pos.y)
    pos.y=clamp(pos.y+up*step,ground+.22,ground+85)
    camera.rotation.set(this.pitch,-this.yaw,0,'YXZ')
    this.look(dt,p)
  }
  // Copy immediately after the final optics pass. Waiting until the next
  // browser event would read an already discarded WebGL drawing buffer.
  finish(canvas:HTMLCanvasElement){
    if(!this.pending)return
    this.pending=false
    canvas.toBlob(blob=>{
      if(!blob){telemetry?.fault('photo');this.ui.toast(tr('Не вдалося зберегти кадр'));return}
      const link=document.createElement('a')
      link.href=URL.createObjectURL(blob)
      link.download='Zaporizhzhia-'+Date.now()+'.png'
      link.click()
      telemetry?.used('photo','saved')
      // Give the browser time to claim the blob before releasing it.
      window.setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    },'image/png')
  }
}
