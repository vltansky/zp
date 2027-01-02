import {fireworkPlace} from './newYear/fireworkPlace.ts'
import {placeName,tr} from './i18n.ts'
import {town} from './towns.ts'
import {Matrix4,Vector3,type PerspectiveCamera} from 'three'
import {atlasPois} from './atlasPois.ts'
import type {World} from './geography.ts'
import type {Place,Point} from './types.ts'

type Kind='place'|ReturnType<typeof atlasPois>[number]['kind']
type Box=[left:number,top:number,right:number,bottom:number]
interface Hint {
  id:string
  kind:Kind
  label:string
  point:Point
  position:Vector3
  place?:Place
  button?:HTMLButtonElement
  textWidth?:number
}
const closer:Record<Kind,number>={place:0,landmark:2,market:2,civic:2.15,stop:3,service:3.8,kiosk:4.6}
const rank:Record<Kind,number>={place:0,landmark:1,market:1,civic:2,stop:3,service:4,kiosk:5}
const overlaps=([l,t,r,b]:Box,[a,c,d,f]:Box)=>l<d&&r>a&&t<f&&b>c

export class OverlookPlaces{
  private layer=document.createElement('div')
  private measure=document.createElement('canvas').getContext('2d')
  private coarse=matchMedia('(pointer: coarse)')
  private hints:Hint[]
  private visible=new Set<Hint>()
  private catalogued=false
  private clip=new Matrix4()
  private last=new Matrix4()
  private cursor=new Vector3()
  private width=0
  private height=0
  private overlays:HTMLElement[]
  private covered:Box[]=[]
  private signs=''

  constructor(private dialog:HTMLDialogElement,private world:World,private navigate:(point:Point,place?:Place)=>void){
    this.layer.className='overlook-places'
    this.layer.setAttribute('role','group')
    this.layer.setAttribute('aria-label',tr('Місця на мапі'))
    this.layer.hidden=true
    this.overlays=[...dialog.querySelectorAll<HTMLElement>('footer > *, .overlook-zoom, #fireworkTravel')]
    this.hints=world.city.places.map(place=>this.hint(place.id,'place',place.name,place.p,place))
    if(!town)this.hints.push(this.hint(fireworkPlace.id,'place',tr('Пульт салюту'),fireworkPlace.target,fireworkPlace))
    if(this.measure)this.measure.font='600 13px system-ui'
    dialog.append(this.layer)
  }

  hide(){this.layer.hidden=true}

  at(element:Element){
    for(const hint of this.visible)if(hint.button?.contains(element))return hint
  }

  frame(camera:PerspectiveCamera,focus:Vector3,taken:readonly Box[]=[]){
    const {clientWidth:width,clientHeight:height}=this.dialog
    if(!width||!height)return
    this.clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    // Busy spots shift a little every second. Only a real step moves the labels.
    const signs=taken.map(box=>box.map(v=>Math.round(v/16))).join(';')
    const still=!this.layer.hidden&&width===this.width&&height===this.height&&this.clip.equals(this.last)
    if(still&&signs===this.signs)return
    this.signs=signs
    // Reading these after moving the labels would force a layout every frame.
    if(this.layer.hidden||width!==this.width||height!==this.height)this.covered=this.overlays.map(el=>{
      const {left,top,right,bottom}=el.getBoundingClientRect()
      return [left-6,top-6,right+6,bottom+6]
    })
    this.width=width;this.height=height;this.last.copy(this.clip)
    this.layer.hidden=false
    const focalLength=height/(2*Math.tan(camera.fov*Math.PI/360))
    if(!this.catalogued&&focalLength/camera.position.distanceTo(focus)>1.3){
      for(const {id,kind,label,p} of atlasPois(this.world))this.hints.push(this.hint(id,kind,label,p))
      this.catalogued=true
    }
    const projected=this.hints.flatMap(hint=>{
      const view=this.cursor.copy(hint.position).applyMatrix4(camera.matrixWorldInverse)
      const depth=-view.z
      if(depth<camera.near||depth>camera.far||focalLength/depth<closer[hint.kind])return []
      view.applyMatrix4(camera.projectionMatrix)
      const x=(1+view.x)*width/2,y=(1-view.y)*height/2
      if(x<10||x>width-10||y<10||y>height-10)return []
      return [{hint,x,y,centre:(x-width/2)**2+(y-height/2)**2}]
    }).sort((a,b)=>Number(b.hint.place===fireworkPlace)-Number(a.hint.place===fireworkPlace)||rank[a.hint.kind]-rank[b.hint.kind]||a.centre-b.centre)

    const blocked=[...this.covered,...taken]
    const visible=new Set<Hint>(),names=new Set<string>()
    const limit=Math.min(10,Math.max(3,Math.floor(width*height/43000)))
    const buttonHeight=this.coarse.matches?44:34
    for(const {hint,x,y} of projected){
      if(names.has(hint.label))continue
      hint.textWidth??=this.measure?.measureText(hint.label).width??hint.label.length*7.5
      const buttonWidth=Math.ceil(Math.min(236,width-24,Math.max(buttonHeight,hint.textWidth+24)))
      const l=Math.round(x-buttonWidth/2),r=l+buttonWidth
      for(const below of [false,true]){
        const top=Math.round(below?y+10:y-10-buttonHeight),bottom=top+buttonHeight
        const box:Box=[l-4,Math.min(top,y)-4,r+4,Math.max(bottom,y)+4]
        if(l<8||r>width-8||top<8||bottom>height-8||blocked.some(other=>overlaps(box,other)))continue
        const button=hint.button??=this.button(hint)
        button.style.transform=`translate(${l}px,${top}px)`
        button.style.width=`${buttonWidth}px`
        button.toggleAttribute('data-below',below)
        button.hidden=false
        names.add(hint.label);visible.add(hint);blocked.push(box)
        break
      }
      if(visible.size>=limit)break
    }
    for(const hint of this.visible){
      if(visible.has(hint))continue
      if(hint.button===document.activeElement)this.dialog.querySelector<HTMLButtonElement>('footer button')?.focus()
      hint.button!.hidden=true
    }
    this.visible=visible
    return !still
  }

  private hint(id:string,kind:Kind,label:string,point:Point,place?:Place):Hint{
    const [x,z]=point
    label=placeName(label)
    return {id,kind,label,point,position:new Vector3(x,this.world.height(x,z)+.5,z),place}
  }

  private button(hint:Hint){
    const button=document.createElement('button'),label=document.createElement('span')
    let press:{id:number;x:number;y:number;cancelled:boolean}|undefined
    button.type='button'
    button.dataset.place=hint.id
    button.dataset.kind=hint.kind
    button.title=placeName(hint.place?.current??hint.label)
    label.textContent=hint.label
    button.append(label)
    button.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return
      press={id:e.pointerId,x:e.clientX,y:e.clientY,cancelled:false}
      button.setPointerCapture(e.pointerId)
    }
    button.onpointermove=button.onpointerup=e=>{
      if(press?.id===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>=6)press.cancelled=true
    }
    button.onpointercancel=e=>{if(press?.id===e.pointerId)press.cancelled=true}
    button.onclick=e=>{
      if(e.detail>0&&press?.cancelled)return
      this.navigate(hint.place?.p??hint.point,hint.place)
    }
    this.layer.append(button)
    return button
  }
}
