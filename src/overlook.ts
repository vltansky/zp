import {fireworkPlace} from './newYear/fireworkPlace.ts'
import {town} from './towns.ts'
import {tr} from './i18n.ts'
import {CityTour,tourStops} from './cityTour.ts'
import {Quaternion,Vector3,type PerspectiveCamera} from 'three'
import type {World} from './geography.ts'
import {clamp} from './planar.ts'
import {mapNear,mapTilt} from './overlookZoom.ts'
import {mapLens,OverlookGlide} from './overlookGlide.ts'
import {overlookPick} from './overlookPick.ts'
import {OverlookPlaces} from './overlookPlaces.ts'
import {telemetry} from './telemetry.ts'
import {MapPeople,type MapPerson,type MapSpot} from './mapPeople.ts'
import type {Place,Point} from './types.ts'

const dragThreshold=6
// Below this height people are far enough apart to be named one by one.
const closeUp=150
export interface MapTravel {
  landing:(x:number,z:number,place?:Place)=>{x:number;z:number}|undefined
  teleport:(x:number,z:number,street:PerspectiveCamera,place?:Place)=>{x:number;y:number;z:number}|undefined
}
type Pose={fov:number;near:number;position:Vector3;rotation:Quaternion}
type Flight={from:Pose;focus:Vector3;aerial:number;duration:number;elapsed:number;returning:boolean}
const pose=(camera:PerspectiveCamera):Pose=>({fov:camera.fov,near:camera.near,position:camera.position.clone(),rotation:camera.quaternion.clone()})
function restore(camera:PerspectiveCamera,saved:Pose){
  camera.position.copy(saved.position)
  camera.quaternion.copy(saved.rotation)
  camera.near=saved.near
  camera.fov=saved.fov
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}

export class Overlook{
  readonly dialog:HTMLDialogElement
  readonly focus=new Vector3()
  readonly viewFocus=new Vector3()
  readonly view:PerspectiveCamera
  aerial=0
  private status:HTMLElement
  private failureUntil=0
  private places?:OverlookPlaces
  private marker=document.createElement('div')
  // Everyone else online, and the local player, to mark on the map.
  people:()=>readonly MapPerson[]=()=>[]
  self?:()=>MapPerson
  // Where several of them are together, looked up once a second.
  spots?:()=>readonly MapSpot[]
  private busy?:{at:number;spots?:readonly MapSpot[]}
  private marks:MapPeople
  private footer:HTMLElement
  private sized:Point=[0,0]
  private below=0
  private solid:[number,number,number,number][]=[]
  private pointer?:Point
  private pointerChanged=false
  private projected=new Vector3()
  private saved?:Pose
  private flight?:Flight
  private next?:number
  private nextAerial=0
  private target=new Vector3()
  private tour?:CityTour
  private shot?:ReturnType<CityTour['sample']>
  private bar=document.createElement('section')
  private glide:OverlookGlide
  private parked=new Vector3()
  private inverse=new Quaternion()
  private offset=new Vector3()
  private reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
  private drag?:{id:number;x:number;y:number;rotate:boolean;moved:boolean;label:boolean;at:number}
  private fingers=new Map<number,Point>()

  constructor(private camera:PerspectiveCamera,private world:World,private closed:()=>void,private navigation?:MapTravel){
    const dialog=this.dialog=document.createElement('dialog')
    dialog.id='overlook'
    dialog.innerHTML='<p class="overlook-status" role="status" hidden>'+tr('Завантажуємо квартали…')+'</p><footer><p>'+tr('Натисніть на мапу, щоб переміститися · Перетягування — рух · Коліщатко — масштаб · Shift і перетягування — обертання')+'</p><button autofocus>'+tr('Повернутися до гри')+' <kbd>M</kbd></button></footer><div class="overlook-zoom" role="group" aria-label="'+tr('Масштаб')+'"><button aria-label="'+tr('Наблизити')+'">+</button><button aria-label="'+tr('Віддалити')+'">−</button></div>'
    this.status=dialog.querySelector('.overlook-status')!
    this.view=camera.clone()
    this.glide=new OverlookGlide(world.city.bounds)
    document.body.append(dialog)
    dialog.querySelector('button')!.onclick=()=>this.close()
    const [closer,farther]=dialog.querySelectorAll<HTMLButtonElement>('.overlook-zoom button')
    closer.onclick=()=>{if(!this.flight)this.zoom(-.25)}
    farther.onclick=()=>{if(!this.flight)this.zoom(.25)}
    this.bar.className='tourBar'
    this.bar.innerHTML='<div aria-live="polite"><small></small><strong></strong><span></span></div><nav><button>'+tr('Пауза')+'</button><button>'+tr('Далі →')+'</button><button>'+tr('Вийти')+'</button></nav>'
    const [pause,next,exit]=this.bar.querySelectorAll('button')
    pause.onclick=()=>{
      if(!this.tour)return
      this.tour.paused=!this.tour.paused
      this.describeTour()
    }
    next.onclick=()=>this.advanceTour()
    exit.onclick=()=>this.close()
    this.footer=dialog.querySelector('footer')!
    this.marks=new MapPeople(dialog,(x,z,crowd)=>{
      if(this.flight)return
      if(crowd)telemetry?.used('people','turn')
      this.glide.go(x,z)
    },()=>this.footer.querySelector('button'))
    if(navigation){
      const launch=document.createElement('button')
      launch.id='fireworkTravel'
      launch.hidden=!!town
      launch.innerHTML='✴ '+tr('До ялинки · Запустити салют')+' <kbd>F</kbd>'
      launch.onclick=()=>{if(!this.tour)this.travel(fireworkPlace.p,fireworkPlace)}
      dialog.append(launch)
      this.places=new OverlookPlaces(dialog,world,(point,place)=>this.travel(point,place))
      this.marker.className='overlook-spawn'
      this.marker.setAttribute('aria-hidden','true')
      this.marker.hidden=true
      dialog.append(this.marker)
      const track=(e:PointerEvent)=>{
        if(this.tour||!e.isPrimary)return
        this.pointer=[e.clientX,e.clientY]
        this.pointerChanged=true
      }
      dialog.addEventListener('pointerdown',track)
      dialog.addEventListener('pointermove',track)
      dialog.onpointerleave=()=>{this.pointer=undefined;this.marker.hidden=true}
    }
    dialog.oncancel=e=>{e.preventDefault();this.close()}
    dialog.onclose=()=>{if(!dialog.open)this.finish()}
    dialog.oncontextmenu=e=>e.preventDefault()
    // Browsers make text in a modal dialog selectable again. A drag over
    // selected text becomes the browser's own and cancels the pointer.
    dialog.ondragstart=e=>e.preventDefault()
    dialog.onpointerdown=e=>{
      if(this.tour)return
      if(e.pointerType==='touch'){
        // A lost pointerup must not leave a ghost finger behind.
        if(e.isPrimary)this.fingers.clear()
        this.fingers.set(e.pointerId,[e.clientX,e.clientY])
      }
      if(!e.isPrimary){this.drag=undefined;return}
      this.glide.hold()
      // A drag may start on a place label, or before the opening flight
      // lands. A tap during the flight is no trip.
      const label=!!this.places?.at(e.target as Element)||this.marks.has(e.target as Element)
      if(this.flight?.returning||e.button!==0&&e.button!==2||e.target!==dialog&&!label||e.ctrlKey||e.altKey||e.metaKey)return
      if(!label)dialog.setPointerCapture(e.pointerId)
      this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,rotate:e.button===2||e.shiftKey,moved:!!this.flight,label,at:e.timeStamp}
    }
    dialog.onpointermove=e=>{
      const drag=this.drag
      if(this.pinch(e)||this.flight?.returning||!drag||drag.id!==e.pointerId)return
      // The browser swallowed the release: do not follow a hovering mouse.
      if(!e.buttons){this.drag=undefined;return}
      if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<dragThreshold)return
      drag.moved=true
      // The label may slide out of view and hide under the drag.
      if(drag.label&&!dialog.hasPointerCapture(e.pointerId))dialog.setPointerCapture(e.pointerId)
      const dx=(e.clientX-drag.x)/dialog.clientHeight,dy=(e.clientY-drag.y)/dialog.clientHeight
      const seconds=clamp((e.timeStamp-drag.at)/1000,.001,.1)
      drag.x=e.clientX;drag.y=e.clientY;drag.at=e.timeStamp
      if(drag.rotate||e.shiftKey){
        this.glide.turn(-dx*3,dy*1.6,true)
      }else this.glide.drag(dx,dy,seconds)
    }
    dialog.onpointerup=e=>{
      const drag=this.drag
      this.lift(e)
      if(!drag||drag.id!==e.pointerId)return
      this.drag=undefined
      if(drag.moved&&!drag.rotate)this.glide.release((e.timeStamp-drag.at)/1000)
      if(!navigation||this.flight||drag.moved||drag.label||drag.rotate||e.button!==0||e.shiftKey||e.ctrlKey||e.altKey||e.metaKey)return
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>=dragThreshold)return
      const rect=dialog.getBoundingClientRect()
      this.travel(overlookPick(world,camera,(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height))
    }
    dialog.onpointercancel=dialog.onlostpointercapture=e=>{
      // A label handing its pointer over to the map is not a release.
      if(e.type==='lostpointercapture'&&dialog.hasPointerCapture(e.pointerId))return
      this.lift(e)
      if(this.drag?.id===e.pointerId)this.drag=undefined
    }
    dialog.addEventListener('wheel',e=>{
      e.preventDefault()
      if(this.flight||this.tour)return
      if(this.drag)this.drag.moved=true
      const units=e.deltaMode===1?16:e.deltaMode===2?dialog.clientHeight:1
      this.glide.zoom(clamp(e.deltaY*units*.0016,-.25,.25),this.under(e.clientX,e.clientY),false)
    },{passive:false})
    dialog.onkeydown=e=>{
      if(e.ctrlKey||e.metaKey||e.altKey)return
      if(e.code==='KeyM'){
        e.preventDefault()
        if(!e.repeat)this.close()
        return
      }
      if(this.flight||this.tour)return
      if(e.code==='KeyF'&&navigation&&!town){
        e.preventDefault()
        if(!e.repeat)this.travel(fireworkPlace.p,fireworkPlace)
        return
      }
      switch(e.key){
        case 'ArrowLeft':this.glide.pan(.065,0);break
        case 'ArrowRight':this.glide.pan(-.065,0);break
        case 'ArrowUp':this.glide.pan(0,.065);break
        case 'ArrowDown':this.glide.pan(0,-.065);break
        case 'q':case 'Q':this.glide.turn(-.105,0,false);break
        case 'e':case 'E':this.glide.turn(.105,0,false);break
        case '=':case '+':this.zoom(-.16);break
        case '-':this.zoom(.16);break
        default:return
      }
      e.preventDefault()
    }
    // A focused label that leaves the map drops focus to the body, outside the
    // dialog: without this, M and the arrows die until the next click.
    document.addEventListener('keydown',e=>{if(dialog.open&&e.target===document.body)dialog.onkeydown!(e)})
  }

  get active(){return !!this.saved}
  private describeTour(){
    const {index,stops,paused}=this.tour!
    const stop=stops[index]
    this.bar.querySelector('small')!.textContent=tr('Запоріжжя з висоти · ')+(index+1)+' / '+stops.length
    this.bar.querySelector('strong')!.textContent=stop.name
    this.bar.querySelector('span')!.textContent=stop.caption
    const [pause,next]=this.bar.querySelectorAll('button')
    pause.textContent=paused?tr('Продовжити'):tr('Пауза')
    next.textContent=index+1===stops.length?tr('Завершити'):tr('Далі →')
  }
  private advanceTour(){
    if(!this.tour)return
    if(!this.tour.next(this.glide.now)){this.close();return}
    this.shot=undefined
    this.tour.paused=false
    this.describeTour()
  }
  // Only the lift and landing need the street tiles retained during flight.
  get flying(){return !!this.flight}
  get landingCandidate(){return !this.tour&&(!this.flight||!this.flight.returning&&this.next===this.flight.duration)}
  get nearStreet(){return !!this.saved&&this.camera.position.distanceToSquared(this.saved.position)<4}

  private mark(){
    const people=this.people()
    if(!people.length){this.marks.hide();return}
    const {clientWidth:width,clientHeight:height}=this.dialog,{camera,parked}=this,{heading,altitude}=this.glide.now,now=performance.now()
    if(!this.busy||now-this.busy.at>1000)this.busy={at:now,spots:this.spots?.()}
    const s=Math.sin(heading),c=Math.cos(heading)
    if(width!==this.sized[0]||height!==this.sized[1]){
      this.sized=[width,height]
      this.below=height-this.footer.offsetTop+26
      const launch=this.dialog.querySelector('#fireworkTravel')?.getBoundingClientRect()
      this.solid=launch?.width?[[launch.left-6,launch.top-6,launch.right+6,launch.bottom+6]]:[]
    }
    this.marks.frame(people,this.self?.(),[parked.x,parked.z],{
      width,height,turn:heading,part:altitude<closeUp?'close':'high',
      inset:[84,30,140,this.below],solid:this.solid,
      project:p=>{
        const at=this.projected.set(p.x,p.y+.5,p.z).applyMatrix4(camera.matrixWorldInverse)
        if(-at.z<camera.near)return
        at.applyMatrix4(camera.projectionMatrix)
        return [(1+at.x)*width/2,(1-at.y)*height/2]
      },
      toward:p=>{
        const x=p.x-this.focus.x,z=p.z-this.focus.z
        return [x*c+z*s,z*c-x*s]
      }
    },now,this.busy.spots)
  }

  private preview(){
    this.pointerChanged=false
    this.marker.hidden=true
    if(!this.navigation||!this.pointer)return
    const [x,y]=this.pointer
    const element=document.elementFromPoint(x,y)
    if(!element)return
    const hint=this.places?.at(element)
    if(!hint&&element!==this.dialog)return
    const {width,height,left,top}=this.dialog.getBoundingClientRect()
    const point=hint?.place?.p??hint?.point??this.under(x,y)
    const spot=point&&this.navigation.landing(...point,hint?.place)
    let px=x-left,py=y-top
    if(spot){
      const ground=this.world.ground(spot.x,spot.z)
      const projected=this.projected.set(spot.x,ground,spot.z).project(this.camera)
      px=(1+projected.x)*width/2
      py=(1-projected.y)*height/2
    }
    this.marker.toggleAttribute('data-blocked',!spot)
    this.marker.style.transform=`translate(${px}px,${py}px)`
    this.marker.hidden=false
  }

  private travel(point?:Point,place?:Place){
    if(!this.saved||this.flight||!this.navigation)return
    const street=this.camera.clone()
    restore(street,this.saved)
    const destination=point&&this.navigation.teleport(...point,street,place)
    if(!destination){
      this.failureUntil=performance.now()+3000
      this.showStatus(true)
      return
    }
    this.saved=pose(street)
    this.parked.copy(destination)
    this.close()
  }

  enter(x:number,z:number,heading:number,touring=false){
    const camera=this.camera
    this.saved=pose(camera)
    this.parked.set(x,this.world.height(x,z),z)
    this.focus.copy(this.parked);this.target.copy(this.parked)
    const direction=camera.getWorldDirection(this.viewFocus)
    this.glide.reset(x,z,Math.hypot(direction.x,direction.z)>.001?Math.atan2(direction.x,-direction.z):heading)
    this.fingers.clear()
    this.aerial=0
    this.next=undefined
    this.flight={from:this.saved,focus:this.parked.clone(),aerial:0,duration:1.35,elapsed:0,returning:false}
    this.dialog.setAttribute('aria-busy','true')
    this.marker.hidden=true
    this.pointer=undefined
    this.places?.hide()
    this.marks.hide()
    this.failureUntil=0
    this.status.hidden=true
    const stops=touring?tourStops(this.world.city.places):[]
    this.dialog.setAttribute('aria-label',stops.length?tr('Автопроліт містом'):tr('Тривимірна мапа міста'))
    this.dialog.setAttribute('aria-description',stops.length?tr('Камера автоматично показує місто. Після огляду ви повернетеся до гри.'):tr('Стрілки переміщують мапу, плюс і мінус змінюють масштаб, Q і E повертають камеру. Виберіть місце, щоб перейти до нього.'))
    if(stops.length){
      this.tour=new CityTour(stops,[x,z],this.glide.now.heading)
      this.dialog.append(this.bar)
      this.describeTour()
    }
    this.dialog.showModal()
    if(this.tour)this.bar.querySelector('button')!.focus()
  }

  close(){
    const saved=this.saved
    if(!saved||this.flight?.returning)return
    this.marker.hidden=true
    this.pointer=undefined
    this.places?.hide()
    this.marks.hide()
    this.failureUntil=0
    if(!this.aerial||this.reduceMotion.matches){this.finish();return}
    if(this.drag&&this.dialog.hasPointerCapture(this.drag.id))this.dialog.releasePointerCapture(this.drag.id)
    this.drag=undefined
    this.next=undefined
    const distance=this.camera.position.distanceTo(saved.position)
    this.flight={from:pose(this.camera),focus:this.focus.clone(),aerial:this.aerial,
      duration:clamp(Math.sqrt(distance/235)*1.35,.35,2.15),elapsed:0,returning:true}
    this.dialog.setAttribute('aria-busy','true')
  }

  /** Leave the overview at once: the player chose the match on another route to the arena. */
  leave(){this.finish()}

  private finish(){
    const saved=this.saved
    if(!saved)return
    restore(this.camera,saved)
    this.bar.remove()
    this.tour=this.shot=undefined
    this.saved=this.flight=this.drag=undefined
    if(this.dialog.open)this.dialog.close()
    this.closed()
  }

  prepare(dt:number){
    const {view,viewFocus,target,flight}=this
    if(flight?.returning){
      const saved=this.saved!
      view.position.copy(saved.position)
      view.quaternion.copy(saved.rotation)
      view.fov=saved.fov
      viewFocus.copy(this.parked)
    }else{
      if(this.tour&&!flight)this.shot=this.tour.sample(dt,this.reduceMotion.matches)
      else this.glide.step(dt,this.reduceMotion.matches)
      const {x,z,heading,tilt,altitude}=this.shot??this.glide.now
      target.set(x,this.world.height(x,z),z)
      const behind=altitude*Math.tan(mapTilt(tilt,altitude))
      view.position.set(x-behind*Math.sin(heading),target.y+altitude,z+behind*Math.cos(heading))
      view.lookAt(target)
      view.fov=mapLens
      viewFocus.copy(target)
    }
    this.nextAerial=1
    if(flight){
      if(this.reduceMotion.matches)this.next=flight.duration
      else this.next??=Math.min(flight.duration,flight.elapsed+dt)
      const t=this.next/flight.duration,ease=t*t*(3-2*t),{from}=flight
      if(t<1){
        // Interpolate the boom in camera space so the player stays in frame
        // as we tilt down. On return, move the focus home before descending.
        const turn=flight.returning?ease**3:1-(1-ease)**3
        const zoom=flight.returning?1-(1-ease)**2:ease**2
        const height=(from.position.y-flight.focus.y)*(1-zoom)+(view.position.y-viewFocus.y)*zoom
        this.offset.subVectors(from.position,flight.focus).applyQuaternion(this.inverse.copy(from.rotation).invert())
        view.position.sub(viewFocus).applyQuaternion(this.inverse.copy(view.quaternion).invert())
        view.quaternion.slerp(from.rotation,1-turn)
        viewFocus.lerpVectors(flight.focus,viewFocus,1-(1-ease)**4)
        view.position.lerp(this.offset,1-zoom).applyQuaternion(view.quaternion).add(viewFocus)
        // Looking up on foot must still lift the camera above ground.
        view.position.y=viewFocus.y+height
        view.fov=from.fov+(view.fov-from.fov)*ease
      }
      this.nextAerial=flight.aerial+((flight.returning?0:1)-flight.aerial)*ease
    }
    view.near=mapNear(view.position.y-viewFocus.y,this.saved!.near)
    view.aspect=this.camera.aspect
    view.updateProjectionMatrix()
    view.updateMatrixWorld()
  }

  private showStatus(ready:boolean){
    const failed=this.failureUntil>performance.now()
    this.status.hidden=ready&&!failed
    const text=failed?tr('Тут немає вільного місця. Виберіть іншу точку.'):tr('Завантажуємо квартали…')
    if(this.status.textContent!==text)this.status.textContent=text
  }

  frame(ready:boolean){
    this.showStatus(ready)
    if(!ready){this.dialog.setAttribute('aria-busy','true');return}
    const {camera,view,flight}=this
    camera.position.copy(view.position)
    camera.quaternion.copy(view.quaternion)
    camera.near=view.near
    camera.fov=view.fov
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    this.focus.copy(this.viewFocus)
    this.aerial=this.nextAerial
    if(flight){
      flight.elapsed=this.next!
      this.next=undefined
      if(!flight.returning&&flight.elapsed===flight.duration)this.flight=undefined
    }
    if(!this.flight){
      this.dialog.setAttribute('aria-busy','false')
      if(this.tour){
        if(this.shot)Object.assign(this.glide.now,this.shot)
        return
      }
      this.mark()
      const moved=this.places?.frame(camera,this.focus,this.marks.taken)
      // Finding a landing spot walks the ground under the ray. Wait for the
      // map to stop instead of repeating it on every frame of a drag.
      if(moved){this.marker.hidden=true;this.pointerChanged=true}
      else if(this.pointerChanged)this.preview()
    }
  }

  drawn(){
    const flight=this.flight
    if(!flight&&this.tour&&this.shot&&this.tour.commit(this.reduceMotion.matches))this.advanceTour()
    if(flight?.returning&&flight.elapsed===flight.duration)this.finish()
  }

  // The finger that stays after a pinch goes on dragging the map.
  private lift(e:PointerEvent){
    if(!this.fingers.delete(e.pointerId)||this.fingers.size!==1||this.flight?.returning)return
    const [[id,[x,y]]]=this.fingers
    this.drag={id,x,y,rotate:false,moved:true,label:false,at:e.timeStamp}
  }

  // Two fingers move, scale and turn the map together.
  private pinch(e:PointerEvent){
    const old=this.fingers.get(e.pointerId)
    if(!old)return false
    if(this.fingers.size!==2){this.fingers.set(e.pointerId,[e.clientX,e.clientY]);return false}
    if(this.flight)return true
    const other=[...this.fingers].find(([id])=>id!==e.pointerId)![1]
    const span=(a:Point)=>[a[0]-other[0],a[1]-other[1]] as const
    const [ax,ay]=span(old),[bx,by]=span([e.clientX,e.clientY])
    const height=this.dialog.clientHeight
    this.fingers.set(e.pointerId,[e.clientX,e.clientY])
    this.glide.drag((e.clientX-old[0])/2/height,(e.clientY-old[1])/2/height,1)
    this.glide.zoom(Math.log(Math.max(20,Math.hypot(ax,ay))/Math.max(20,Math.hypot(bx,by))),
      this.under((e.clientX+other[0])/2,(e.clientY+other[1])/2),true)
    this.glide.turn(Math.atan2(ax*by-ay*bx,ax*bx+ay*by)*-1,0,true)
    return true
  }

  private under(x:number,y:number){
    const {width,height,left,top}=this.dialog.getBoundingClientRect()
    return overlookPick(this.world,this.camera,(x-left)/width,(y-top)/height)
  }

  private zoom(delta:number){this.glide.zoom(delta,undefined,false)}
}
