import {closeMark} from '../cardKeys.ts'
import {icon} from '../controlIcons.ts'
import {tr} from '../i18n.ts'
import type {Button,Card} from './card.ts'
import type {Kind} from './plan.ts'

const words:Record<Button,()=>string>={
  join:()=>tr('Взяти участь'),travel:()=>tr('Перенестися'),leave:()=>tr('Не братиму участі'),hide:()=>tr('Сховати')
}
const icons:Record<Kind,string>={drift:'car',checkpoints:'flag'}
/** The card on the screen, built like the other cards of the column (newsCard). Keys 9 and Backspace press its two buttons, and 0 works like Backspace. */
export class RallyBox{
  private main?:Button
  private side?:Button
  private kind?:Kind
  private readonly box=document.createElement('section')
  private readonly title=document.createElement('b')
  private readonly detail=document.createElement('small')
  private readonly pic=document.createElement('i')
  private readonly mainButton=document.createElement('button')
  private readonly sideButton=document.createElement('button')
  constructor(private readonly press:(button:Button)=>void,private readonly touch:boolean){
    this.box.id='rally'
    this.box.className='newsCard'
    this.box.hidden=true
    this.box.setAttribute('role','timer')
    this.pic.className='pic'
    for(const b of [this.mainButton,this.sideButton]){b.type='button';b.hidden=true}
    this.mainButton.className='go'
    this.sideButton.className='x'
    this.mainButton.onclick=()=>this.key(true)
    this.sideButton.onclick=()=>this.key(false)
    const lines=document.createElement('span')
    lines.append(this.detail,this.title)
    this.box.append(this.pic,lines,this.mainButton,this.sideButton)
    document.getElementById('news')!.append(this.box)
  }
  key(first:boolean){
    const button=first?this.main:this.side
    if(this.box.hidden||!button)return false
    this.press(button)
    return true
  }
  /** `leads`: the card already shows the way, so the route chip steps aside. */
  draw(view?:Card,kind?:Kind,leads=false){
    if(!view||!kind){
      if(this.box.hidden)return
      this.box.hidden=true
      this.main=this.side=undefined
      return
    }
    if(this.kind!==kind)this.pic.innerHTML=icon(icons[this.kind=kind])
    text(this.title,view.title)
    text(this.detail,view.detail)
    this.detail.hidden=!view.detail
    this.box.classList.toggle('hot',!!view.hot)
    this.box.classList.toggle('line',!!view.line)
    this.box.classList.toggle('way',leads)
    label(this.mainButton,this.main=view.main,'<kbd>9</kbd>')
    label(this.sideButton,this.side=view.side,closeMark(this.touch),true)
    this.box.hidden=false
  }
}
export function text(node:HTMLElement,value:string){if(node.textContent!==value)node.textContent=value}
function label(node:HTMLButtonElement,button:Button|undefined,mark:string,cross=false){
  node.hidden=!button
  if(!button||node.dataset.act===button)return
  node.dataset.act=button
  // The second button is always a cross, so its words go to the tooltip and the screen reader.
  if(cross)node.title=node.ariaLabel=words[button]()
  node.innerHTML=cross?mark:mark+words[button]()
}
