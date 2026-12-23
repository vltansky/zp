import {Quaternion,Vector3,type PerspectiveCamera} from 'three'
import {clamp,type World} from './geography.ts'

const lens=53
type Pose={fov:number;position:Vector3;rotation:Quaternion}
type Flight={from:Pose;focus:Vector3;aerial:number;duration:number;elapsed:number;returning:boolean}
const pose=(camera:PerspectiveCamera):Pose=>({fov:camera.fov,position:camera.position.clone(),rotation:camera.quaternion.clone()})

export class Overlook{
  readonly dialog:HTMLDialogElement
  readonly focus=new Vector3()
  readonly viewFocus=new Vector3()
  readonly view:PerspectiveCamera
  aerial=0
  private status:HTMLElement
  private saved?:Pose
  private flight?:Flight
  private next?:number
  private nextAerial=0
  private target=new Vector3()
  private parked=new Vector3()
  private inverse=new Quaternion()
  private offset=new Vector3()
  private reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
  private drag?:{id:number;x:number;y:number;rotate:boolean}
  private heading=0
  private tilt=.55
  private altitude=215

  constructor(private camera:PerspectiveCamera,private world:World,private closed:()=>void){
    const dialog=this.dialog=document.createElement('dialog')
    dialog.id='overlook'
    dialog.setAttribute('aria-label','Тривимірна мапа міста')
    dialog.setAttribute('aria-description','Стрілки переміщують мапу, плюс і мінус змінюють масштаб, Q і E повертають камеру.')
    dialog.innerHTML='<p class="overlook-status" role="status" hidden>Завантажуємо квартали…</p><footer><p>Перетягніть мапу · Коліщатко — масштаб · Shift і перетягування — обертання</p><button autofocus>Повернутися до гри <kbd>M</kbd></button></footer>'
    this.status=dialog.querySelector('.overlook-status')!
    this.view=camera.clone()
    document.body.append(dialog)
    dialog.querySelector('button')!.onclick=()=>this.close()
    dialog.oncancel=e=>{e.preventDefault();this.close()}
    dialog.onclose=()=>{if(!dialog.open)this.finish()}
    dialog.oncontextmenu=e=>e.preventDefault()
    dialog.onpointerdown=e=>{
      if(this.flight||!e.isPrimary||e.button!==0&&e.button!==2||e.target!==dialog)return
      dialog.setPointerCapture(e.pointerId)
      this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,rotate:e.button===2}
    }
    dialog.onpointermove=e=>{
      const drag=this.drag
      if(this.flight||!drag||drag.id!==e.pointerId)return
      const dx=(e.clientX-drag.x)/dialog.clientHeight,dy=(e.clientY-drag.y)/dialog.clientHeight
      drag.x=e.clientX;drag.y=e.clientY
      if(drag.rotate||e.shiftKey){
        this.heading-=dx*3
        this.tilt=clamp(this.tilt+dy*1.6,.25,.70)
      }else this.pan(dx,dy)
    }
    dialog.onlostpointercapture=()=>{this.drag=undefined}
    dialog.addEventListener('wheel',e=>{
      e.preventDefault()
      if(this.flight)return
      const units=e.deltaMode===1?16:e.deltaMode===2?dialog.clientHeight:1
      this.zoom(clamp(e.deltaY*units*.0016,-.25,.25))
    },{passive:false})
    dialog.onkeydown=e=>{
      if(e.ctrlKey||e.metaKey||e.altKey)return
      if(e.code==='KeyM'){
        e.preventDefault()
        if(!e.repeat)this.close()
        return
      }
      if(this.flight)return
      switch(e.key){
        case 'ArrowLeft':this.pan(.065,0);break
        case 'ArrowRight':this.pan(-.065,0);break
        case 'ArrowUp':this.pan(0,.065);break
        case 'ArrowDown':this.pan(0,-.065);break
        case 'q':case 'Q':this.heading-=.105;break
        case 'e':case 'E':this.heading+=.105;break
        case '=':case '+':this.zoom(-.16);break
        case '-':this.zoom(.16);break
        default:return
      }
      e.preventDefault()
    }
  }

  get active(){return !!this.saved}
  get flying(){return !!this.flight}
  get nearStreet(){return !!this.saved&&this.camera.position.distanceToSquared(this.saved.position)<4}

  enter(x:number,z:number,heading:number){
    const camera=this.camera
    this.saved=pose(camera)
    this.parked.set(x,this.world.height(x,z),z)
    this.focus.copy(this.parked);this.target.copy(this.parked)
    const direction=camera.getWorldDirection(this.viewFocus)
    this.heading=Math.hypot(direction.x,direction.z)>.001?Math.atan2(direction.x,-direction.z):heading
    this.tilt=.55
    this.altitude=215
    this.aerial=0
    this.next=undefined
    this.flight={from:this.saved,focus:this.parked.clone(),aerial:0,duration:1.35,elapsed:0,returning:false}
    this.dialog.setAttribute('aria-busy','true')
    this.status.hidden=true
    this.dialog.showModal()
  }

  close(){
    const saved=this.saved
    if(!saved||this.flight?.returning)return
    if(!this.aerial||this.reduceMotion.matches){this.finish();return}
    if(this.drag&&this.dialog.hasPointerCapture(this.drag.id))this.dialog.releasePointerCapture(this.drag.id)
    this.drag=undefined
    this.next=undefined
    const distance=this.camera.position.distanceTo(saved.position)
    this.flight={from:pose(this.camera),focus:this.focus.clone(),aerial:this.aerial,
      duration:clamp(Math.sqrt(distance/235)*1.35,.35,2.15),elapsed:0,returning:true}
    this.dialog.setAttribute('aria-busy','true')
  }

  private finish(){
    const saved=this.saved
    if(!saved)return
    this.camera.position.copy(saved.position)
    this.camera.quaternion.copy(saved.rotation)
    this.camera.fov=saved.fov
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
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
      target.y=this.world.height(target.x,target.z)
      const behind=this.altitude*Math.tan(this.tilt)
      view.position.set(target.x-behind*Math.sin(this.heading),target.y+this.altitude,target.z+behind*Math.cos(this.heading))
      view.lookAt(target)
      view.fov=lens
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
    view.aspect=this.camera.aspect
    view.updateProjectionMatrix()
    view.updateMatrixWorld()
  }

  frame(ready:boolean){
    this.status.hidden=ready
    if(!ready){this.dialog.setAttribute('aria-busy','true');return}
    const {camera,view,flight}=this
    camera.position.copy(view.position)
    camera.quaternion.copy(view.quaternion)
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
    if(!this.flight)this.dialog.setAttribute('aria-busy','false')
  }

  drawn(){
    const flight=this.flight
    if(flight?.returning&&flight.elapsed===flight.duration)this.finish()
  }

  private pan(dx:number,dy:number){
    const {target,heading}=this
    const [left,top,right,bottom]=this.world.city.bounds
    const scale=2*this.altitude*Math.tan(lens*Math.PI/360)
    const along=dy/Math.cos(this.tilt)
    const s=Math.sin(heading),c=Math.cos(heading)
    target.x=clamp(target.x+(-dx*c+along*s)*scale,left,right)
    target.z=clamp(target.z+(-dx*s-along*c)*scale,top,bottom)
  }

  private zoom(delta:number){
    this.altitude=clamp(this.altitude*Math.exp(delta),60,455)
  }
}
