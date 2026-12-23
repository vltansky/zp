import {Vector3,type PerspectiveCamera} from 'three'
import {clamp,type World} from './geography.ts'

const lens=53
export class Overlook{
  readonly dialog:HTMLDialogElement
  readonly focus=new Vector3()
  readonly view:PerspectiveCamera
  private status:HTMLElement
  private saved?:{fov:number;position:Vector3;rotation:PerspectiveCamera['quaternion']}
  private drag?:{id:number;x:number;y:number;rotate:boolean}
  private heading=0
  private tilt=.55
  private altitude=215

  constructor(private camera:PerspectiveCamera,private world:World,closed:()=>void){
    const dialog=this.dialog=document.createElement('dialog')
    dialog.id='overlook'
    dialog.setAttribute('aria-label','Тривимірна мапа міста')
    dialog.setAttribute('aria-description','Стрілки переміщують мапу, плюс і мінус змінюють масштаб, Q і E повертають камеру.')
    dialog.innerHTML='<p class="overlook-status" role="status" hidden>Завантажуємо квартали…</p><footer><p>Перетягніть мапу · Коліщатко — масштаб · Shift і перетягування — обертання</p><button autofocus>Повернутися до гри <kbd>M</kbd></button></footer>'
    this.status=dialog.querySelector('.overlook-status')!
    this.view=camera.clone()
    document.body.append(dialog)
    dialog.querySelector('button')!.onclick=()=>dialog.close()
    dialog.onclose=()=>{
      if(!this.saved)return
      camera.fov=this.saved.fov
      camera.position.copy(this.saved.position)
      camera.quaternion.copy(this.saved.rotation)
      camera.updateProjectionMatrix()
      this.drag=this.saved=undefined
      closed()
    }
    dialog.oncontextmenu=e=>e.preventDefault()
    dialog.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0&&e.button!==2||e.target!==dialog)return
      dialog.setPointerCapture(e.pointerId)
      this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,rotate:e.button===2}
    }
    dialog.onpointermove=e=>{
      const drag=this.drag
      if(!drag||drag.id!==e.pointerId)return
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
      const units=e.deltaMode===1?16:e.deltaMode===2?dialog.clientHeight:1
      this.zoom(clamp(e.deltaY*units*.0016,-.25,.25))
    },{passive:false})
    dialog.onkeydown=e=>{
      if(e.ctrlKey||e.metaKey||e.altKey)return
      if(e.code==='KeyM'){
        e.preventDefault()
        if(!e.repeat)dialog.close()
        return
      }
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

  enter(x:number,z:number,heading:number){
    const camera=this.camera
    this.saved={fov:camera.fov,position:camera.position.clone(),rotation:camera.quaternion.clone()}
    this.focus.set(x,0,z)
    this.heading=heading
    this.tilt=.55
    this.altitude=215
    this.dialog.showModal()
  }

  prepare(){
    const {focus,view}=this
    focus.y=this.world.height(focus.x,focus.z)
    const behind=this.altitude*Math.tan(this.tilt)
    view.fov=lens;view.aspect=this.camera.aspect
    view.updateProjectionMatrix()
    view.position.set(focus.x-behind*Math.sin(this.heading),focus.y+this.altitude,focus.z+behind*Math.cos(this.heading))
    view.lookAt(focus)
    view.updateMatrixWorld()
  }

  frame(ready:boolean){
    this.status.hidden=ready
    if(!ready)return
    const {camera,view}=this
    camera.position.copy(view.position)
    camera.quaternion.copy(view.quaternion)
    camera.fov=view.fov
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  private pan(dx:number,dy:number){
    const {focus,heading}=this
    const [left,top,right,bottom]=this.world.city.bounds
    const scale=2*this.altitude*Math.tan(lens*Math.PI/360)
    const along=dy/Math.cos(this.tilt)
    const s=Math.sin(heading),c=Math.cos(heading)
    focus.x=clamp(focus.x+(-dx*c+along*s)*scale,left,right)
    focus.z=clamp(focus.z+(-dx*s-along*c)*scale,top,bottom)
  }

  private zoom(delta:number){
    this.altitude=clamp(this.altitude*Math.exp(delta),60,455)
  }
}
