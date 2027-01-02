import {tr} from './i18n.ts'
import {Vector3,type PerspectiveCamera} from 'three'
import {clamp} from './planar.ts'
import type {Atmosphere} from './light.ts'
import type {Player} from './motion.ts'
import type {Controls} from './control.ts'
import {telemetry} from './telemetry.ts'
import {icon} from './controlIcons.ts'
import {develop,filter,isPlain,plain,type Look} from './photoLook.ts'
import {presets,winterPresets,winterNames} from './pauseMenu.ts'
import {winter} from './season.ts'

const field=<T extends HTMLElement=HTMLInputElement>(id:string)=>document.getElementById(id) as T
const direction=new Vector3()
// A tab that outlives an hour of releases can no longer download these files, so the game
// takes them while the page is fresh. They are 24 kB together.
const parts=()=>Promise.all([import('./photoGallery.ts'),import('./photoCard.ts'),import('./photoStore.ts')])
const partsAfter=30_000
const tones:[keyof Look,string][]=[['light',tr('Яскравість')],['contrast',tr('Контраст')],['colour',tr('Насиченість')],['warmth',tr('Теплота')]]
export class Photo {
  private saved?:{hour:number;weather:string;fov:number;clean:boolean}
  private pending=false
  private album?:typeof import('./album.ts')
  private gallery?:InstanceType<typeof import('./photoGallery.ts').PhotoGallery>
  private card?:InstanceType<typeof import('./photoCard.ts').PhotoCard>
  private thumbnail=''
  private revision=0
  private since=0
  private aimed=''
  private camera:PerspectiveCamera
  private sky:Atmosphere
  private ui:Controls
  yaw=0
  pitch=0
  private roll=0
  private look:Look={...plain}
  private canvas?:HTMLCanvasElement
  get active(){return !!this.saved}
  constructor(camera:PerspectiveCamera,ui:Controls,sky:Atmosphere){
    this.camera=camera;this.sky=sky;this.ui=ui
    try{document.body.classList.toggle('photoLearned',localStorage.getItem('zp-photo-learned')==='1')}catch{/* Session only. */}
    this.shortcut()
    window.setTimeout(()=>void parts().catch(()=>{/* The button asks again. */}),partsAfter)
    const panel=document.createElement('section')
    panel.id='photoPanel'
    panel.hidden=true
    panel.setAttribute('aria-label',tr('Фоторежим'))
    panel.innerHTML=`
      <output id="albumCount" title="${tr('Знахідки у фотоальбомі')}" hidden></output><label><output id="degrees"></output><input aria-label="${tr('Кут огляду')}" type="range" id="lens" min="8" max="95"></label>
      <select id="photoTimePreset" aria-label="${tr('Освітлення кадру')}"></select>
      <input type="time" id="lightTime" aria-label="${tr('Час зйомки')}">
      <select id="forecast" aria-label="${tr('Погода')}"></select>
      <button id="tune" aria-expanded="false" aria-controls="photoTune">${tr('Налаштувати')}</button>
      <button id="bare" title="${tr('Сховати панель')} · H" aria-label="${tr('Сховати панель')}">${icon('eye')}</button>
      <button id="shutter">${tr('Зняти фото')}</button>
      <button id="openPhotoGallery">${tr('Мої фото')}</button>
      <button id="closePhoto" aria-label="${tr('Закрити фоторежим')}">${tr('Вийти')}</button>
      <div id="photoTune" hidden><label><span>${tr('Нахил')}</span><input type="range" id="roll" min="-45" max="45" value="0"><output></output></label>${tones.map(([id,name])=>
        '<label><span>'+name+'</span><input type="range" data-look="'+id+'" min="-100" max="100" value="0"><output></output></label>').join('')}<button id="plainLook">${tr('Скинути')}</button></div>`
    field('ui').append(panel)
    const tune=field('photoTune')
    field('tune').onclick=()=>{tune.hidden=!tune.hidden;field('tune').setAttribute('aria-expanded',String(!tune.hidden))}
    field('bare').onclick=()=>this.bare()
    field('roll').oninput=()=>{this.roll=field('roll').valueAsNumber*Math.PI/180;this.show()}
    for(const input of tune.querySelectorAll<HTMLInputElement>('[data-look]'))input.oninput=()=>{
      this.look[input.dataset.look as keyof Look]=input.valueAsNumber;this.show()
    }
    field('plainLook').onclick=()=>this.reset()
    this.show()
    field('forecast').innerHTML=field('weather').innerHTML
    field('photo').onclick=field('closePhoto').onclick=()=>this.toggle()
    field('lens').oninput=()=>{
      camera.fov=field('lens').valueAsNumber
      camera.updateProjectionMatrix()
      field('degrees').textContent=camera.fov+'°'
    }
    field('lightTime').oninput=()=>{
      if(!field('lightTime').value)return
      field<HTMLSelectElement>('photoTimePreset').value=''
      sky.hour=field('lightTime').valueAsNumber/3600000;sky.set()
    }
    field<HTMLSelectElement>('photoTimePreset').onchange=()=>{
      const preset=field<HTMLSelectElement>('photoTimePreset').value
      if(!preset)return
      const [hour,weather]=preset.split('/')
      sky.hour=Number(hour)
      if(weather){sky.weather=weather;field('forecast').value=weather}
      sky.set()
      field('lightTime').valueAsNumber=Math.round(sky.hour*60)%1440*60000
    }
    field('forecast').onchange=()=>{
      field<HTMLSelectElement>('photoTimePreset').value=''
      sky.weather=field('forecast').value;sky.set()
    }
    field('shutter').onclick=()=>{
      this.pending=true
      this.captureBusy(true)
    }
    field('openPhotoGallery').onclick=async()=>{
      // The card hides the toast, so a failure behind it would look like a dead button.
      this.card?.hide()
      let loaded:Awaited<ReturnType<typeof parts>>
      try{loaded=await parts()}
      catch(error){
        telemetry?.fault('photo',error,'gallery_load')
        ui.toast(tr('Гра оновилася або зник зв’язок. Перезавантажте сторінку, щоб відкрити альбом. Ваші фото збережено.'),8000)
        return
      }
      try{
        const [{PhotoGallery}]=loaded
        if(this.active){
          this.ui.release()
          if(!this.gallery){
            this.gallery=new PhotoGallery()
            field('photoGallery').addEventListener('close',()=>void this.countShots())
          }
          await this.gallery.open()
        }
      }catch(error){telemetry?.fault('photo',error);ui.toast(tr('Не вдалося відкрити фотоальбом'))}
    }
  }
  private shortcut(){
    const button=document.createElement('button')
    button.id='photoHud'
    button.setAttribute('aria-label',tr('Фоторежим'))
    button.title=tr('Фоторежим')
    button.innerHTML=icon('camera')+'<kbd>P</kbd><span hidden>'+tr('Зробити фото')+'</span>'
    button.onclick=()=>this.toggle()
    field('requestHud').before(button)
    if(!this.ui.touch||document.body.classList.contains('photoLearned'))return

    // Give the street name three seconds first. Only count time the hint is readable.
    const label=button.querySelector('span')!
    let remaining=8000,quiet=0
    const timer=window.setInterval(()=>{
      const learned=document.body.classList.contains('photoLearned')
      const busy=document.hidden||this.ui.paused||this.ui.overlook.active||
        document.querySelector('#loading,body.learning,body.gaming,body.moving,dialog[open],#chooser:not([hidden]),#toast:not([hidden]),#goal:not([hidden]),#fireworkHint:not([hidden]),#fireworkStatus:not([hidden]),#rally:not([hidden])')
      if(!label.hidden&&!busy)remaining-=250
      quiet=busy?0:quiet+250
      const done=learned||remaining<=0
      const hide=done||quiet<3000
      if(remaining===250&&!hide)label.classList.add('fading')
      if(label.hidden!==hide)label.hidden=hide
      if(done)window.clearInterval(timer)
    },250)
  }
  // The panel steps aside to judge the frame. H, a tap or leaving brings it back.
  bare(on=!field('photoPanel').classList.contains('bare')){
    field('photoPanel').classList.toggle('bare',on)
    document.body.classList.toggle('bareShot',on)
    if(on)(document.activeElement as HTMLElement|null)?.blur()
  }
  get hidden(){return this.active&&field('photoPanel').classList.contains('bare')}
  private reset(){
    this.look={...plain};this.roll=0
    for(const input of field('photoTune').querySelectorAll('input'))input.value='0'
    this.show()
  }
  private show(){
    for(const input of field('photoTune').querySelectorAll('input'))
      (input.nextElementSibling as HTMLOutputElement).value=(input.valueAsNumber>0?'+':'')+input.value+(input.id==='roll'?'°':'')
    if(this.canvas)this.canvas.style.filter=this.active?filter(this.look):''
  }
  restoreView(view:import('./photoView.ts').PhotoView){
    this.toggle()
    if(!this.active)return
    this.camera.position.set(view.x,view.y,view.z)
    this.yaw=view.yaw;this.pitch=view.pitch;this.roll=view.roll
    this.look={...view.look}
    field('roll').valueAsNumber=view.roll*180/Math.PI
    for(const input of field('photoTune').querySelectorAll<HTMLInputElement>('[data-look]'))
      input.valueAsNumber=this.look[input.dataset.look as keyof Look]
    this.show()
  }
  toggle(){
    const {ui,sky,camera,saved}=this
    ui.release()
    if(document.pointerLockElement)document.exitPointerLock()
    if(saved){
      this.gallery?.close();this.card?.hide()
      this.revision++
      URL.revokeObjectURL(this.thumbnail)
      this.thumbnail=''
      sky.hour=saved.hour;sky.weather=saved.weather;sky.set()
      camera.fov=saved.fov;camera.updateProjectionMatrix()
      this.saved=undefined
      if(this.pending){
        this.pending=false
        this.captureBusy(false)
      }
      this.bare(false);this.reset()
      this.camera.rotation.z=0
      document.body.classList.toggle('clean',saved.clean)
    }else{
      if(ui.paused)return
      telemetry?.used('photo','open')
      if(!document.body.classList.contains('photoLearned')){
        document.body.classList.add('photoLearned')
        try{localStorage.setItem('zp-photo-learned','1')}catch{/* Session only. */}
      }
      const previous=sky.beforeHoliday??sky
      this.saved={hour:previous.hour,weather:previous.weather,fov:camera.fov,clean:document.body.classList.contains('clean')}
      document.body.classList.remove('clean')
      camera.getWorldDirection(direction)
      this.yaw=Math.atan2(direction.x,-direction.z);this.pitch=Math.asin(clamp(direction.y,-1,1))
      field('lens').valueAsNumber=camera.fov
      field('degrees').textContent=Math.round(camera.fov)+'°'
      const times=winter?winterPresets:presets
      field<HTMLSelectElement>('photoTimePreset').replaceChildren(
        new Option(tr('Час доби'),''),
        ...times.map(([name,hour])=>new Option(name,String(hour))),
        new Option(tr('Туманний ранок'),winter?'8/Mist':'6.5/Mist'),
        new Option(winter?tr('Сніжні сутінки'):tr('Дощові сутінки'),winter?'15.75/Rain':'20/Rain'),
        new Option(tr('Ясна ніч'),'23/Clear'))
      const weather=field<HTMLSelectElement>('forecast')
      for(const option of weather.options){
        const label=field<HTMLSelectElement>('weather').options[option.index].text
        option.text=(winter?winterNames[option.value]?.[1]:undefined)??label
      }
      field('forecast').value=sky.weather
      field('lightTime').valueAsNumber=Math.round(sky.hour*60)%1440*60000
      if(!ui.touch)ui.toast(tr('WASD · Потягніть для огляду · Q / E — висота · H — без панелі · P — вийти'))
    }
    if(this.active){
      this.since=0;this.aimed=''
      void this.countShots()
      if(this.album)this.count()
      else import('./album.ts').then(m=>{this.album=m;this.count()},()=>{/* Offline before the first visit: the camera works without the album. */})
    }
    this.canvas??=document.querySelector<HTMLCanvasElement>('#game')??undefined
    ui.paused=this.active
    field('photoPanel').hidden=!this.active
    document.body.classList.toggle('photograph',this.active)
    ui.mode()
  }
  private async countShots(){
    if(!this.active)return
    const revision=++this.revision
    const button=field('openPhotoGallery')
    try{
      const store=await import('./photoStore.ts')
      const [shots,latest]=await Promise.all([store.countPhotos(),store.latestPhoto()])
      if(revision!==this.revision)return
      URL.revokeObjectURL(this.thumbnail)
      button.textContent=tr('Мої фото')+(shots?' · '+shots:'')
      if(latest){
        const img=new Image()
        img.alt=''
        img.src=this.thumbnail=URL.createObjectURL(latest.blob)
        button.prepend(img)
      }
    }catch{/* The album still opens if storage becomes available again. */}
  }
  private count(){
    const {album,found}=this.album!
    field('albumCount').hidden=false
    field('albumCount').textContent='★ '+found().length+'/'+album.length
  }
  // Something from the album counts after half a second in the picture.
  private seek(dt:number,p:Player){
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
    camera.rotation.set(this.pitch,-this.yaw,-this.roll,'YXZ')
    this.seek(dt,p)
  }
  private captureBusy(busy:boolean){
    field<HTMLButtonElement>('shutter').disabled=busy
    field<HTMLButtonElement>('openPhotoGallery').disabled=busy
  }
  // Copy immediately after the final optics pass. Waiting until the next
  // browser event would read an already discarded WebGL drawing buffer.
  finish(canvas:HTMLCanvasElement){
    if(!this.pending||this.sky.turning)return
    this.pending=false
    if(this.roll)telemetry?.used('photo','roll')
    if(!isPlain(this.look)){
      telemetry?.used('photo','look')
      canvas=developed(canvas,this.look)??canvas
    }
    const id=crypto.getRandomValues(new Uint32Array(4)).join('-'),date=Date.now(),time=field('lightTime').value
    const weather=this.sky.weather
    const {x,y,z}=this.camera.position
    const view={x,y,z,yaw:this.yaw,pitch:this.pitch,roll:this.roll,fov:this.camera.fov,
      hour:this.sky.hour,weather,look:{...this.look}}
    canvas.toBlob(async blob=>{
      try{
        if(!blob)throw new Error('Photo capture returned no pixels')
        const [,{PhotoCard},{savePhoto}]=await parts()
        await savePhoto({id,date,time,weather,winter,blob,view})
        telemetry?.used('photo','saved')
        void this.countShots()
        // Photo mode may have closed while the picture was being saved.
        if(this.active){
          this.card??=new PhotoCard(this.ui.touch,()=>field('openPhotoGallery').click())
          this.card.show(blob,date)
        }else this.ui.toast(tr('Фото збережено в альбомі'))
      }catch(error){
        telemetry?.fault('photo',error)
        this.ui.toast(tr('Не вдалося зберегти кадр'))
        if(blob){
          const link=document.createElement('a')
          const url=URL.createObjectURL(blob)
          link.href=url;link.download='Zaporizhzhia-'+date+'.png';link.click()
          window.setTimeout(()=>URL.revokeObjectURL(url),30000)
        }
      }finally{this.captureBusy(false)}
    },'image/png')
  }
}
// A copy with the colours of the screen.
function developed(source:HTMLCanvasElement,look:Look){
  const copy=document.createElement('canvas')
  copy.width=source.width;copy.height=source.height
  const g=copy.getContext('2d')
  if(!g)return
  g.drawImage(source,0,0)
  const picture=g.getImageData(0,0,copy.width,copy.height)
  develop(picture.data,look)
  g.putImageData(picture,0,0)
  return copy
}
